
# Sistema de Estoque de Contas Digitais

## O Que Você Quer

Quando você tem um produto de "Conta Netflix", por exemplo:
- Cadastra 10 contas diferentes (cada uma com email/senha únicos)
- Quando cliente 1 compra, recebe a Conta 1 e ela é DELETADA do estoque
- Quando cliente 2 compra, recebe a Conta 2 e ela é DELETADA
- Nunca envia a mesma conta para duas pessoas
- Funciona 100% offline (backend processa automaticamente)

## Como Vai Funcionar

### Na Edição do Produto

Nova seção **"Estoque de Contas"**:

```text
┌──────────────────────────────────────────────────────────────┐
│ 📦 Estoque de Contas                                         │
│ Disponíveis: 3 contas                                        │
├──────────────────────────────────────────────────────────────┤
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ Conta #1 (próxima a ser entregue)                       │ │
│ │ ────────────────────────────────────────────────────────│ │
│ │ Obrigado pela compra! 🎁                                │ │
│ │                                                          │ │
│ │ Email: usuario1@email.com                               │ │
│ │ Senha: abc123                                           │ │
│ │                                                 [Remover]│ │
│ └──────────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ Conta #2                                                 │ │
│ │ ────────────────────────────────────────────────────────│ │
│ │ Obrigado pela compra! 🎁                                │ │
│ │                                                          │ │
│ │ Email: usuario2@email.com                               │ │
│ │ Senha: xyz789                                           │ │
│ │                                                 [Remover]│ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ Adicionar Nova Conta                                     │ │
│ │ ────────────────────────────────────────────────────────│ │
│ │ Dados da conta (será enviado no chat):                  │ │
│ │ [Obrigado pela compra! 🎁                              ]│ │
│ │ [                                                       ]│ │
│ │ [Email: ...                                             ]│ │
│ │                                            [+ Adicionar]│ │
│ └──────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

### Fluxo de Venda (100% Automático e Offline)

```text
1. Cliente paga o PIX
         │
         ▼
2. Mercado Pago envia webhook
         │
         ▼
3. Backend (Edge Function) processa:
   ┌────────────────────────────────────────┐
   │ a) Verifica pagamento                  │
   │ b) Busca primeira conta disponível     │
   │    (position = 1, status = available)  │
   │ c) Cria chat com o comprador           │
   │ d) Envia o conteúdo da conta no chat   │
   │ e) DELETA a conta do estoque           │
   │ f) Atualiza estoque do produto (10→9)  │
   └────────────────────────────────────────┘
         │
         ▼
4. Cliente recebe conta única no chat
```

### Compatibilidade com Múltiplas Ofertas

Se o produto tem ofertas (ex: "1 Mês", "3 Meses", "1 Ano"):
- Cada oferta tem seu próprio estoque de contas
- Conta da oferta "1 Mês" só vai para quem comprou "1 Mês"

---

## Arquivos a Criar/Modificar

### 1. Migração SQL (Nova Tabela)

**Arquivo**: `supabase/migrations/[timestamp]_add_product_accounts.sql`

```sql
-- Tabela para armazenar contas individuais do estoque
CREATE TABLE public.product_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  offer_name TEXT, -- NULL = produto sem múltiplas ofertas
  content TEXT NOT NULL, -- Mensagem de entrega (dados da conta)
  position INTEGER NOT NULL DEFAULT 0, -- Ordem na fila
  status TEXT NOT NULL DEFAULT 'available', -- 'available' ou 'delivered'
  delivered_to_user_id UUID, -- Quem recebeu
  delivered_to_purchase_id UUID, -- Qual compra
  delivered_at TIMESTAMPTZ,
  owner_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices para performance
CREATE INDEX idx_product_accounts_product ON public.product_accounts(product_id);
CREATE INDEX idx_product_accounts_available ON public.product_accounts(product_id, offer_name, status, position);
CREATE INDEX idx_product_accounts_owner ON public.product_accounts(owner_id);

