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
