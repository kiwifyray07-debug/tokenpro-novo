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
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase configuration missing');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get auth token to validate user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    // Verify user
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const body = await req.json();
    const { purchaseId, forceResend = false } = body;

    if (!purchaseId) {
      return new Response(
        JSON.stringify({ error: 'purchaseId is required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    console.log('Processing delivery for purchase:', purchaseId, 'user:', user.id, 'forceResend:', forceResend);

    // Get purchase details
    const { data: purchase, error: purchaseError } = await supabase
      .from('purchases')
      .select('*')
      .eq('id', purchaseId)
      .single();

    if (purchaseError || !purchase) {
      console.error('Purchase not found:', purchaseError);
      return new Response(
        JSON.stringify({ error: 'Compra não encontrada' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      );
    }

    // SECURITY: Check if user owns this purchase (is the seller)
    if (purchase.owner_id !== user.id) {
      console.error('User does not own this purchase:', user.id, purchase.owner_id);
      return new Response(
        JSON.stringify({ error: 'Você não tem permissão para enviar esta entrega' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    // Check if purchase is approved
    if (purchase.payment_status !== 'approved') {
      return new Response(
        JSON.stringify({ error: 'Pagamento ainda não foi aprovado' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // Get product details
    if (!purchase.product_id) {
      return new Response(
        JSON.stringify({ error: 'Produto não encontrado na compra' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('auto_chat_message, has_multiple_offers, offers')
      .eq('id', purchase.product_id)
      .single();

    if (productError || !product) {
      console.error('Product not found:', productError);
      return new Response(
        JSON.stringify({ error: 'Produto não encontrado' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      );
    }

    // Create or get existing conversation
    let conversationId: string | null = null;
    
    const { data: insertedConv, error: insertError } = await supabase
      .from('chat_conversations')
      .insert({
        buyer_user_id: purchase.user_id,
        product_id: purchase.product_id,
        owner_id: purchase.owner_id,
        status: 'active',
      })
      .select('id')
      .single();

    if (insertError) {
      // Check if it's a unique constraint violation (conversation already exists)
      if (insertError.code === '23505') {
        console.log('Conversation already exists, fetching existing...');
        const { data: existingConv } = await supabase
          .from('chat_conversations')
          .select('id')
          .eq('buyer_user_id', purchase.user_id)
          .eq('product_id', purchase.product_id)
          .eq('owner_id', purchase.owner_id)
          .single();
        
        conversationId = existingConv?.id || null;
      } else {
        console.error('Error creating conversation:', insertError);
        return new Response(
          JSON.stringify({ error: 'Erro ao criar conversa: ' + insertError.message }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
        );
      }
    } else {
      conversationId = insertedConv?.id || null;
    }

    if (!conversationId) {
      return new Response(
        JSON.stringify({ error: 'Erro ao obter conversa' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    console.log('Conversation created/found:', conversationId);

    // Check if auto message already exists (unless forceResend)
    if (!forceResend) {
      const { data: existingMsg } = await supabase
        .from('chat_messages')
        .select('id')
        .eq('conversation_id', conversationId)
        .eq('is_auto_message', true)
        .limit(1);

      if (existingMsg && existingMsg.length > 0) {
        return new Response(
          JSON.stringify({ 
            success: true, 
            message: 'Mensagem já foi enviada anteriormente',
            conversationId: conversationId,
            alreadyExists: true,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        );
      }
    }

    // Fetch accounts based on purchase quantity (NEW LOGIC)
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

    let messagesSent = 0;
    let usedStockAccount = false;

    // Send messages for each account found
    if (accounts.length > 0) {
      usedStockAccount = true;
      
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
          messagesSent++;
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
        
        // Try exact match first
        let offer = offers.find((o: Offer) => o.name === purchase.offer_name);
        
        // Fallback: case-insensitive match
        if (!offer) {
          offer = offers.find((o: Offer) => 
            o.name?.toLowerCase() === purchase.offer_name?.toLowerCase()
          );
        }
        
        // Fallback: partial match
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
          messagesSent = 1;
          console.log('Sent fallback message for purchase:', purchase.id);
        }
      }
    }

    if (messagesSent === 0) {
      return new Response(
        JSON.stringify({ 
          error: 'Nenhuma conta no estoque e nenhuma mensagem automática configurada para este produto',
          conversationId: conversationId,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // Update conversation's updated_at
    await supabase
      .from('chat_conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', conversationId);

    console.log('Delivery completed for purchase:', purchase.id, '- messages sent:', messagesSent);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: usedStockAccount 
          ? `${messagesSent} conta(s) do estoque enviada(s) com sucesso!` 
          : 'Entrega enviada com sucesso!',
        conversationId: conversationId,
        usedStockAccount: usedStockAccount,
        messagesSent: messagesSent,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error: unknown) {
    console.error('Error in send-purchase-delivery:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
