import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface PushNotificationRequest {
  type: "pix_generated" | "purchase_completed" | "new_message";
  ownerId: string;
  /** Optional: force URLs (deep links + icons) to use a specific origin */
  baseUrl?: string;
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

const DEFAULT_APP_BASE_URL = "https://tokenpro.site";

const getBaseUrlFromRequest = (req: Request, override?: string): string => {
  const candidate = override || req.headers.get("origin") || req.headers.get("referer") || "";
  if (!candidate) return DEFAULT_APP_BASE_URL;
  try {
    // origin is already an origin, referer may include a path
    const url = new URL(candidate);
    return url.origin;
  } catch {
    return DEFAULT_APP_BASE_URL;
  }
};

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

    const { type, ownerId, data, baseUrl }: PushNotificationRequest = await req.json();

    console.log("Sending push notification:", { type, ownerId, data });

    let title = "Token Pro";
    let message = "";
    const appBaseUrl = getBaseUrlFromRequest(req, baseUrl);
    let deepLinkUrl = `${appBaseUrl}/admin`;

    switch (type) {
      case "pix_generated":
        title = "PIX gerado - Pendente";
        message = `Valor: ${formatCurrency(data.amount || 0)}`;
        deepLinkUrl = `${appBaseUrl}/admin/purchases`;
        break;
      case "purchase_completed":
        title = "Venda aprovada - Pix";
        message = `Sua comissão: ${formatCurrency(data.amount || 0)}`;
        deepLinkUrl = data.purchaseId 
          ? `${appBaseUrl}/admin/purchases?highlight=${data.purchaseId}`
          : `${appBaseUrl}/admin/purchases`;
        break;
      case "new_message":
        const senderName = data.buyerName || data.buyerEmail?.split('@')[0] || "Cliente";
        title = "Token Pro";
        message = `${senderName} te mandou uma nova mensagem`;
        // Deep link directly to the chat conversation
        deepLinkUrl = data.conversationId 
          ? `${appBaseUrl}/admin/chats?conv=${data.conversationId}`
          : `${appBaseUrl}/admin/chats`;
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
      chrome_web_icon: `${appBaseUrl}/pwa-192x192.png`,
      firefox_icon: `${appBaseUrl}/pwa-192x192.png`,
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

    // OneSignal sometimes returns HTTP 200 but with `errors` in the payload.
    // In this case, treat as failure so the admin UI can surface the real reason.
    if (Array.isArray((result as any)?.errors) && (result as any).errors.length > 0) {
      const errors = (result as any).errors as unknown[];
      const warnings = (result as any).warnings;
      console.warn("OneSignal returned errors in payload (200 OK):", { errors, warnings });
      return new Response(
        JSON.stringify({
          success: false,
          warning_code: "ONESIGNAL_RESPONSE_ERRORS",
          warning:
            "OneSignal retornou erro ao enviar (geralmente dispositivo não está inscrito). Abra o Admin no iPhone, ative notificações e depois teste novamente.",
          errors,
          warnings,
          result,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    // Helpful diagnostic: request accepted but no subscribed recipients for this external_user_id
    if (typeof (result as any)?.recipients === "number" && (result as any).recipients === 0) {
      console.warn(
        "OneSignal accepted request but delivered to 0 recipients (likely device not subscribed for this user).",
        { ownerId, type, appBaseUrl }
      );
      return new Response(
        JSON.stringify({
          success: false,
          warning_code: "NO_RECIPIENTS",
          warning:
            "Notificação enviada, mas 0 dispositivos inscritos para este usuário (ative notificações no celular e faça login no admin por lá).",
          result,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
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
