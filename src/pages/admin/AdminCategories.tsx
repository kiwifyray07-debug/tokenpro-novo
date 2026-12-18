import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  FolderKanban,
  Package,
  ChevronUp,
  ChevronDown,
  Check,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/hooks/useAuth';
import { useAdminProducts, ProductDB } from '@/hooks/useProducts';
import {
  useAdminCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  useReorderCategories,
  useAssignProductsToCategory,
  slugifyCategory,
  CategoryDB,
} from '@/hooks/useCategories';

const ICON_PRESETS = [
  '📺', '🎬', '🎵', '🤖', '✨', '🎮', '🕹️', '🔑',
  '👤', '📦', '💻', '🎨', '📚', '🎁', '⚡', '🔥',
  '👑', '💎', '🛡️', '📱', '🎧', '🚀', '💬', '⚙️',
];

const AdminCategories = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: authLoading, user } = useAuth();
  const { data: categories = [], isLoading: categoriesLoading } = useAdminCategories();
  const { data: products = [], isLoading: productsLoading } = useAdminProducts();

  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const reorderCategories = useReorderCategories();
  const assignProducts = useAssignProductsToCategory();

  // Create / Edit dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDB | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('✨');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Delete confirmation state
  const [deletingCategory, setDeletingCategory] = useState<CategoryDB | null>(null);

  // Product assignment modal state
  const [managingCategory, setManagingCategory] = useState<CategoryDB | null>(null);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());
  const [productSearch, setProductSearch] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login', { replace: true });
    } else if (!isAdmin) {
      navigate('/', { replace: true });
    }
  }, [isAdmin, authLoading, user, navigate]);

  const productsByCategory = useMemo(() => {
    const map = new Map<string, ProductDB[]>();
    for (const product of products) {
      const key = (product.category || '').toLowerCase();
      const list = map.get(key) || [];
      list.push(product);
      map.set(key, list);
    }
    return map;
  }, [products]);

  const categoryNameBySlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      map.set(cat.slug.toLowerCase(), `${cat.icon} ${cat.name}`);
    }
    return map;
  }, [categories]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setName('');
    setIcon('✨');
    setDescription('');
    setIsActive(true);
    setFormOpen(true);
  };

  const openEditModal = (cat: CategoryDB) => {
    setEditingCategory(cat);
    setName(cat.name);
    setIcon(cat.icon || '📦');
    setDescription(cat.description || '');
    setIsActive(cat.is_active);
    setFormOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingCategory) {
      await updateCategory.mutateAsync({
        id: editingCategory.id,
        previousSlug: editingCategory.slug,
        name: name.trim(),
        icon: icon.trim() || '📦',
        description: description.trim(),
        is_active: isActive,
      });
    } else {
      await createCategory.mutateAsync({
        name: name.trim(),
        icon: icon.trim() || '📦',
        description: description.trim(),
        is_active: isActive,
        display_order: categories.length,
      });
    }

    setFormOpen(false);
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length) return;
    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    await reorderCategories.mutateAsync(reordered.map((c) => c.id));
  };

  const openManageProducts = (cat: CategoryDB) => {
    setManagingCategory(cat);
    setProductSearch('');
    const currentIds = products
      .filter((p) => (p.category || '').toLowerCase() === cat.slug.toLowerCase())
      .map((p) => p.id);
    setSelectedProductIds(new Set(currentIds));
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const handleSaveProductAssignments = async () => {
    if (!managingCategory) return;

    const slug = managingCategory.slug;
    const initiallyInCategory = new Set(
      products
        .filter((p) => (p.category || '').toLowerCase() === slug.toLowerCase())
        .map((p) => p.id)
    );

    const addProductIds: string[] = [];
    const removeProductIds: string[] = [];

    for (const id of selectedProductIds) {
      if (!initiallyInCategory.has(id)) {
        addProductIds.push(id);
      }
    }
    for (const id of initiallyInCategory) {
      if (!selectedProductIds.has(id)) {
        removeProductIds.push(id);
      }
    }

    if (addProductIds.length > 0 || removeProductIds.length > 0) {
      await assignProducts.mutateAsync({
        categorySlug: slug,
        addProductIds,
        removeProductIds,
      });
    }

    setManagingCategory(null);
  };

  const filteredProductsForModal = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, productSearch]);

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(price);

  if (authLoading || categoriesLoading || productsLoading) {
    return (
      <div className="container py-16 text-center">
        <div className="animate-pulse text-muted-foreground">Carregando categorias...</div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <main className="container py-6 md:py-8 px-3 md:px-4 max-w-5xl animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-xl border-white/10 bg-white/[0.03] hover:bg-white/[0.08]"
            onClick={() => navigate('/admin')}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
              Categorias da Loja
            </h1>
            <p className="text-sm text-muted-foreground">
              Crie categorias personalizadas, ordene como aparecem na vitrine e vincule produtos
            </p>
          </div>
        </div>

        <Button
          type="button"
          className="btn-glow rounded-xl font-semibold"
          onClick={openCreateModal}
        >
          <Plus className="h-4 w-4 mr-2" />
          Nova Categoria
        </Button>
      </div>

      {/* Category List */}
      {categories.length === 0 ? (
        <Card className="vault-card">
          <CardContent className="py-16 text-center space-y-4">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <FolderKanban className="h-7 w-7 text-primary" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold">Nenhuma categoria criada</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Crie sua primeira categoria para organizar os produtos na loja.
              </p>
            </div>
            <Button onClick={openCreateModal} className="btn-glow rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Criar Categoria
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {categories.map((cat, idx) => {
            const catProducts = productsByCategory.get(cat.slug.toLowerCase()) || [];
            return (
              <Card
                key={cat.id}
                className="vault-card transition-all hover:border-primary/30"
              >
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Reorder arrows */}
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground"
                        disabled={idx === 0 || reorderCategories.isPending}
                        onClick={() => handleMove(idx, -1)}
                      >
                        <ChevronUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground"
                        disabled={idx === categories.length - 1 || reorderCategories.isPending}
                        onClick={() => handleMove(idx, 1)}
                      >
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Icon */}
                    <div className="h-12 w-12 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-2xl shrink-0">
                      {cat.icon}
                    </div>

                    {/* Details */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-semibold text-base truncate">
                          {cat.name}
                        </h3>
                        {!cat.is_active && (
                          <Badge variant="secondary" className="text-[11px]">
                            Oculta
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className="text-[11px] border-primary/25 bg-primary/10 text-primary"
                        >
                          {catProducts.length}{' '}
                          {catProducts.length === 1 ? 'produto' : 'produtos'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {cat.description || `slug: ${cat.slug}`}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-lg border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary flex-1 sm:flex-none"
                      onClick={() => openManageProducts(cat)}
                    >
                      <Package className="h-4 w-4 mr-1.5" />
                      Adicionar Produtos
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 rounded-lg border-white/10"
                      onClick={() => openEditModal(cat)}
                      title="Editar categoria"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 rounded-lg border-white/10 text-destructive hover:text-destructive hover:border-destructive/40"
                      onClick={() => setDeletingCategory(cat)}
                      title="Excluir categoria"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg bg-card border-white/10">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {editingCategory ? 'Editar Categoria' : 'Nova Categoria'}
            </DialogTitle>
            <DialogDescription>
              Defina o nome, ícone e visibilidade desta categoria na sua loja.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCategory} className="space-y-5 mt-2">
            <div className="space-y-2">
              <Label htmlFor="cat-name">Nome da Categoria *</Label>
              <Input
                id="cat-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Streamings, IA's, Jogos Steam..."
                className="bg-secondary/70 border-white/10"
                required
              />
              {name.trim() && (
                <p className="text-xs text-muted-foreground">
                  Identificador (slug): <code className="text-primary">{slugifyCategory(name)}</code>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Ícone (Emoji)</Label>
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-secondary border border-white/10 flex items-center justify-center text-2xl shrink-0">
                  {icon || '📦'}
                </div>
                <Input
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  placeholder="Cole qualquer emoji"
                  className="bg-secondary/70 border-white/10"
                  maxLength={8}
                />
              </div>
              <div className="grid grid-cols-8 gap-1.5 pt-1">
                {ICON_PRESETS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setIcon(emoji)}
                    className={`h-9 rounded-lg text-lg flex items-center justify-center transition-all border ${
                      icon === emoji
                        ? 'bg-primary/20 border-primary scale-105'
                        : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.08]'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cat-desc">Descrição curta (opcional)</Label>
              <Input
                id="cat-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Netflix, Crunchyroll, HBO Max e Disney+"
                className="bg-secondary/70 border-white/10"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <div>
                <p className="text-sm font-medium">Mostrar na loja</p>
                <p className="text-xs text-muted-foreground">
                  Categorias ocultas não aparecem nos filtros da vitrine
                </p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="btn-glow"
                disabled={createCategory.isPending || updateCategory.isPending}
              >
                {editingCategory ? 'Salvar Alterações' : 'Criar Categoria'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Products to Category Modal */}
      <Dialog
        open={!!managingCategory}
        onOpenChange={(open) => !open && setManagingCategory(null)}
      >
        <DialogContent className="sm:max-w-xl bg-card border-white/10">
          <DialogHeader>
            <DialogTitle className="font-display text-xl flex items-center gap-2">
              <span>{managingCategory?.icon}</span>
              <span>Produtos em {managingCategory?.name}</span>
            </DialogTitle>
            <DialogDescription>
              Marque os produtos que deseja incluir nesta categoria. Produtos desmarcados voltam para Outros.
            </DialogDescription>
          </DialogHeader>

          <div className="relative my-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Buscar produto..."
              className="pl-9 bg-secondary/70 border-white/10"
            />
          </div>

          {products.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                Você ainda não tem produtos cadastrados.
              </p>
              <Button
                size="sm"
                className="btn-glow"
                onClick={() => navigate('/admin/products/new')}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Criar Produto
              </Button>
            </div>
          ) : (
            <ScrollArea className="max-h-[360px] pr-2">
              <div className="space-y-2">
                {filteredProductsForModal.map((product) => {
                  const isSelected = selectedProductIds.has(product.id);
                  const currentCatLabel =
                    categoryNameBySlug.get((product.category || '').toLowerCase()) ||
                    product.category;
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => toggleProductSelection(product.id)}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'bg-primary/10 border-primary/50'
                          : 'bg-white/[0.02] border-white/[0.07] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div
                        className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-white/25 bg-transparent'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>

                      <div className="h-10 w-16 rounded-lg overflow-hidden bg-secondary shrink-0 border border-white/10">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-[10px] text-muted-foreground">
                            Sem foto
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">{product.name}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="text-primary font-semibold">
                            {formatPrice(Number(product.price))}
                          </span>
                          <span>•</span>
                          <span className="truncate">Atual: {currentCatLabel}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </ScrollArea>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <div className="text-xs text-muted-foreground mr-auto self-center">
              {selectedProductIds.size}{' '}
              {selectedProductIds.size === 1 ? 'selecionado' : 'selecionados'}
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setManagingCategory(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="btn-glow"
              disabled={assignProducts.isPending}
              onClick={handleSaveProductAssignments}
            >
              Salvar Produtos
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Category Confirmation */}
      <AlertDialog
        open={!!deletingCategory}
        onOpenChange={(open) => !open && setDeletingCategory(null)}
      >
        <AlertDialogContent className="bg-card border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover categoria "{deletingCategory?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Os produtos vinculados a esta categoria não serão apagados — eles serão movidos automaticamente para "Outros".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!deletingCategory) return;
                await deleteCategory.mutateAsync({
                  id: deletingCategory.id,
                  slug: deletingCategory.slug,
                });
                setDeletingCategory(null);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
};

export default AdminCategories;
