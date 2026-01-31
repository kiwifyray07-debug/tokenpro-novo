
# Plano: Entrega de Múltiplos Chats por Quantidade

## Problema Identificado

O sistema atual **não suporta** entrega de múltiplas contas quando o cliente compra quantidade > 1.

```
Cliente compra 2 unidades do mesmo produto
         │
         ▼
    1 registro de compra (quantity: 2)
         │
         ▼
    Webhook cria 1 chat + envia 1 conta  ← ERRADO!
         │
         ▼
    Deveria criar 2 chats + enviar 2 contas  ← CORRETO
```

---

## Motivo Técnico

**Arquivo: `mercadopago-webhook/index.ts` (linhas 262-282)**

```typescript
// Busca APENAS 1 conta, ignorando purchase.quantity
let accountQuery = supabase
  .from('product_accounts')
  ...
  .limit(1);  // ← PROBLEMA: sempre 1
```

E o índice de unicidade:
```
unique_conversation_per_buyer_product_owner (buyer_user_id, product_id, owner_id)
```

Significa que só pode existir **1 chat** por combinação buyer + product + owner, mesmo se comprar 10 unidades.

---

## Solução Proposta

### Opção: Múltiplas Mensagens no Mesmo Chat

Em vez de criar múltiplos chats (que o índice não permite), enviar **múltiplas mensagens** com cada conta:

```
┌─────────────────────────────────────────────────────────────────┐
│ Chat: Compra de "Netflix Premium"                               │
├─────────────────────────────────────────────────────────────────┤
│ 🤖 Sistema (auto):                                              │
│    [Conta 1] usuario1@email.com / senha123                      │
│                                                                 │
│ 🤖 Sistema (auto):                                              │
│    [Conta 2] usuario2@email.com / senha456                      │
│                                                                 │
│ ✅ 2 contas entregues automaticamente                          │
└─────────────────────────────────────────────────────────────────┘
```

---

## Mudanças Necessárias

### 1. Webhook do Mercado Pago (`mercadopago-webhook/index.ts`)

**Alteração na lógica de entrega:**

```typescript
// ANTES: busca 1 conta
.limit(1)

// DEPOIS: busca quantidade da compra
.limit(purchase.quantity)
```

**Alteração no loop de envio:**

```typescript
// ANTES: envia 1 mensagem
if (autoMessage) {
  await supabase.from('chat_messages').insert({ content: autoMessage });
}

// DEPOIS: loop por quantidade
for (let i = 0; i < accounts.length; i++) {
  const account = accounts[i];
  const messagePrefix = accounts.length > 1 
    ? `[Conta ${i + 1}/${accounts.length}]\n` 
    : '';
  
  await supabase.from('chat_messages').insert({
    content: messagePrefix + account.content,
    is_auto_message: true,
  });
  
  // Deletar conta do estoque
  await supabase.from('product_accounts').delete().eq('id', account.id);
}
```

### 2. Edge Function `send-purchase-delivery/index.ts`

Mesma lógica para reenvio manual.

---

## Fluxo Final

```
Cliente adiciona 2x "Netflix Premium" ao carrinho
         │
         ▼
    Faz pagamento PIX
         │
         ▼
    1 registro de compra (quantity: 2)
         │
         ▼
    Webhook detecta aprovação
         │
         ▼
    Cria 1 chat (ou usa existente)
         │
         ▼
    Busca 2 contas do estoque (limit = quantity)
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│ Chat recebe 2 mensagens automáticas:                            │
│                                                                 │
│ [Conta 1/2]                                                     │
│ usuario1@email.com                                              │
│ senha123                                                        │
│                                                                 │
│ [Conta 2/2]                                                     │
│ usuario2@email.com                                              │
│ senha456                                                        │
└─────────────────────────────────────────────────────────────────┘
         │
         ▼
    Remove 2 contas do estoque
         │
         ▼
    ✅ Funciona OFFLINE (backend processa tudo)
```

---

## Arquivos a Modificar

| Arquivo | Ação |
|---------|------|
| `supabase/functions/mercadopago-webhook/index.ts` | Alterar lógica para processar `quantity` |
| `supabase/functions/send-purchase-delivery/index.ts` | Mesma alteração para reenvio |

---

## Múltiplas Ofertas

A lógica funciona igual para ofertas múltiplas:

```
Compra: 2x "Mensal - 30D" + 3x "Anual - 12M"
         │
         ▼
    2 registros de compra:
    - Mensal (quantity: 2)
    - Anual (quantity: 3)
         │
         ▼
    Chat Mensal: 2 contas entregues
    Chat Anual: 3 contas entregues
```

---

## Offline Garantido

O processamento é 100% no backend (Edge Function). Não depende de:
- Admin estar online
- Navegador do comprador aberto
- Nenhuma ação manual

O Mercado Pago envia o webhook → Backend processa automaticamente → Comprador recebe as contas no chat.

---

## Resultado Esperado

| Cenário | Antes | Depois |
|---------|-------|--------|
| Compra 2 unidades | 1 conta entregue | 2 contas entregues |
| Múltiplas ofertas | 1 conta por oferta | N contas por oferta |
| Admin offline | Funciona ✅ | Funciona ✅ |
| Mensagem no chat | 1 mensagem | 1 mensagem por conta |
