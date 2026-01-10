import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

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
    conversationId?: string;
    purchaseId?: string;
  };
}

const formatCurrency = (value: number): string => {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
};

// Base URL for deep links (PWA origin)
const APP_BASE_URL = "https://1569a4ee-149a-4178-918b-20039670c93a.lovableproject.com";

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

    let title = "Token Pro";
    let message = "";
    let deepLinkUrl = `${APP_BASE_URL}/admin`;

    switch (type) {
      case "pix_generated":
        title = "PIX gerado - Pendente";
        message = `Valor: ${formatCurrency(data.amount || 0)}`;
        deepLinkUrl = `${APP_BASE_URL}/admin/purchases`;
        break;
      case "purchase_completed":
        title = "Venda aprovada - Pix";
        message = `Sua comissão: ${formatCurrency(data.amount || 0)}`;
        deepLinkUrl = data.purchaseId 
          ? `${APP_BASE_URL}/admin/purchases?highlight=${data.purchaseId}`
          : `${APP_BASE_URL}/admin/purchases`;
        break;
      case "new_message":
        const senderName = data.buyerName || data.buyerEmail?.split('@')[0] || "Cliente";
        title = "Token Pro";
        message = `${senderName} te mandou uma nova mensagem`;
        // Deep link directly to the chat conversation
        deepLinkUrl = data.conversationId 
          ? `${APP_BASE_URL}/admin/chats?conv=${data.conversationId}`
          : `${APP_BASE_URL}/admin/chats`;
        break;
      default:
        throw new Error("Invalid notification type");
    }

    // Send notification to owner using external_user_id
    const notificationPayload: Record<string, unknown> = {
      app_id: ONESIGNAL_APP_ID,
      include_external_user_ids: [ownerId],
      headings: { en: title, pt: title },
      contents: { en: message, pt: message },
      data: {
        type,
        deepLinkUrl,
        ...data,
      },
      // Deep link URL - opens the PWA/website to specific page
      url: deepLinkUrl,
      web_url: deepLinkUrl,
      // Web push settings
      chrome_web_icon: `${APP_BASE_URL}/pwa-192x192.png`,
      firefox_icon: `${APP_BASE_URL}/pwa-192x192.png`,
      // iOS specific settings  
      ios_sound: "default",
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
