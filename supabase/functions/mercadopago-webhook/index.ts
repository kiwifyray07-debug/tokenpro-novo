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

      // Fetch payment details from Mercado Pago
      if (accessToken) {
        const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        });

        if (mpResponse.ok) {
          const paymentData = await mpResponse.json();
          console.log('Payment data from MP:', JSON.stringify(paymentData, null, 2));

          const newStatus = paymentData.status;

          // Update all purchases with this payment_id
          const { data: updatedPurchases, error: updateError } = await supabase
            .from('purchases')
            .update({ 
              payment_status: newStatus,
              updated_at: new Date().toISOString(),
            })
            .eq('payment_id', String(paymentId))
            .select();

          if (updateError) {
            console.error('Error updating purchases:', updateError);
          } else {
            console.log('Updated purchases:', updatedPurchases);
          }

          // If payment is approved, update product sold count
          if (newStatus === 'approved' && updatedPurchases) {
            for (const purchase of updatedPurchases) {
              if (purchase.product_id) {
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
            }
          }
        } else {
          console.error('Failed to fetch payment from MP:', await mpResponse.text());
        }
      } else {
        // If no access token, just update based on payment_id
        const { error: updateError } = await supabase
          .from('purchases')
          .update({ 
            payment_status: 'approved',
            updated_at: new Date().toISOString(),
          })
          .eq('payment_id', String(paymentId));

        if (updateError) {
          console.error('Error updating purchases:', updateError);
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
