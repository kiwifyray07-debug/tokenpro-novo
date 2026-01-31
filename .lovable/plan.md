
## Plano: Remover RouterSyncGuard e Corrigir Performance

### Problema Identificado
O site ficou muito lento (varias segundos para carregar ao clicar em qualquer coisa) por causa das mudancas feitas no `RouterSyncGuard`. O guard esta causando:

1. **Re-montagem do Router inteiro**: Cada vez que detecta um "desync", o guard incrementa o `routerKey`, fazendo o `<BrowserRouter>` inteiro ser destruido e recriado
2. **Todos os providers sao recriados**: AuthProvider, CartProvider, QueryClient - tudo eh resetado
3. **Todas as queries sao refeitas**: Cada re-montagem faz buscar produtos, usuarios, store, etc. novamente
4. **Monkey-patching repetido**: O guard altera `pushState`/`replaceState` toda vez que monta, podendo criar conflitos

### Solucao
Vamos **remover o RouterSyncGuard completamente** e usar uma abordagem muito mais simples:

1. O problema original (URL muda mas tela nao) ja foi corrigido no `Cart.tsx` (usando `navigate()` em vez de `replaceState`)
2. A navegacao ja esta funcionando (voce confirmou que o botao de voltar agora funciona)
3. O guard era um "seguro extra" que acabou causando mais problemas do que resolvia

### O que sera feito

**Arquivo 1: `src/App.tsx`**
- Remover a importacao do `RouterSyncGuard`
- Remover o estado `routerKey` e a funcao `requestRouterResync`
- Remover a `key={routerKey}` do `<BrowserRouter>`
- Voltar ao `<BrowserRouter>` simples (como era antes)

**Arquivo 2: `src/components/RouterSyncGuard.tsx`**
- Deletar este arquivo completamente (nao sera mais necessario)

### Resultado esperado
- Navegacao instantanea como era antes
- Cliques em "Gerenciar Produtos", "Pagamentos", etc. carregam imediatamente
- O botao de voltar continua funcionando (a correcao do Cart.tsx ja resolveu isso)

### Risco
- Baixo: estamos removendo codigo problematico e voltando a arquitetura simples
- Se o bug de "URL muda mas tela nao" voltar em algum caso especifico, podemos investigar esse caso isolado depois

---

## Detalhes Tecnicos

### Mudanca em `src/App.tsx`
Antes:
```tsx
import RouterSyncGuard from "@/components/RouterSyncGuard";
const [routerKey, setRouterKey] = useState(0);
const requestRouterResync = useCallback(() => {
  setRouterKey((k) => k + 1);
}, []);
// ...
<BrowserRouter key={routerKey}>
  <RouterSyncGuard onResync={requestRouterResync} />
```

Depois:
```tsx
// Sem RouterSyncGuard, sem routerKey
<BrowserRouter>
  {/* navegacao normal */}
```

### Arquivo a deletar
- `src/components/RouterSyncGuard.tsx` (remover completamente)

### Por que isso resolve
O `RouterSyncGuard` era uma solucao agressiva para um problema que ja foi corrigido na fonte (Cart.tsx). Sem ele:
- O Router nao sera remontado a cada navegacao
- Os providers manterao seu estado
- As queries usarao o cache normalmente
- A navegacao sera instantanea
