import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_URL = "https://api.resend.com/emails";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SaleEmailRequest {
  ownerEmail: string;
  productName: string;
  amount: number;
  buyerName: string;
  chatUrl: string;
  offerName?: string;
  quantity: number;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    
    if (!resendApiKey) {
      console.error('RESEND_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Email service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { ownerEmail, productName, amount, buyerName, chatUrl, offerName, quantity }: SaleEmailRequest = await req.json();
    
    console.log('Sending sale email:', { ownerEmail, productName, amount, buyerName, offerName, quantity });

    // Format amount as Brazilian currency
    const formattedAmount = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(amount);

    // Build product info with offer name if exists
    const productInfo = offerName 
      ? `${productName} (${offerName})` 
      : productName;

    const quantityInfo = quantity > 1 ? ` x${quantity}` : '';

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 20px; background-color: #f4f4f5;">
        <div style="max-width: 500px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          
          <!-- Header -->
          <div style="background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%); padding: 24px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 600;">
              💰 Nova Venda Aprovada!
            </h1>
          </div>
          
          <!-- Content -->
          <div style="padding: 24px;">
            
            <!-- Product -->
            <div style="background-color: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 16px;">
              <p style="margin: 0 0 4px 0; color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Produto</p>
              <p style="margin: 0; color: #111827; font-size: 18px; font-weight: 600;">${productInfo}${quantityInfo}</p>
            </div>
            
            <!-- Amount -->
            <div style="background-color: #ecfdf5; border-radius: 8px; padding: 16px; margin-bottom: 16px;">
              <p style="margin: 0 0 4px 0; color: #059669; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Valor</p>
              <p style="margin: 0; color: #047857; font-size: 24px; font-weight: 700;">${formattedAmount}</p>
            </div>
            
            <!-- Buyer -->
            <div style="background-color: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
              <p style="margin: 0 0 4px 0; color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Comprador</p>
              <p style="margin: 0; color: #111827; font-size: 16px; font-weight: 500;">${buyerName}</p>
            </div>
            
            <!-- CTA Button -->
            <a href="${chatUrl}" style="display: block; background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%); color: #ffffff; text-decoration: none; padding: 16px 24px; border-radius: 8px; text-align: center; font-weight: 600; font-size: 16px;">
              💬 Abrir Chat com Cliente
            </a>
            
          </div>
          
          <!-- Footer -->
          <div style="background-color: #f9fafb; padding: 16px; text-align: center; border-top: 1px solid #e5e7eb;">
            <p style="margin: 0; color: #9ca3af; font-size: 12px;">
              Enviado automaticamente pelo Token Pro
            </p>
          </div>
          
        </div>
      </body>
      </html>
    `;

    const emailResponse = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: "Token Pro <noreply@estruturadigitaldevendas.com>",
        to: [ownerEmail],
        subject: `💰 Venda Aprovada - ${productInfo}${quantityInfo}`,
        html: emailHtml,
      }),
    });

    const responseData = await emailResponse.json();

    if (!emailResponse.ok) {
      console.error('Resend API error:', responseData);
      return new Response(
        JSON.stringify({ error: 'Failed to send email', details: responseData }),
        { status: emailResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Email sent successfully:', responseData);

    return new Response(
      JSON.stringify({ success: true, data: responseData }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error sending sale email:', errorMessage);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
