
# Plano: Mensagem de Chat Automático por Oferta

## Objetivo
Permitir que cada oferta de um produto tenha sua própria mensagem automática de chat pós-compra, em vez de uma mensagem única para todo o produto.

---

## Resumo das Mudanças

Quando um produto tem múltiplas ofertas, cada oferta poderá ter sua própria mensagem de chat. O sistema identificará qual oferta foi comprada e enviará a mensagem correspondente no chat pós-compra.

---

## Etapas de Implementação

### 1. Atualizar a Estrutura de Ofertas
Adicionar o campo `auto_chat_message` na estrutura de cada oferta:
- Antes: `{ name, price, stock }`
- Depois: `{ name, price, stock, auto_chat_message }`

### 2. Adicionar Campo na Tabela de Compras
Criar uma coluna `offer_name` na tabela `purchases` para identificar qual oferta foi comprada.

### 3. Atualizar o Formulário de Produto
- Quando "Múltiplas Ofertas" estiver ativo, exibir um campo de texto para mensagem automática em cada oferta
- Remover ou esconder o campo de mensagem global quando há múltiplas ofertas
- Adicionar preview de chat para cada oferta

### 4. Passar a Oferta na Compra
Modificar o fluxo de carrinho e pagamento para incluir o nome da oferta:
- `ProductDetails.tsx`: já inclui nome da oferta no nome do produto
- `Cart.tsx`: enviar informação da oferta para a edge function
- `create-pix-payment`: salvar `offer_name` na compra

### 5. Buscar Mensagem Correta no Chat
Modificar a lógica que envia a mensagem automática:
- `PaymentSuccess.tsx` e `PurchaseChat.tsx`: buscar a mensagem da oferta específica baseando-se no `product_name` ou `offer_name` da compra

---

## Detalhes Técnicos

### Migração do Banco de Dados
```text
ALTER TABLE purchases 
ADD COLUMN offer_name TEXT DEFAULT NULL;
```

### Estrutura ProductOffer Atualizada
```text
interface ProductOffer {
  name: string;
  price: number;
  stock: number;
  auto_chat_message?: string;  // NOVO
}
```

### Lógica de Seleção da Mensagem
```text
1. Buscar produto com ofertas
2. Se has_multiple_offers = true:
   - Identificar oferta pelo nome (purchase.offer_name ou extraído do product_name)
   - Usar auto_chat_message da oferta
3. Senão:
   - Usar auto_chat_message do produto
```

### Arquivos a Modificar
- `src/hooks/useProducts.tsx` - Atualizar interface ProductOffer
- `src/pages/admin/ProductForm.tsx` - Adicionar campo de mensagem por oferta
- `src/components/admin/ChatConfigSection.tsx` - Adaptar para suportar múltiplas mensagens
- `src/pages/Cart.tsx` - Incluir offer_name nos dados de pagamento
- `supabase/functions/create-pix-payment/index.ts` - Salvar offer_name
- `src/pages/PaymentSuccess.tsx` - Buscar mensagem da oferta correta
- `src/components/PurchaseChat.tsx` - Buscar mensagem da oferta correta

### Arquivos Novos
Nenhum arquivo novo necessário

---

## Experiência do Usuário

**Para o Administrador (no formulário de produto):**
- Ao ativar "Múltiplas Ofertas", cada oferta terá seu próprio campo de "Mensagem Automática do Chat"
- Preview do chat mostrará a mensagem da primeira oferta ou da selecionada

**Para o Comprador:**
- Após pagar, receberá a mensagem específica da oferta que comprou
- Se comprou "Oferta 2", verá a mensagem configurada para "Oferta 2"
