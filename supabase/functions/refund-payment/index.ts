import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface RefundRequest {
  purchaseId: string;
}

Deno.serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const mercadoPagoToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");

    if (!mercadoPagoToken) {
      throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
    }

    // Get the authorization header to identify the user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Não autorizado");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the user is authenticated and is an admin
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      throw new Error("Usuário não autenticado");
    }

    // Check if user is admin
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roles) {
      throw new Error("Acesso negado - apenas administradores podem fazer reembolsos");
    }

    const { purchaseId }: RefundRequest = await req.json();

    if (!purchaseId) {
      throw new Error("ID da compra é obrigatório");
    }

    // Get the purchase details
    const { data: purchase, error: purchaseError } = await supabase
      .from("purchases")
      .select("*")
      .eq("id", purchaseId)
      .single();

    if (purchaseError || !purchase) {
      throw new Error("Compra não encontrada");
    }

    // Verify the purchase belongs to this admin's store
    if (purchase.owner_id !== user.id) {
      throw new Error("Esta compra não pertence à sua loja");
    }

    if (purchase.payment_status === "refunded") {
      throw new Error("Esta compra já foi reembolsada");
    }

    if (purchase.payment_status !== "approved") {
      throw new Error("Apenas compras aprovadas podem ser reembolsadas");
    }

    if (!purchase.payment_id) {
      throw new Error("Esta compra não possui ID de pagamento do Mercado Pago");
    }

    console.log(`Processing refund for payment_id: ${purchase.payment_id}`);

    // Request refund from Mercado Pago API
    const refundResponse = await fetch(
      `https://api.mercadopago.com/v1/payments/${purchase.payment_id}/refunds`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${mercadoPagoToken}`,
          "X-Idempotency-Key": `refund-${purchaseId}-${Date.now()}`,
        },
        body: JSON.stringify({}), // Full refund - empty body
      }
    );

    const refundData = await refundResponse.json();
    console.log("Mercado Pago refund response:", JSON.stringify(refundData));

    if (!refundResponse.ok) {
      // Handle specific Mercado Pago error messages
      const errorMessage = refundData.message || refundData.error || "Erro ao processar reembolso no Mercado Pago";
      
      // Check for common errors
      if (refundData.status === 400) {
        if (refundData.cause?.[0]?.code === 2002) {
          throw new Error("O pagamento já foi reembolsado anteriormente");
        }
        if (refundData.cause?.[0]?.code === 2004) {
          throw new Error("Não há saldo suficiente para realizar o reembolso");
        }
      }
      
      throw new Error(errorMessage);
    }

    // Update the purchase status to refunded
    const { error: updateError } = await supabase
      .from("purchases")
      .update({ 
        payment_status: "refunded",
        updated_at: new Date().toISOString()
      })
      .eq("id", purchaseId);

    if (updateError) {
      console.error("Error updating purchase status:", updateError);
      // Don't throw here - the refund was already processed
    }

    // Return the accounts that were delivered (if any) back to available status
    const { error: accountsError } = await supabase
      .from("product_accounts")
      .update({
        status: "available",
        delivered_to_user_id: null,
        delivered_to_purchase_id: null,
        delivered_at: null,
      })
      .eq("delivered_to_purchase_id", purchaseId);

    if (accountsError) {
      console.error("Error returning accounts to available:", accountsError);
    }

    console.log(`Refund successful for purchase ${purchaseId}, refund_id: ${refundData.id}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Reembolso processado com sucesso",
        refund_id: refundData.id,
        refund_amount: refundData.amount,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Refund error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao processar reembolso",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});