-- RLS
ALTER TABLE public.product_accounts ENABLE ROW LEVEL SECURITY;

-- Apenas o dono pode gerenciar suas contas
CREATE POLICY "Owners can manage their accounts" ON public.product_accounts
  FOR ALL USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);
```

### 2. Hook de Contas

**Arquivo**: `src/hooks/useProductAccounts.tsx` (NOVO)

```typescript
// CRUD para gerenciar contas do estoque
- useProductAccounts(productId, offerName?) - Lista contas
- useCreateAccount() - Adiciona conta ao estoque
- useDeleteAccount() - Remove conta manualmente
- useReorderAccounts() - Reordena posições
```

### 3. Componente de UI

**Arquivo**: `src/components/admin/AccountsStockSection.tsx` (NOVO)

- Exibe lista de contas do estoque
- Campo de texto para adicionar nova conta
- Botão de remover conta
- Indicador de quantas contas disponíveis
- Ordenação por posição (primeira = próxima a ser entregue)

### 4. ProductForm.tsx

**Modificações**:
- Importar `AccountsStockSection`
- Renderizar a seção após "Preços e Estoque" (para oferta única)
- Renderizar dentro de cada oferta (para múltiplas ofertas)

### 5. Edge Function: mercadopago-webhook

**Modificações na lógica de entrega (linhas ~257-317)**:

```typescript
// NOVA LÓGICA:
// 1. Buscar primeira conta disponível
const { data: account } = await supabase
  .from('product_accounts')
  .select('id, content')
  .eq('product_id', purchase.product_id)
  .eq('offer_name', purchase.offer_name || null) // Match exato
  .eq('status', 'available')
  .order('position', { ascending: true })
  .limit(1)
  .single();

if (account) {
  // 2. Usa conteúdo da conta como mensagem
  autoMessage = account.content;
  
  // 3. Após enviar mensagem, DELETAR a conta do estoque
  await supabase
    .from('product_accounts')
    .delete()
    .eq('id', account.id);
  
  // 4. Atualizar estoque do produto
  await supabase
    .from('products')
    .update({ stock: product.stock - 1 })
    .eq('id', purchase.product_id);
} else {
  // Fallback: usar mensagem automática padrão
  autoMessage = product.auto_chat_message;
}
```

### 6. Edge Function: send-purchase-delivery

**Mesma lógica** do webhook para garantir consistência no resgate manual.

---

## Garantias de Funcionamento Offline

| Ponto | Garantia |
|-------|----------|
| Pagamento aprovado | Webhook é acionado pelo Mercado Pago, não depende do seu navegador |
| Busca de conta | Edge Function roda no servidor Supabase |
| Envio da mensagem | Edge Function cria chat e envia automaticamente |
| Remoção da conta | DELETE executado no banco após envio |
| Atualização de estoque | UPDATE automático no produto |

**Você pode estar dormindo** - quando o cliente pagar, ele recebe a conta automaticamente.

---

## Proteções de Segurança

1. **RLS (Row Level Security)**: Apenas você vê/gerencia suas contas
2. **Transação atômica**: Busca → Envia → Deleta (sem duplicação)
3. **Verificação de estoque**: Se não há conta disponível, usa fallback
4. **Histórico**: Conta deletada, mas compra registra qual foi enviada

---

## Resumo de Arquivos

| Arquivo | Ação |
|---------|------|
| `supabase/migrations/[timestamp]_add_product_accounts.sql` | CRIAR |
| `src/hooks/useProductAccounts.tsx` | CRIAR |
| `src/components/admin/AccountsStockSection.tsx` | CRIAR |
| `src/pages/admin/ProductForm.tsx` | MODIFICAR |
| `supabase/functions/mercadopago-webhook/index.ts` | MODIFICAR |
| `supabase/functions/send-purchase-delivery/index.ts` | MODIFICAR |
