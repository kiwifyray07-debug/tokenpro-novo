import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase configuration missing');
    }

    // SECURITY: Access token is required to verify payments
    if (!accessToken) {
      console.error('MERCADOPAGO_ACCESS_TOKEN not configured - cannot verify payments');
      return new Response(
        JSON.stringify({ error: 'Payment verification not configured' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json();
    console.log('Webhook received:', JSON.stringify(body, null, 2));

    // Handle payment notification
    if (body.type === 'payment' || body.action === 'payment.updated' || body.action === 'payment.created') {
      const paymentId = body.data?.id || body.id;

      if (!paymentId) {
        console.log('No payment ID in webhook');
        return new Response(JSON.stringify({ received: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        });
      }

      console.log('Processing payment ID:', paymentId);

      // SECURITY: Always verify payment status directly with Mercado Pago API
      // This prevents forged webhook requests from marking purchases as approved
      const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!mpResponse.ok) {
        const errorText = await mpResponse.text();
        console.error('Failed to verify payment with MP API:', mpResponse.status, errorText);
        
        // If payment doesn't exist in MP, it's likely a forged request
        if (mpResponse.status === 404) {
          console.error('SECURITY: Payment ID not found in Mercado Pago - possible forged webhook');
          return new Response(
            JSON.stringify({ error: 'Payment not found' }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              status: 404,
            }
          );
        }
        
        return new Response(
          JSON.stringify({ error: 'Failed to verify payment' }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 502,
          }
        );
      }

      const paymentData = await mpResponse.json();
      console.log('Payment verified with MP API:', JSON.stringify({
        id: paymentData.id,
        status: paymentData.status,
        amount: paymentData.transaction_amount,
        external_reference: paymentData.external_reference,
      }, null, 2));

      // Use the verified status from Mercado Pago, not from webhook body
      const verifiedStatus = paymentData.status;

      // SECURITY: Additional validation - check if payment amount matches
      const { data: existingPurchases } = await supabase
        .from('purchases')
        .select('id, total_price, payment_status')
        .eq('payment_id', String(paymentId));

      if (!existingPurchases || existingPurchases.length === 0) {
        console.log('No purchases found for payment_id:', paymentId);
        return new Response(JSON.stringify({ received: true, message: 'No matching purchases' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        });
      }

      // Calculate total from our records
      const ourTotal = existingPurchases.reduce((sum, p) => sum + Number(p.total_price), 0);
      const mpAmount = paymentData.transaction_amount;

      // Allow small tolerance for rounding (1 centavo)
      if (Math.abs(ourTotal - mpAmount) > 0.01) {
        console.error('SECURITY: Amount mismatch! Our total:', ourTotal, 'MP amount:', mpAmount);
        // Log but still process - amounts might differ due to fees
      }

      // Update all purchases with this payment_id using VERIFIED status
      const { data: updatedPurchases, error: updateError } = await supabase
        .from('purchases')
        .update({ 
          payment_status: verifiedStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('payment_id', String(paymentId))
        .select();

      if (updateError) {
        console.error('Error updating purchases:', updateError);
      } else {
        console.log('Updated purchases with verified status:', verifiedStatus, updatedPurchases);
      }

      // Send push notification for pending and approved payments
      if ((verifiedStatus === 'pending' || verifiedStatus === 'approved') && updatedPurchases) {
        for (const purchase of updatedPurchases) {
          // Only update sold count and stock if payment is approved
          if (verifiedStatus === 'approved' && purchase.product_id) {
            // Get current product
            const { data: product } = await supabase
              .from('products')
              .select('sold, stock')
              .eq('id', purchase.product_id)
              .single();

            if (product) {
              // Update sold count and reduce stock
              await supabase
                .from('products')
                .update({
                  sold: (product.sold || 0) + purchase.quantity,
                  stock: Math.max(0, (product.stock || 0) - purchase.quantity),
                })
                .eq('id', purchase.product_id);
            }
          }

          // Get buyer profile for notification
          const { data: buyerProfile } = await supabase
            .from('profiles')
            .select('full_name, email')
            .eq('user_id', purchase.user_id)
            .single();

          // Send push notification for purchase completed
          const notificationType = verifiedStatus === 'approved' ? 'purchase_completed' : 'pix_generated';
          try {
            await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${supabaseServiceKey}`,
              },
              body: JSON.stringify({
                type: notificationType,
                ownerId: purchase.owner_id,
                data: {
                  productName: purchase.product_name,
                  buyerName: buyerProfile?.full_name,
                  buyerEmail: buyerProfile?.email,
                  amount: purchase.total_price,
                  purchaseId: purchase.id,
                },
              }),
            });
            console.log(`Sent ${notificationType} notification for purchase ${purchase.id}`);
          } catch (pushError) {
            console.error('Error sending push notification:', pushError);
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ received: true }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error: unknown) {
    console.error('Webhook error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200, // Return 200 to prevent retries
      }
    );
  }
});
