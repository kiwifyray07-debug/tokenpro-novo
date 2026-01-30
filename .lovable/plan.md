

# Plano: Entrega Automática no Backend (Funciona Mesmo Offline)

## Problema Identificado

O sistema atual **depende do comprador estar online** para criar o chat e enviar a mensagem automática. Quando o cliente paga o PIX e fecha a página, o chat nunca é criado - por isso você não vê os clientes novos no painel de Chats.

**Comprovação do problema:**
- Valmir Caetano (Canva Pro) - compra aprovada às 21:58 - **SEM chat**
- Milton (Spotify 3M) - compra aprovada às 21:50 - **SEM chat**

---

## Solução

Mover **toda a lógica de criação de chat e envio de mensagem automática para o backend (webhook)**, que é executado automaticamente quando o pagamento é aprovado - **independente de você ou do cliente estar online**.

---

## Etapas de Implementação

### Etapa 1: Atualizar o Webhook de Pagamento

Quando o Mercado Pago confirmar que o pagamento foi aprovado, o webhook vai:

1. **Verificar se é uma transição real** (evitar duplicações se o webhook for chamado várias vezes)
2. **Para cada compra aprovada:**
   - Criar a conversa de chat automaticamente
   - Buscar a mensagem automática correta (oferta específica ou fallback para produto)
   - Enviar a mensagem no chat
3. **Atualizar o estoque** (já faz hoje, mas vamos garantir que só acontece uma vez)

### Etapa 2: Ferramenta de Emergência no Painel Admin

Adicionar um botão "Enviar Entrega" em AdminPurchases para:
- Criar chat manualmente para compras que ficaram sem
- Reenviar a mensagem automática quando necessário

### Etapa 3: Criar Chat do Valmir e Milton

Após implementar, vamos executar a criação manual dos chats pendentes.

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `supabase/functions/mercadopago-webhook/index.ts` | Adicionar criação de chat + mensagem automática |
| `supabase/functions/send-purchase-delivery/index.ts` | **Novo** - Função para envio manual de entregas |
| `supabase/config.toml` | Registrar a nova edge function |
| `src/pages/admin/AdminPurchases.tsx` | Adicionar botão "Enviar Entrega" |

---

## Fluxo Corrigido

```text
Cliente paga PIX → Fecha a página
           ↓
Mercado Pago envia webhook → Backend processa
           ↓
Backend verifica status = "approved"
           ↓
1. Atualiza purchase para approved
2. Cria chat_conversation automaticamente
3. Busca mensagem automática (oferta específica ou produto)
4. Insere chat_message com a entrega
5. Atualiza estoque do produto
           ↓
Você abre o painel → Chat já está lá! ✓
```

---

## Detalhes Técnicos

### Webhook Mercadopago (mercadopago-webhook/index.ts)

Após atualizar as compras para `approved`, adicionar:

```typescript
// Para cada compra aprovada, criar chat e enviar mensagem
for (const purchase of updatedPurchases) {
  if (verifiedStatus === 'approved' && wasNotApprovedBefore) {
    // 1. Criar ou obter conversa existente
    const { data: conversation } = await supabase
      .from('chat_conversations')
      .upsert({
        buyer_user_id: purchase.user_id,
        product_id: purchase.product_id,
        owner_id: purchase.owner_id,
        status: 'active'
      }, { onConflict: 'buyer_user_id,product_id,owner_id' })
      .select('id')
      .single();

    // 2. Verificar se já existe mensagem automática
    const { data: existingMsg } = await supabase
      .from('chat_messages')
      .select('id')
      .eq('conversation_id', conversation.id)
      .eq('is_auto_message', true)
      .limit(1);

    if (!existingMsg?.length) {
      // 3. Buscar mensagem automática correta
      const { data: product } = await supabase
        .from('products')
        .select('auto_chat_message, has_multiple_offers, offers')
        .eq('id', purchase.product_id)
        .single();

      let autoMessage = null;
      
      // Tentar oferta específica primeiro
      if (product.has_multiple_offers && purchase.offer_name) {
        const offer = product.offers?.find(o => o.name === purchase.offer_name);
        autoMessage = offer?.auto_chat_message;
      }
      
      // Fallback para mensagem do produto
      if (!autoMessage) autoMessage = product.auto_chat_message;

      // 4. Enviar mensagem
      if (autoMessage) {
        await supabase.from('chat_messages').insert({
          conversation_id: conversation.id,
          sender_id: purchase.owner_id,
          sender_type: 'admin',
          content: autoMessage,
          is_auto_message: true
        });
      }
    }
  }
}
```

### Nova Edge Function (send-purchase-delivery/index.ts)

Permite criar chat e enviar mensagem manualmente para uma compra específica.

### AdminPurchases.tsx

Adicionar botão por compra aprovada:
- Se não tem chat → "Enviar Entrega"
- Se já tem chat → "Reenviar Mensagem"

---

## Resultado Esperado

1. **Entrega automática funciona 100%** - mesmo se cliente fechar a página ou você estiver offline
2. **Você nunca mais perde um cliente** - o chat aparece automaticamente
3. **Mensagem correta sempre** - usa oferta específica quando aplicável
4. **Botão de emergência** - para casos que já passaram sem chat

---

## Ação Imediata (Após Aprovação)

Criar chats e enviar mensagens para:
- **Valmir Caetano** (Canva Pro) - mensagem com link do Canva
- **Milton** (Spotify 3M) - mensagem com link do Spotify

