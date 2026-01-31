
# Plano: Sistema de Filtro por Categorias

## O Que Será Feito

| Funcionalidade | Descrição |
|----------------|-----------|
| Seletor no Admin | Dropdown para escolher categoria ao criar/editar produto |
| Filtro na Loja | Botões de categoria acima dos produtos para filtrar |
| Categorias Predefinidas | Streamings, Jogos, Contas, Assinaturas, Softwares, Cursos, Métodos, Packs, Outros |
| "Todos" como Padrão | Sempre mostrar todos os produtos inicialmente |

---

## Categorias Disponíveis

```text
┌─────────────────────────────────────────────────────────────────┐
│ 📺 Streamings   - Netflix, Disney+, HBO, YouTube, Spotify      │
│ 🎮 Jogos        - Contas de jogos, créditos de jogos           │
│ 👤 Contas       - Contas digitais variadas                      │
│ 📦 Assinaturas  - Assinaturas mensais/anuais                   │
│ 💻 Softwares    - Licenças, chaves de ativação                 │
│ 📚 Cursos       - Cursos online, mentorias                     │
│ 📋 Métodos      - Métodos, tutoriais, guias                    │  ← NOVA
│ 📦 Packs        - Pacotes, combos, bundles                     │  ← NOVA
│ ⚙️ Outros       - Tudo que não se encaixa nas demais           │
└─────────────────────────────────────────────────────────────────┘
```

---

## 1. Visual do Filtro na Loja

```text
┌─────────────────────────────────────────────────────────────────┐
│ 🔍 Pesquisar produto                                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ [Todos] [Streamings] [Jogos] [Contas] [Assinaturas] [Métodos]...│
│                                                                 │
│ 🔥 TOP MAIS PROCURADOS                                          │
│                                                                 │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐            │
│ │ Netflix  │ │ Spotify  │ │ CapCut   │ │ Crunch   │            │
│ │ 30D      │ │ Premium  │ │ Pro      │ │ Roll     │            │
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘            │
└─────────────────────────────────────────────────────────────────┘
```

- Botão "Todos" fica selecionado por padrão (fundo destacado)
- Ao clicar em uma categoria, filtra apenas os produtos daquela categoria
- Busca por texto + categoria funciona em conjunto
- Lista horizontal com scroll em dispositivos móveis

---

## 2. Visual no Formulário do Admin

```text
┌─────────────────────────────────────────────────────────────────┐
│ Informações do Produto                                          │
├─────────────────────────────────────────────────────────────────┤
│ Nome do Produto *                                               │
│ [CONTAS NETFLIX PREMIUM - 30D                                 ] │
│                                                                 │
│ Categoria *                                                     │
│ [ Streamings                                              ▾ ]   │
│   ├── Streamings                                               │
│   ├── Jogos                                                    │
│   ├── Contas                                                   │
│   ├── Assinaturas                                              │
│   ├── Softwares                                                │
│   ├── Cursos                                                   │
│   ├── Métodos                                                  │
│   ├── Packs                                                    │
│   └── Outros                                                   │
│                                                                 │
│ Descrição                                                       │
│ [                                                             ] │
└─────────────────────────────────────────────────────────────────┘
```

---

## Arquivos a Criar/Modificar

| Arquivo | Ação |
|---------|------|
| `src/constants/categories.ts` | CRIAR - Lista de categorias |
| `src/components/CategoryFilter.tsx` | CRIAR - Componente de filtro |
| `src/pages/Index.tsx` | MODIFICAR - Adicionar filtro por categoria |
| `src/pages/StorePage.tsx` | MODIFICAR - Adicionar filtro por categoria |
| `src/pages/admin/ProductForm.tsx` | MODIFICAR - Adicionar seletor de categoria |

---

## Detalhes Técnicos

### 1. Arquivo de Constantes (src/constants/categories.ts)

```typescript
export const PRODUCT_CATEGORIES = [
  { id: 'streamings', name: 'Streamings', icon: '📺' },
  { id: 'jogos', name: 'Jogos', icon: '🎮' },
  { id: 'contas', name: 'Contas', icon: '👤' },
  { id: 'assinaturas', name: 'Assinaturas', icon: '📦' },
  { id: 'softwares', name: 'Softwares', icon: '💻' },
  { id: 'cursos', name: 'Cursos', icon: '📚' },
  { id: 'metodos', name: 'Métodos', icon: '📋' },
  { id: 'packs', name: 'Packs', icon: '🎁' },
  { id: 'outros', name: 'Outros', icon: '⚙️' },
] as const;

export type ProductCategoryId = typeof PRODUCT_CATEGORIES[number]['id'];
```

### 2. Componente CategoryFilter (src/components/CategoryFilter.tsx)

- Renderiza botões horizontais com scroll em mobile
- "Todos" sempre primeiro e selecionado por padrão
- Estilo visual destacado no botão ativo

### 3. Index.tsx e StorePage.tsx

```tsx
// Estado para categoria selecionada
const [selectedCategory, setSelectedCategory] = useState('todos');

// Filtro combinado: busca + categoria
const filteredProducts = useMemo(() => {
  let result = products || [];
  
  // Filtrar por categoria
  if (selectedCategory !== 'todos') {
    result = result.filter(p => 
      p.category.toLowerCase() === selectedCategory.toLowerCase()
    );
  }
  
  // Filtrar por busca
  if (searchTerm.trim()) {
    result = result.filter(p => 
      p.name.toLowerCase().includes(searchTerm) ||
      p.description?.toLowerCase().includes(searchTerm)
    );
  }
  
  return result;
}, [products, selectedCategory, searchTerm]);
```

### 4. ProductForm.tsx

- Substituir campo `category` (texto livre) por um Select
- Usar as categorias predefinidas
- Padrão: "Outros" se nenhuma for selecionada

---

## Comportamento Final

1. **Página Inicial / Loja**
   - Ao abrir, mostra "Todos" os produtos
   - Clica em "Métodos" → mostra só métodos
   - Clica em "Packs" → mostra só packs
   - Digita "netflix" → mostra Netflix (combinando com categoria se tiver)

2. **Formulário Admin**
   - Novo produto: categoria padrão "Outros"
   - Editar produto: mostra categoria atual
   - Obrigatório escolher uma categoria
