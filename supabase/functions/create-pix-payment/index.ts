import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PaymentItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  image?: string;
  offer_name?: string;
}

interface PaymentRequest {
  amount: number;
  description: string;
  email: string;
  name: string;
  userId?: string;
  items: PaymentItem[];
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!accessToken) {
      throw new Error('MERCADOPAGO_ACCESS_TOKEN not configured');
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase configuration missing');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Used to generate correct deep links/icons for push notifications
    const requestOrigin = req.headers.get('origin') || null;

    const { amount, description, email, name, userId, items }: PaymentRequest = await req.json();

    if (!amount || amount <= 0) {
      throw new Error('Invalid amount');
    }

    if (!email || !name) {
      throw new Error('Email and name are required');
    }

    // Create PIX payment via Mercado Pago API
    const paymentData = {
      transaction_amount: amount,
      description: description || 'Compra na Token Pro',
      payment_method_id: 'pix',
      payer: {
        email: email,
        first_name: name.split(' ')[0],
        last_name: name.split(' ').slice(1).join(' ') || name,
      },
      additional_info: {
        items: items.map(item => ({
          id: item.id?.substring(0, 50) || item.name.substring(0, 50),
          title: item.name.substring(0, 100),
          quantity: item.quantity,
          unit_price: item.price,
        })),
      },
    };

    console.log('Creating PIX payment:', JSON.stringify(paymentData, null, 2));

    const response = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        'X-Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify(paymentData),
    });

    const result = await response.json();

    console.log('Mercado Pago response:', JSON.stringify(result, null, 2));

    if (!response.ok) {
      console.error('Mercado Pago error:', result);
      throw new Error(result.message || 'Failed to create payment');
    }

    // Extract PIX data
    const pixData = result.point_of_interaction?.transaction_data;
    
    if (!pixData) {
      throw new Error('PIX data not available');
    }

    // Create purchase records if userId is provided
    const purchaseIds: string[] = [];
    if (userId) {
      const productIds = Array.from(
        new Set(items.map((i) => i.id).filter((id): id is string => !!id))
      );

      // Map product_id -> owner_id (required by purchases table)
      const { data: products, error: productsError } = await supabase
        .from('products')
        .select('id, owner_id')
        .in('id', productIds);

      if (productsError) {
        console.error('Error fetching products for owner_id:', productsError);
        throw new Error('Falha ao preparar o pagamento (produtos)');
      }

      const ownerByProductId = new Map((products || []).map((p) => [p.id, p.owner_id]));

      for (const item of items) {
        const productId = item.id;
        const ownerId = productId ? ownerByProductId.get(productId) : null;

        if (!productId || !ownerId) {
          console.error('Missing owner_id for product:', { productId, item });
          throw new Error('Falha ao preparar o pagamento (loja do produto)');
        }

        const { data: purchase, error: purchaseError } = await supabase
          .from('purchases')
          .insert({
            owner_id: ownerId,
            user_id: userId,
            product_id: productId,
            product_name: item.name,
            product_image: item.image || null,
            quantity: item.quantity,
            unit_price: item.price,
            total_price: item.price * item.quantity,
            payment_id: String(result.id),
            payment_status: result.status,
            offer_name: item.offer_name || null,
          })
          .select('id')
          .single();

        if (purchaseError) {
          console.error('Error creating purchase:', purchaseError);
          throw new Error('Falha ao registrar a compra');
        }

        if (purchase) purchaseIds.push(purchase.id);

        // Send push notification for PIX generated
        try {
          const pushRes = await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${supabaseServiceKey}`,
            },
            body: JSON.stringify({
              type: 'pix_generated',
              ownerId: ownerId,
              baseUrl: requestOrigin || undefined,
              data: {
                productName: item.name,
                buyerName: name,
                buyerEmail: email,
                amount: item.price * item.quantity,
              },
            }),
          });

          const pushText = await pushRes.text();
          console.log('Push notification result (pix_generated):', {
            ok: pushRes.ok,
            status: pushRes.status,
            body: pushText,
          });
        } catch (pushError) {
          console.error('Error sending push notification:', pushError);
          // Don't throw, just log - push is not critical
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        payment_id: result.id,
        status: result.status,
        qr_code: pixData.qr_code,
        qr_code_base64: pixData.qr_code_base64,
        ticket_url: pixData.ticket_url,
        expiration_date: result.date_of_expiration,
        purchase_ids: purchaseIds,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error: unknown) {
    console.error('Error creating payment:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});