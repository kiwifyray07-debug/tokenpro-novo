import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PushNotificationRequest {
  type: "pix_generated" | "purchase_completed" | "new_message";
  ownerId: string;
  data: {
    productName?: string;
    buyerName?: string;
    buyerEmail?: string;
    amount?: number;
    message?: string;
  };
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const ONESIGNAL_APP_ID = Deno.env.get("ONESIGNAL_APP_ID");
    const ONESIGNAL_REST_API_KEY = Deno.env.get("ONESIGNAL_REST_API_KEY");

    if (!ONESIGNAL_APP_ID || !ONESIGNAL_REST_API_KEY) {
      throw new Error("OneSignal credentials not configured");
    }

    const { type, ownerId, data }: PushNotificationRequest = await req.json();

    console.log("Sending push notification:", { type, ownerId, data });

    let title = "";
    let message = "";

    switch (type) {
      case "pix_generated":
        title = "💰 Novo PIX Gerado!";
        message = `${data.buyerName || data.buyerEmail || "Um cliente"} gerou um PIX de R$ ${data.amount?.toFixed(2)} para ${data.productName}`;
        break;
      case "purchase_completed":
        title = "🎉 Nova Venda Confirmada!";
        message = `${data.buyerName || data.buyerEmail || "Um cliente"} comprou ${data.productName} por R$ ${data.amount?.toFixed(2)}`;
        break;
      case "new_message":
        title = "💬 Nova Mensagem!";
        message = data.message || "Você recebeu uma nova mensagem de um cliente";
        break;
      default:
        throw new Error("Invalid notification type");
    }

    // Send notification to owner using external_user_id
    const notificationPayload = {
      app_id: ONESIGNAL_APP_ID,
      include_external_user_ids: [ownerId],
      headings: { en: title },
      contents: { en: message },
      data: {
        type,
        ...data,
      },
    };

    console.log("OneSignal payload:", notificationPayload);

    const response = await fetch("https://onesignal.com/api/v1/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${ONESIGNAL_REST_API_KEY}`,
      },
      body: JSON.stringify(notificationPayload),
    });

    const result = await response.json();
    console.log("OneSignal response:", result);

    if (!response.ok) {
      console.error("OneSignal error:", result);
      throw new Error(result.errors?.[0] || "Failed to send notification");
    }

    return new Response(
      JSON.stringify({ success: true, result }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error sending push notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
