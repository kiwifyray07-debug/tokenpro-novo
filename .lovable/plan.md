
# Plano: Layout Mobile com Imagem Grande no Topo

## Objetivo
Modificar o layout mobile da página de detalhes do produto para que a imagem fique grande no topo (ocupando toda a largura), com todas as informações (título, preço, descrição, botões) posicionadas abaixo da imagem.

---

## Mudança Visual

**Layout Atual (Mobile):**
```text
┌─────────────────────────────────┐
│ [Img]  │ Título                 │
│ 112px  │ Preço                  │
│        │ +10 Vendidos           │
└─────────────────────────────────┘
```

**Novo Layout (Mobile):**
```text
┌─────────────────────────────────┐
│                                 │
│     [Imagem Grande 100%]        │
│        aspect-[4/3]             │
│                                 │
├─────────────────────────────────┤
│ +10 Vendidos                    │
│ Título do Produto               │
│ Preço Original   -15%           │
│ R$ 2,00                         │
│                                 │
│ [Entrega Automática] 7 em estoque│
│                                 │
│ [Seletor de Oferta]             │
│                                 │
│ [Comprar]                [🛒]   │
│                                 │
│ Pagamento via [PIX]             │
└─────────────────────────────────┘
```

---

## Implementação

### Arquivo a Modificar
- `src/pages/ProductDetails.tsx`

### Alterações Específicas

**Seção Mobile (linhas 131-262):**

1. **Substituir layout lado-a-lado por layout empilhado**
   - Remover o `flex gap-3` que coloca imagem ao lado do texto
   - Usar `flex-col` para empilhar verticalmente

2. **Imagem Grande no Topo**
   - Remover `w-28 h-28 flex-shrink-0`
   - Adicionar `w-full aspect-[4/3]` para ocupar largura total
   - Manter os efeitos de blur/esgotado existentes

3. **Informações Abaixo da Imagem**
   - Mover vendidos, título, preço para seção separada abaixo da imagem
   - Manter espaçamento adequado com `space-y-3` ou `space-y-4`

4. **Estrutura Final:**
   ```text
   <div className="lg:hidden space-y-4">
     {/* Imagem Grande */}
     <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-secondary relative">
       <img ... className="h-full w-full object-cover" />
       {/* Badge ESGOTADO se aplicável */}
     </div>
     
     {/* Informações do Produto */}
     <div className="space-y-2">
       <div className="text-xs text-muted-foreground">+{sold} Vendidos</div>
       <h1 className="text-base font-bold leading-tight">{name}</h1>
       {/* Preço original e desconto */}
       <div className="text-2xl font-bold">{price}</div>
     </div>
     
     {/* Badges, Seletor, Botões - mantém como está */}
   </div>
   ```

---

## Resultado Esperado

- No mobile, a imagem do produto ocupará toda a largura da tela
- Aspecto da imagem será 4:3 (proporção da imagem do produto)
- Todas as informações ficarão abaixo da imagem
- O layout será similar à imagem de referência enviada
- Desktop permanece inalterado
