
# Plano: Corrigir Mensagem Automática para Oferta Específica

## Problema Identificado

Quando um cliente compra uma oferta específica (por exemplo, "Anual - 12M"), o sistema está enviando a mensagem automática da oferta errada ("Mensal - 30D").

**Causa Raiz:**
O código no Cart.tsx extrai o nome da oferta de forma incorreta:

```javascript
// Nome do produto no carrinho:
"CONTAS CRUNCHYROLL BARATAS - 30D + ENTREGA AUTOMÁTICA - Anual - 12M"

// Código atual (problemático):
const nameParts = product.name.split(' - ');
offerName = nameParts[nameParts.length - 1]; // Resulta em "12M" apenas
```

Depois, o PurchaseChat.tsx tenta encontrar a oferta onde `name === "12M"`, mas no banco a oferta está salva como `"Anual - 12M"`, então não encontra e usa o fallback errado.

---

## Solução

Adicionar um campo `offerName` explícito no tipo `Product` que será preenchido quando uma oferta específica for selecionada. Isso elimina a necessidade de extrair o nome da oferta do nome do produto.

---

## Etapas de Implementação

### 1. Atualizar o Tipo Product
No arquivo `src/types/product.ts`:
- Adicionar campo `offerName?: string` na interface Product

### 2. Atualizar ProductDetails.tsx
Quando adicionar ao carrinho com oferta selecionada:
- Passar o `offerName` diretamente: `offerName: selectedOffer.name`

### 3. Atualizar Cart.tsx
No `startPixPayment`:
- Usar `product.offerName` diretamente em vez de tentar extrair do nome
- Remover a lógica de split por " - "

### 4. Verificar PurchaseChat.tsx
A lógica de match já está correta - ela busca `offers.find((o) => o.name === offerName)`. Com o `offerName` correto sendo passado, funcionará.

---

## Detalhes Técnicos

### Arquivo: src/types/product.ts
```text
export interface Product {
  id: string;
  name: string;
  description: string;
  // ... campos existentes ...
  offerName?: string;  // NOVO: Nome da oferta selecionada
}
```

### Arquivo: src/pages/ProductDetails.tsx
```text
// Linha ~85 e ~111 - handleAddToCart e handleBuyNow
addToCart({
  id: product.id,
  name: selectedOffer ? `${product.name} - ${selectedOffer.name}` : product.name,
  // ... outros campos ...
  offerName: selectedOffer?.name || undefined,  // NOVO
}, cartQuantity);
```

### Arquivo: src/pages/Cart.tsx
```text
// Linha ~180-193 - startPixPayment
const itemsWithOffer = items.map(({ product, quantity }) => {
  return {
    id: product.id,
    name: product.name,
    quantity,
    price: product.price,
    image: product.image,
    offer_name: product.offerName || null,  // USA DIRETAMENTE
  };
});
```

---

## Fluxo Corrigido

1. Usuário seleciona oferta "Anual - 12M" na página do produto
2. Ao clicar em "Comprar", o produto é adicionado ao carrinho com `offerName: "Anual - 12M"`
3. No checkout, o `offer_name: "Anual - 12M"` é enviado para criar a compra
4. A compra é salva com `offer_name = "Anual - 12M"`
5. No chat, o sistema busca `offers.find(o => o.name === "Anual - 12M")` e encontra a oferta correta
6. A mensagem automática correta é enviada

---

## Arquivos a Modificar

1. `src/types/product.ts` - Adicionar campo offerName
2. `src/pages/ProductDetails.tsx` - Passar offerName ao adicionar ao carrinho
3. `src/pages/Cart.tsx` - Usar product.offerName diretamente

---

## Resultado Esperado

- Quando o cliente comprar a oferta "Anual - 12M", receberá a mensagem automática configurada para essa oferta
- Quando comprar "Mensal - 30D", receberá a mensagem da oferta mensal
- O sistema não dependerá mais de parsing do nome do produto
