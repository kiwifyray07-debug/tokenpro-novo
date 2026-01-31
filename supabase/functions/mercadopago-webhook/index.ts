import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface Offer {
  name: string;
  price: number;
  stock: number;
  auto_chat_message?: string;
}

interface ProductAccount {
  id: string;
  content: string;
}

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
        .select('id, total_price, payment_status, user_id, product_id, owner_id, offer_name, quantity')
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

      // IDEMPOTENCY: Check if any purchase was already approved
      const wasAlreadyApproved = existingPurchases.some(p => p.payment_status === 'approved');
      const isNewApproval = verifiedStatus === 'approved' && !wasAlreadyApproved;

      console.log('Idempotency check:', { wasAlreadyApproved, isNewApproval, verifiedStatus });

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

      // Process side effects ONLY on new approval (idempotency)
      if (isNewApproval && updatedPurchases) {
        console.log('Processing new approval - creating chats and updating stock');
        
        for (const purchase of updatedPurchases) {
          // 1. Update sold count and stock for product
          if (purchase.product_id) {
            const { data: product } = await supabase
              .from('products')
              .select('sold, stock, auto_chat_message, has_multiple_offers, offers')
              .eq('id', purchase.product_id)
              .single();

            if (product) {
              // Update sold count and reduce stock
              const updateData: { sold: number; stock: number; offers?: Offer[]; is_sold_out?: boolean } = {
                sold: (product.sold || 0) + purchase.quantity,
                stock: Math.max(0, (product.stock || 0) - purchase.quantity),
              };

              // For multi-offer products, also update the specific offer's stock
              if (product.has_multiple_offers && purchase.offer_name && Array.isArray(product.offers)) {
                const offers = product.offers as Offer[];
                const updatedOffers = offers.map((offer: Offer) => {
                  if (offer.name === purchase.offer_name) {
                    return {
                      ...offer,
                      stock: Math.max(0, (offer.stock || 0) - purchase.quantity),
                    };
                  }
                  return offer;
                });
                updateData.offers = updatedOffers;
                
                // Check if all offers are sold out
                const allSoldOut = updatedOffers.every((o: Offer) => (o.stock || 0) <= 0);
                if (allSoldOut) {
                  updateData.is_sold_out = true;
                }
              }

              await supabase
                .from('products')
                .update(updateData)
                .eq('id', purchase.product_id);

              console.log('Updated stock for product:', purchase.product_id);

              // 2. Create chat conversation automatically
              try {
                // Try to insert new conversation, handle duplicate gracefully
                let conversationId: string | null = null;
                
                const { data: insertedConv, error: insertError } = await supabase
                  .from('chat_conversations')
                  .insert({
                    buyer_user_id: purchase.user_id,
                    product_id: purchase.product_id,
                    owner_id: purchase.owner_id,
                    purchase_id: purchase.id,
                    status: 'active',
                  })
                  .select('id')
                  .single();

                if (insertError) {
                  // Check if it's a unique constraint violation (conversation already exists)
                  if (insertError.code === '23505') {
                    console.log('Conversation already exists for this purchase, fetching existing...');
                    const { data: existingConv } = await supabase
                      .from('chat_conversations')
                      .select('id')
                      .eq('purchase_id', purchase.id)
                      .single();
                    
                    conversationId = existingConv?.id || null;
                  } else {
                    console.error('Error creating conversation:', insertError);
                    continue;
                  }
                } else {
                  conversationId = insertedConv?.id || null;
                }

                if (!conversationId) {
                  console.error('Could not get conversation ID');
                  continue;
                }

                console.log('Using conversation:', conversationId);

                // 3. Fetch accounts based on purchase quantity (NEW LOGIC)
                const quantityNeeded = purchase.quantity || 1;
                console.log('Fetching', quantityNeeded, 'account(s) from stock');

                let accountQuery = supabase
                  .from('product_accounts')
                  .select('id, content')
                  .eq('product_id', purchase.product_id)
                  .eq('status', 'available')
                  .order('position', { ascending: true })
                  .limit(quantityNeeded);

                // Filter by offer_name
                if (product.has_multiple_offers && purchase.offer_name) {
                  accountQuery = accountQuery.eq('offer_name', purchase.offer_name);
                } else {
                  accountQuery = accountQuery.is('offer_name', null);
                }

                const { data: accountsData, error: accountError } = await accountQuery;

                const accounts = (accountsData || []) as ProductAccount[];
                console.log('Found', accounts.length, 'account(s) in stock for quantity', quantityNeeded);

                // 4. Send messages for each account found
                if (accounts.length > 0) {
                  for (let i = 0; i < accounts.length; i++) {
                    const account = accounts[i];
                    const messagePrefix = accounts.length > 1 
                      ? `📦 *Conta ${i + 1}/${accounts.length}*\n\n` 
                      : '';
                    
                    const { error: msgError } = await supabase
                      .from('chat_messages')
                      .insert({
                        conversation_id: conversationId,
                        sender_id: purchase.owner_id,
                        sender_type: 'admin',
                        content: messagePrefix + account.content,
                        is_auto_message: true,
                      });

                    if (msgError) {
                      console.error('Error sending auto message for account', i + 1, ':', msgError);
                    } else {
                      console.log('Sent account', i + 1, 'of', accounts.length, 'for purchase:', purchase.id);
                      
                      // Delete the account from stock (it's been delivered)
                      const { error: deleteError } = await supabase
                        .from('product_accounts')
                        .delete()
                        .eq('id', account.id);

                      if (deleteError) {
                        console.error('Error deleting account from stock:', deleteError);
                      } else {
                        console.log('Account removed from stock:', account.id);
                      }
                    }
                  }
                } else {
                  // No accounts in stock, try fallback message
                  console.log('No accounts in stock, trying fallback message');
                  
                  let autoMessage: string | null = null;
                  
                  // Fallback to offer-specific or product default message
                  if (product.has_multiple_offers && purchase.offer_name && Array.isArray(product.offers)) {
                    const offers = product.offers as Offer[];
                    let offer = offers.find((o: Offer) => o.name === purchase.offer_name);
                    
                    if (!offer) {
                      offer = offers.find((o: Offer) => 
                        o.name?.toLowerCase() === purchase.offer_name?.toLowerCase()
                      );
                    }
                    
                    if (!offer && purchase.offer_name) {
                      offer = offers.find((o: Offer) => 
                        o.name?.toLowerCase().includes(purchase.offer_name?.toLowerCase()) ||
                        purchase.offer_name?.toLowerCase().includes(o.name?.toLowerCase())
                      );
                    }
                    
                    if (offer && offer.auto_chat_message) {
                      autoMessage = offer.auto_chat_message;
                      console.log('Using offer-specific fallback message for:', offer.name);
                    }
                  }

                  // Fallback to product's default message
                  if (!autoMessage && product.auto_chat_message) {
                    autoMessage = product.auto_chat_message;
                    console.log('Using product default fallback message');
                  }

                  if (autoMessage) {
                    const { error: msgError } = await supabase
                      .from('chat_messages')
                      .insert({
                        conversation_id: conversationId,
                        sender_id: purchase.owner_id,
                        sender_type: 'admin',
                        content: autoMessage,
                        is_auto_message: true,
                      });

                    if (msgError) {
                      console.error('Error sending fallback message:', msgError);
                    } else {
                      console.log('Sent fallback message for purchase:', purchase.id);
                    }
                  } else {
                    console.log('No auto message configured for purchase:', purchase.id);
                  }
                }

                // Update conversation's updated_at to show it at the top of the list
                await supabase
                  .from('chat_conversations')
                  .update({ updated_at: new Date().toISOString() })
                  .eq('id', conversationId);

                // 5. Get buyer profile for notification
                const { data: buyerProfile } = await supabase
                  .from('profiles')
                  .select('full_name, email')
                  .eq('user_id', purchase.user_id)
                  .single();

                // 6. Get owner profile for email notification
                const { data: ownerProfile } = await supabase
                  .from('profiles')
                  .select('email')
                  .eq('user_id', purchase.owner_id)
                  .single();

                // Send push notification for purchase completed
                try {
                  await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'Authorization': `Bearer ${supabaseServiceKey}`,
                    },
                    body: JSON.stringify({
                      type: 'purchase_completed',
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
                  console.log('Sent purchase_completed notification for purchase:', purchase.id);
                } catch (pushError) {
                  console.error('Error sending push notification:', pushError);
                }

                // 7. Send email notification for sale approved
                if (ownerProfile?.email && conversationId) {
                  try {
                    const chatUrl = `https://tokenpro.site/admin/chats?conv=${conversationId}`;
                    
                    await fetch(`${supabaseUrl}/functions/v1/send-sale-email`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${supabaseServiceKey}`,
                      },
                      body: JSON.stringify({
                        ownerEmail: ownerProfile.email,
                        productName: purchase.product_name,
                        amount: purchase.total_price,
                        buyerName: buyerProfile?.full_name || buyerProfile?.email || 'Cliente',
                        chatUrl: chatUrl,
                        offerName: purchase.offer_name,
                        quantity: purchase.quantity || 1,
                      }),
                    });
                    console.log('Sent sale email notification for purchase:', purchase.id);
                  } catch (emailError) {
                    console.error('Error sending sale email:', emailError);
                  }
                } else {
                  console.log('Skipping email: owner email:', ownerProfile?.email, 'conversationId:', conversationId);
                }

              } catch (chatError) {
                console.error('Error in chat creation flow:', chatError);
              }
            }
          }
        }
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error: unknown) {
    console.error('Webhook error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
