
# Plano: Permitir Controle Manual do "Estoque Esgotado"

## Problema Identificado

O código atual **sempre sobrescreve** o valor de `is_sold_out` baseado na contagem de contas:

```tsx
// Linha 577 (oferta única)
is_sold_out: count === 0

// Linha 657 (múltiplas ofertas)
setFormData(prev => ({ ...prev, is_sold_out: allZero }));
```

Isso significa que toda vez que as contas são carregadas, o toggle é automaticamente alterado, impedindo o administrador de fazer alterações manuais.

---

## O Que Você Quer

| Comportamento Desejado | Situação |
|------------------------|----------|
| Auto-ativar "Esgotado" | Quando estoque chegar a 0 |
| Permitir ativar manualmente | Mesmo com estoque > 0 (manutenção) |
| Permitir desativar manualmente | A qualquer momento |
| Salvar a escolha | Não sobrescrever após carregar |

---

## Solução

Mudar a lógica para:

1. **Só AUTO-ATIVAR** quando estoque mudar **DE > 0 PARA = 0**
2. **NÃO AUTO-DESATIVAR** quando estoque subir (deixar o admin decidir)
3. **Toggle manual sempre funciona** - o admin pode ligar/desligar quando quiser

---

## Mudanças no Código

### ProductForm.tsx - Oferta Única (linha 573-579)

**Antes:**
```tsx
onStockChange={(count) => {
  setFormData(prev => ({ 
    ...prev, 
    stock: count,
    is_sold_out: count === 0  // SEMPRE define
  }));
}}
```

**Depois:**
```tsx
onStockChange={(count) => {
  setFormData(prev => {
    // Só auto-ativar se estoque CHEGAR a 0 (não se já estava zerado)
    const shouldAutoActivate = count === 0 && prev.stock > 0;
    return { 
      ...prev, 
      stock: count,
      // Só ativa automaticamente, nunca desativa
      is_sold_out: shouldAutoActivate ? true : prev.is_sold_out
    };
  });
}}
```

### ProductForm.tsx - Múltiplas Ofertas (linha 647-658)

**Antes:**
```tsx
const allZero = currentOfferStocks.every(s => s === 0);
setFormData(prev => ({ ...prev, is_sold_out: allZero }));  // SEMPRE define
```

**Depois:**
```tsx
const allZero = currentOfferStocks.every(s => s === 0);
const wasAllZero = offers.every((o, i) => {
  if (i === index) return offerStockCounts.current[o.name || `offer_${i}`] ?? o.stock;
  return offerStockCounts.current[o.name || `offer_${i}`] ?? o.stock;
}).every(s => s === 0);

// Só auto-ativa quando TODOS esgotar, nunca desativa automaticamente
if (allZero && !wasAllZero) {
  setFormData(prev => ({ ...prev, is_sold_out: true }));
}
```

---

## Resultado Final

| Ação | Resultado |
|------|-----------|
| Estoque de 5 vai para 0 | "Estoque Esgotado" ativa automaticamente |
| Admin liga "Estoque Esgotado" manualmente | Funciona! Pode ligar a qualquer momento |
| Admin desliga "Estoque Esgotado" manualmente | Funciona! Pode desligar a qualquer momento |
| Adiciona contas ao estoque | NÃO desativa o toggle (admin decide) |
| Carrega a página com estoque 0 | Mantém o valor salvo no banco |

---

## Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `src/pages/admin/ProductForm.tsx` | Ajustar lógica do `onStockChange` para oferta única (linhas 573-579) |
| `src/pages/admin/ProductForm.tsx` | Ajustar lógica do `onStockChange` para múltiplas ofertas (linhas 647-658) |
