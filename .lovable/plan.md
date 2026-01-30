

# Plano: Ajustes no Sistema de Estoque de Contas

## Resumo das Alterações

| Solicitação | O Que Será Feito |
|-------------|------------------|
| Remover "Mensagem Chat Pós-Compra" | Deletar seção de ofertas únicas e múltiplas |
| Estoque = Quantidade de Contas | Sincronizar automaticamente o número do estoque |
| Estoque Esgotado automático | Ativar `is_sold_out` quando 0 contas |
| Sem estoque = embaçado + sem botões | Já funciona! (ProductCard e ProductDetails) |

---

## 1. Remover "Mensagem do Chat Pós-Compra"

### ProductForm.tsx

**Remover (linhas 648-655):**
```tsx
{/* Chat Configuration - Only show for single offer products */}
{!formData.has_multiple_offers && (
  <ChatConfigSection
    autoChatMessage={formData.auto_chat_message || ''}
    onAutoChatMessageChange={(value) => setFormData(prev => ({ ...prev, auto_chat_message: value }))}
    productName={formData.name}
  />
)}
```

**Remover (linhas 604-617) - Dentro de cada oferta múltipla:**
```tsx
{/* Auto chat message per offer */}
<div>
  <Label>Mensagem do Chat Pós-Compra</Label>
  <Textarea ... />
</div>
```

**Remover import (linha 13):**
```tsx
import ChatConfigSection from '@/components/admin/ChatConfigSection';
```

**Remover do estado inicial (linha 43):**
```tsx
auto_chat_message: '',
```

---

## 2. Sincronizar Estoque com Quantidade de Contas

### AccountsStockSection.tsx

Adicionar callback `onStockChange` para notificar o componente pai quando contas são adicionadas/removidas:

```tsx
interface AccountsStockSectionProps {
  productId: string;
  offerName?: string | null;
  isNewProduct?: boolean;
  onStockChange?: (count: number) => void; // NOVO
}

// Chamar quando accounts mudar
useEffect(() => {
  if (onStockChange) {
    onStockChange(accounts.length);
  }
}, [accounts.length, onStockChange]);
```

### ProductForm.tsx

Receber a contagem e atualizar automaticamente:

**Para oferta única:**
```tsx
<AccountsStockSection 
  productId={id} 
  offerName={null}
  onStockChange={(count) => {
    setFormData(prev => ({ 
      ...prev, 
      stock: count,
      is_sold_out: count === 0 // Auto-ativar esgotado
    }));
  }}
/>
```

**Para múltiplas ofertas:**
```tsx
<AccountsStockSection 
  productId={id} 
  offerName={offer.name}
  onStockChange={(count) => {
    updateOffer(index, 'stock', count);
    // Verificar se TODAS as ofertas estão zeradas
    const allZero = offers.every((o, i) => 
      i === index ? count === 0 : o.stock === 0
    );
    if (allZero) {
      setFormData(prev => ({ ...prev, is_sold_out: true }));
    } else {
      setFormData(prev => ({ ...prev, is_sold_out: false }));
    }
  }}
/>
```

**Tornar campo Estoque somente leitura:**
```tsx
<Input
  id="stock"
  type="number"
  min="0"
  value={formData.stock}
  readOnly // Campo desabilitado
  className="bg-secondary mt-1 opacity-60 cursor-not-allowed"
/>
```

---

## 3. Estoque Esgotado Automático

Quando a contagem de contas chegar a 0:
- `is_sold_out = true` automaticamente
- Na loja, produto aparece embaçado com badge "ESGOTADO"
- Botões de compra e carrinho ficam ocultos

Quando adicionar pelo menos 1 conta:
- `is_sold_out = false` automaticamente
- Produto volta ao normal

---

## 4. O Que Já Funciona (Não Precisa Mudar)

### ProductCard.tsx (linha 47-56, 93-110)
Já implementado:
- Imagem embaçada quando `isSoldOut`
- Badge "ESGOTADO" visível
- Botões de compra/carrinho ocultos

### ProductDetails.tsx (linhas 136-149, 195-258, 320-405)
Já implementado:
- Badge "ESGOTADO" na imagem
- Alerta "Produto Indisponível"
- Seletor de ofertas e botões ocultos

---

## Arquivos a Modificar

| Arquivo | Ação |
|---------|------|
| `src/pages/admin/ProductForm.tsx` | Remover ChatConfigSection, remover campo auto_chat_message das ofertas, sincronizar estoque |
| `src/components/admin/AccountsStockSection.tsx` | Adicionar callback `onStockChange` |
| `src/components/admin/ChatConfigSection.tsx` | DELETAR (não será mais usado) |

---

## Fluxo Final

```text
Administrador edita produto
         │
         ▼
Adiciona 5 contas ao estoque
         │
         ▼
┌─────────────────────────────────────────┐
│ - Campo "Estoque" mostra 5             │
│ - "Estoque Esgotado" desativado        │
│ - Produto aparece normal na loja       │
└─────────────────────────────────────────┘
         │
         ▼
Vende 5 produtos (backend deleta contas)
         │
         ▼
┌─────────────────────────────────────────┐
│ - Campo "Estoque" mostra 0             │
│ - "Estoque Esgotado" ATIVADO auto      │
│ - Produto aparece embaçado + ESGOTADO  │
│ - Sem botões de compra/carrinho        │
└─────────────────────────────────────────┘
```

