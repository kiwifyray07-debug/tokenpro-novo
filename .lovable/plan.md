
# Plano: Chat Separado por Compra

## Problema Identificado

O sistema atual tem um índice de unicidade na tabela `chat_conversations`:

```
unique_conversation_per_buyer_product_owner (buyer_user_id, product_id, owner_id)
```

Isso significa que só pode existir **1 chat por combinação comprador + produto + vendedor**, mesmo que o comprador faça múltiplas compras do mesmo produto.

Exemplo do que está acontecendo:

```text
Compra 1: 17:41 → Chat criado
Compra 2: 01:22 → Mesmo chat (conflito de unicidade)

Resultado: 2 compras compartilham 1 chat
           Mensagens misturadas de ambas as entregas
```

---

## Solução: Adicionar purchase_id à Conversa

A solução é vincular cada chat a uma compra específica através de uma nova coluna `purchase_id`.

---

## Mudanças no Banco de Dados

### 1. Adicionar coluna purchase_id

```sql
ALTER TABLE chat_conversations 
ADD COLUMN purchase_id uuid REFERENCES purchases(id);
```

### 2. Remover índice antigo e criar novo

```sql
DROP INDEX IF EXISTS unique_conversation_per_buyer_product_owner;

CREATE UNIQUE INDEX unique_conversation_per_purchase 
ON chat_conversations (purchase_id) 
WHERE purchase_id IS NOT NULL;
```

Isso garante 1 chat por compra.

### 3. Associar chats existentes às compras

Migrar dados para vincular chats existentes às suas respectivas compras (quando possível).

---

## Mudanças no Código

### 1. Webhook do Mercado Pago

**Arquivo:** `supabase/functions/mercadopago-webhook/index.ts`

Alterar a criação de conversa para incluir `purchase_id`:

```typescript
// ANTES
const { data: insertedConv } = await supabase
  .from('chat_conversations')
  .insert({
    buyer_user_id: purchase.user_id,
    product_id: purchase.product_id,
    owner_id: purchase.owner_id,
    status: 'active',
  })

// DEPOIS
const { data: insertedConv } = await supabase
  .from('chat_conversations')
  .insert({
    buyer_user_id: purchase.user_id,
    product_id: purchase.product_id,
    owner_id: purchase.owner_id,
    purchase_id: purchase.id,  // NOVO
    status: 'active',
  })
```

### 2. Componente PurchaseChat

**Arquivo:** `src/components/PurchaseChat.tsx`

Alterar a busca de conversa para usar `purchase_id`:

```typescript
// ANTES (busca por produto)
const { data: existingConv } = await supabase
  .from('chat_conversations')
  .select('id')
  .eq('buyer_user_id', user.id)
  .eq('product_id', productId)
  .maybeSingle();

// DEPOIS (busca por compra específica)
const { data: existingConv } = await supabase
  .from('chat_conversations')
  .select('id')
  .eq('purchase_id', purchaseId)
  .maybeSingle();
```

### 3. Edge Function send-purchase-delivery

**Arquivo:** `supabase/functions/send-purchase-delivery/index.ts`

Mesma alteração para buscar/criar chat por `purchase_id`.

### 4. Hook useChats (Admin)

**Arquivo:** `src/hooks/useChats.tsx`

Atualizar para incluir `purchase_id` nos dados retornados.

---

## Fluxo Após Mudança

```text
Compra 1: 17:41 
    │
    ▼
Chat A criado (purchase_id = compra_1)
    │
    ▼
Entrega: "Conta 1..." → Chat A

Compra 2: 01:22
    │
    ▼
Chat B criado (purchase_id = compra_2)
    │
    ▼
Entrega: "Conta 2..." → Chat B

Resultado: Cada compra tem seu próprio chat ✅
```

---

## Arquivos a Modificar

| Arquivo | Ação |
|---------|------|
| SQL Migration | Adicionar `purchase_id`, remover índice antigo, criar novo |
| `supabase/functions/mercadopago-webhook/index.ts` | Criar chat com `purchase_id` |
| `supabase/functions/send-purchase-delivery/index.ts` | Buscar chat por `purchase_id` |
| `src/components/PurchaseChat.tsx` | Buscar/criar chat por `purchaseId` |
| `src/hooks/useChats.tsx` | Incluir `purchase_id` nas queries |

---

## Resultado Esperado

| Cenário | Antes | Depois |
|---------|-------|--------|
| 2 compras do mesmo produto | 1 chat compartilhado | 2 chats separados |
| Mensagens de entrega | Misturadas | Cada uma no seu chat |
| Histórico de compra | Confuso | Claro e organizado |
| Admin vê chats | Por produto | Por compra individual |
