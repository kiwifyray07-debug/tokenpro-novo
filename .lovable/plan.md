
# Plano: Botão "Estoque Esgotado" para Produtos

## Objetivo
Adicionar uma opção manual para marcar um produto como "Estoque Esgotado", que vai:
- Deixar a imagem do produto embaçada na vitrine
- Remover os botões "Comprar" e "Adicionar ao Carrinho"

---

## Resumo das Mudanças

O administrador poderá ativar/desativar manualmente a opção "Estoque Esgotado" no formulário de edição do produto. Quando ativo, o produto continuará visível na loja, mas com a imagem embaçada e sem botões de compra.

---

## Etapas de Implementação

### 1. Adicionar Campo no Banco de Dados
Criar uma nova coluna `is_sold_out` na tabela `products`:
- Tipo: BOOLEAN
- Default: false

### 2. Atualizar Interface do Produto
Adicionar o campo `is_sold_out` nas interfaces TypeScript:
- `ProductDB` em `useProducts.tsx`
- `ProductInput` em `useProducts.tsx`

### 3. Adicionar Toggle no Formulário de Produto
No formulário de edição (`ProductForm.tsx`):
- Adicionar um Switch "Estoque Esgotado"
- Localização: Na seção de configurações, próximo ao "Produto Ativo"
- Visual: Switch com label e descrição explicativa

### 4. Modificar o Card do Produto
No componente `ProductCard.tsx`:
- Se `is_sold_out = true`:
  - Aplicar filtro de blur e opacidade na imagem
  - Adicionar badge "ESGOTADO" sobre a imagem
  - Remover os botões "Comprar" e "Adicionar ao Carrinho"
  - Manter o card clicável para ver detalhes

### 5. Modificar a Página de Detalhes
No componente `ProductDetails.tsx`:
- Se `is_sold_out = true`:
  - Aplicar efeito visual na imagem
  - Ocultar/desabilitar botões de compra
  - Mostrar mensagem "Produto Indisponível"

---

## Detalhes Técnicos

### Migração do Banco de Dados
```text
ALTER TABLE public.products 
ADD COLUMN is_sold_out BOOLEAN DEFAULT false;
```

### Interfaces Atualizadas
```text
// ProductDB
is_sold_out: boolean | null;

// ProductInput
is_sold_out?: boolean;
```

### Estilo do Card com Estoque Esgotado
```text
/* Imagem embaçada */
.sold-out-image {
  filter: blur(4px) grayscale(30%);
  opacity: 0.6;
}

/* Badge de esgotado */
.sold-out-badge {
  position: absolute;
  background: destructive;
  color: white;
  padding: 4px 12px;
}
```

### Arquivos a Modificar
- `src/hooks/useProducts.tsx` - Adicionar `is_sold_out` nas interfaces
- `src/pages/admin/ProductForm.tsx` - Adicionar toggle no formulário
- `src/components/ProductCard.tsx` - Aplicar efeitos visuais e ocultar botões
- `src/pages/ProductDetails.tsx` - Desabilitar compra e mostrar status

### Novo Campo no Formulário
O toggle será adicionado na seção "Status do Produto":
- Label: "Estoque Esgotado"
- Descrição: "Quando ativo, o produto aparecerá como esgotado com imagem embaçada e sem botões de compra"

---

## Experiência do Usuário

**Para o Administrador:**
- No formulário de produto, terá um switch "Estoque Esgotado"
- Pode ativar/desativar a qualquer momento
- Independente do estoque numérico real

**Para o Comprador:**
- Produto esgotado aparece com imagem embaçada/acinzentada
- Badge "ESGOTADO" visível sobre a imagem
- Não há botões de compra
- Pode clicar para ver detalhes do produto
- Na página de detalhes, verá mensagem de indisponibilidade
