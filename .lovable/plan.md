
# Plano: Enviar E-mail de Venda Aprovada via Resend

## Resumo

Quando uma venda for aprovada pelo Mercado Pago, você receberá um e-mail com:
- Nome do produto vendido
- Valor da venda
- Nome do comprador
- Link direto para o chat com o cliente

## Pré-requisitos

### 1. Configurar Conta Resend

Você precisa:
1. Criar conta em https://resend.com (se ainda não tiver)
2. Validar seu domínio em https://resend.com/domains
3. Criar uma API Key em https://resend.com/api-keys
4. Me passar a API Key para eu adicionar como secret

## Implementação Técnica

### 1. Adicionar Secret `RESEND_API_KEY`

Vou solicitar que você adicione a API Key do Resend como secret no projeto.

### 2. Criar Edge Function `send-sale-email`

Nova função para enviar o e-mail de venda:

```typescript
// supabase/functions/send-sale-email/index.ts
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@4.0.0";

interface SaleEmailRequest {
  ownerEmail: string;
  productName: string;
  amount: number;
  buyerName: string;
  chatUrl: string;
}

serve(async (req) => {
  const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
  
  const { ownerEmail, productName, amount, buyerName, chatUrl } = await req.json();
  
  await resend.emails.send({
    from: "Token Pro <vendas@seudominio.com>",
    to: [ownerEmail],
    subject: `💰 Venda Aprovada - ${productName}`,
    html: `
      <h1>Nova Venda Aprovada!</h1>
      <p><strong>Produto:</strong> ${productName}</p>
      <p><strong>Valor:</strong> R$ ${amount.toFixed(2)}</p>
      <p><strong>Comprador:</strong> ${buyerName}</p>
      <br/>
      <a href="${chatUrl}" style="background:#22c55e;color:white;padding:12px 24px;text-decoration:none;border-radius:8px;">
        Abrir Chat com Cliente
      </a>
    `,
  });
  
  return new Response(JSON.stringify({ success: true }));
});
```

### 3. Modificar Webhook do Mercado Pago

Adicionar chamada para enviar e-mail após venda aprovada:

```typescript
// No mercadopago-webhook/index.ts, após criar o chat:

// Buscar e-mail do owner
const { data: ownerProfile } = await supabase
  .from('profiles')
  .select('email')
  .eq('user_id', purchase.owner_id)
  .single();

// Enviar e-mail de venda
if (ownerProfile?.email && conversationId) {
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
      chatUrl: `https://tokenpro.site/admin/chats?conv=${conversationId}`,
    }),
  });
}
```

### 4. Atualizar `supabase/config.toml`

Adicionar a nova função com `verify_jwt = false` para permitir chamadas internas:

```toml
[functions.send-sale-email]
verify_jwt = false
```

## Fluxo Completo

```
Pagamento Aprovado (Mercado Pago)
        ↓
Webhook recebe confirmação
        ↓
Atualiza status da compra
        ↓
Cria chat automaticamente
        ↓
Busca e-mail do dono da loja
        ↓
Envia e-mail via Resend
        ↓
Você recebe e-mail com link do chat
```

## Arquivos a Serem Modificados

| Arquivo | Ação |
|---------|------|
| `supabase/functions/send-sale-email/index.ts` | Criar (nova edge function) |
| `supabase/functions/mercadopago-webhook/index.ts` | Modificar (adicionar chamada de e-mail) |
| `supabase/config.toml` | Modificar (adicionar nova função) |

## Próximos Passos

1. **Você**: Acessa https://resend.com e cria/obtém a API Key
2. **Eu**: Adiciono a secret e implemento o código
3. **Você**: Testa fazendo uma compra de teste

## Sobre o Domínio do Resend

O e-mail será enviado de um endereço como `vendas@seudominio.com`. Para isso funcionar:
- Você precisa validar um domínio no Resend
- Ou, para testes, o Resend permite enviar de `onboarding@resend.dev` (mas só para seu próprio e-mail)
