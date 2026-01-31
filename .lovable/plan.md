
## Plano: Adicionar Botao de Duplicar Estoque

### O que sera feito
Adicionar um botao com icone de duplicar ao lado do botao de editar (lapis) em cada item do estoque. Quando clicado, o sistema criara uma copia identica da conta no final da fila do estoque.

### Como vai funcionar
- Um novo icone aparecera ao lado do lapis em cada conta do estoque
- Ao clicar, uma copia exata do conteudo da conta sera adicionada ao final da fila
- A conta duplicada tera a mesma logica de entrega: quando a primeira for vendida, a copia sera a proxima da fila
- Isso permite manter produtos "infinitos" onde varias pessoas podem usar as mesmas credenciais

### Fluxo visual

```
Antes:                           Depois:
[#1] Conta X  [Editar] [Excluir] [#1] Conta X  [Duplicar] [Editar] [Excluir]
[#2] Conta Y  [Editar] [Excluir] [#2] Conta Y  [Duplicar] [Editar] [Excluir]
```

---

## Detalhes Tecnicos

### Arquivo: src/components/admin/AccountsStockSection.tsx

**Mudancas:**
1. Importar o icone `Copy` do lucide-react
2. Adicionar nova funcao `handleDuplicateAccount` que:
   - Pega o conteudo da conta selecionada
   - Usa a mutation `createAccount` ja existente para criar uma copia
   - A nova conta vai automaticamente para o final da fila (logica ja existente no hook)

3. Adicionar novo botao com icone `Copy` entre os botoes existentes:
   - Posicao: antes do lapis (Editar)
   - Tooltip/estilo: similar aos outros botoes
   - Estado de loading durante a duplicacao

### Hook useProductAccounts.tsx

Nenhuma mudanca necessaria. A funcao `useCreateAccount` ja:
- Calcula a proxima posicao automaticamente (final da fila)
- Trata o `offer_name` corretamente para multiplas ofertas
- Invalida o cache para atualizar a lista

### Comportamento esperado
1. Usuario clica no icone de duplicar
2. Sistema cria nova conta com:
   - Mesmo `content` (conteudo identico)
   - Mesmo `product_id`
   - Mesmo `offer_name` (para multiplas ofertas)
   - Nova `position` (final da fila)
3. Lista atualiza automaticamente
4. Toast de sucesso: "Conta duplicada com sucesso"
