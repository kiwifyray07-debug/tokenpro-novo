

# Plano: Correções no Sistema de Estoque

## Problemas Identificados

| Problema | Situação Atual |
|----------|----------------|
| Estoque desatualizado | Oferta mostra "9 em estoque" mas só tem 2 contas |
| Estoque não sincroniza | Ao adicionar conta, campo não atualiza |
| Oferta esgotada selecionável | Usuário pode clicar em ofertas sem estoque |

---

## O Que Será Feito

### 1. Zerar Estoques de Todos os Produtos

Executar SQL para resetar todos os estoques para 0:

```sql
-- Zerar stock de produtos simples
UPDATE products SET stock = 0;

-- Zerar stock dentro do JSON de ofertas
UPDATE products 
SET offers = (
  SELECT jsonb_agg(
    offer || '{"stock": 0}'::jsonb
  )
  FROM jsonb_array_elements(offers) AS offer
)
WHERE has_multiple_offers = true AND offers IS NOT NULL;
```

---

### 2. Sincronizar Estoque Automaticamente

**Problema:** O `onStockChange` atualiza apenas o `formData` local, mas não salva no banco de dados até clicar "Salvar". Como o banco já tem um valor antigo (9), ele mostra isso.

**Solução:** Quando `AccountsStockSection` detecta mudança, atualizar diretamente no banco:

**AccountsStockSection.tsx:**
```tsx
// Após adicionar/remover conta, notificar a contagem E atualizar banco
useEffect(() => {
  if (onStockChange && !isNewProduct) {
    onStockChange(accounts.length);
  }
}, [accounts.length, onStockChange, isNewProduct]);
```

**ProductForm.tsx - handleSubmit:**
Garantir que ao salvar, o estoque venha da contagem real de contas.

---

### 3. Bloquear Seleção de Ofertas Esgotadas

**OfferSelect.tsx:**

```text
┌─────────────────────────────────────────────────────────────────┐
│ Escolha um item                                             ▾   │
├─────────────────────────────────────────────────────────────────┤
│ Mensal - 30D                                         R$ 2,00    │
│ ( 2 em estoque )                                                │
├─────────────────────────────────────────────────────────────────┤
│ Anual - 12M                            ⚠️ ESGOTADO   R$ 9,90    │
│ ( 0 em estoque )                                                │
│ ────────────────────────────────────────────────────────────────│
│ Clicou → Toast: "Esta oferta está esgotada"                     │
└─────────────────────────────────────────────────────────────────┘
```

**Código:**
```tsx
const isOutOfStock = stock === 0;

return (
  <button
    onClick={() => {
      if (isOutOfStock) {
        toast.error('Esta oferta está esgotada');
        return;
      }
      handleSelect(index);
    }}
    className={`... ${isOutOfStock ? 'opacity-50 cursor-not-allowed' : ''}`}
  >
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-2">
        <span>{offer.name}</span>
        {isOutOfStock && (
          <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
            ESGOTADO
          </Badge>
        )}
      </div>
      <span className="text-xs text-muted-foreground">
        ( {stock} em estoque )
      </span>
    </div>
    ...
  </button>
);
```

---

## Arquivos a Modificar

| Arquivo | Ação |
|---------|------|
| SQL Migration | Zerar todos os estoques |
| `src/components/OfferSelect.tsx` | Adicionar bloqueio de ofertas esgotadas |
| `src/pages/admin/ProductForm.tsx` | Garantir sincronização correta |

---

## Fluxo Final

```text
Admin abre edição do produto
         │
         ▼
Estoque mostra 0 (zerado pela migração)
         │
         ▼
Admin adiciona 5 contas ao estoque
         │
         ▼
┌─────────────────────────────────────────┐
│ - Campo "Estoque (automático)" → 5      │
│ - Salva produto (persistido no banco)   │
└─────────────────────────────────────────┘
         │
         ▼
Cliente abre página do produto
         │
         ▼
┌─────────────────────────────────────────┐
│ Oferta com estoque 5 → Clicável         │
│ Oferta com estoque 0 → Bloqueada        │
│   • Aparece "ESGOTADO" em vermelho      │
│   • Clique mostra toast de erro         │
│   • Visual esmaecido (opacity 50%)      │
└─────────────────────────────────────────┘
```

---

## Resultado Esperado

| Cenário | Antes | Depois |
|---------|-------|--------|
| Estoque inicial | 9 (incorreto) | 0 (zerado) |
| Adiciona 2 contas | Continua 9 | Mostra 2 |
| Oferta sem estoque | Clicável | Bloqueada + toast |
| Visual esgotado | Normal | Esmaecido + badge |

