import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, ArrowLeft, GripVertical, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAdminProducts, useDeleteProduct, useUpdateProductOrder, ProductDB } from '@/hooks/useProducts';
import { useAuth } from '@/hooks/useAuth';
import { useEffect, useState } from 'react';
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
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface SortableProductCardProps {
  product: ProductDB;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  formatPrice: (price: number) => string;
}

const SortableProductCard = ({ product, onEdit, onDelete, formatPrice }: SortableProductCardProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: product.id });
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const descriptionText = (product.full_description || product.description || '').trim();

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={`bg-card border-border ${isDragging ? 'shadow-lg ring-2 ring-primary' : ''}`}
    >
      <CardContent className="p-3 md:p-4">
        <div className="flex items-start gap-3">
          {/* Drag Handle */}
          <div
            {...attributes}
            {...listeners}
            className="flex items-center justify-center h-16 md:h-20 cursor-grab active:cursor-grabbing touch-none"
          >
            <GripVertical className="h-5 w-5 text-muted-foreground hover:text-foreground transition-colors" />
          </div>

          {/* Image - 16:9 thumbnail */}
          <div className="h-14 w-24 md:h-16 md:w-28 rounded-xl overflow-hidden bg-secondary shrink-0 border border-white/10">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-muted-foreground text-xs">
                Sem imagem
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold text-sm md:text-base line-clamp-1">{product.name}</h3>
                  {!product.is_active && (
                    <Badge variant="secondary" className="text-xs shrink-0">Inativo</Badge>
                  )}
                </div>
                {descriptionText && (
                  <div className="mt-0.5">
                    {isDescriptionOpen ? (
                      <div
                        className="text-xs md:text-sm text-muted-foreground leading-relaxed max-h-64 overflow-y-auto rounded-lg bg-white/[0.02] border border-white/[0.06] p-2.5 mt-1"
                        style={{ whiteSpace: 'pre-wrap' }}
                      >
                        {descriptionText}
                      </div>
                    ) : (
                      <p
                        className="text-xs text-muted-foreground/80"
                        style={{
                          display: '-webkit-box',
                          WebkitLineClamp: 1,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {descriptionText}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsDescriptionOpen((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline mt-1"
                    >
                      {isDescriptionOpen ? 'Ocultar descrição' : 'Ver descrição'}
                      <ChevronDown
                        className={`h-3 w-3 transition-transform ${isDescriptionOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2 md:gap-4 mt-1 md:mt-2 text-xs md:text-sm flex-wrap">
                  <span className="font-semibold text-primary">
                    {formatPrice(product.price)}
                  </span>
                  <span className="text-muted-foreground">
                    Est: {product.stock}
                  </span>
                  <span className="text-muted-foreground hidden sm:inline">
                    Vend: {product.sold}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 md:gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => onEdit(product.id)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="destructive"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => onDelete(product.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const AdminProducts = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: authLoading, user } = useAuth();
  const { data: products, isLoading } = useAdminProducts();
  const deleteProduct = useDeleteProduct();
  const updateProductOrder = useUpdateProductOrder();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [localProducts, setLocalProducts] = useState<ProductDB[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Sync local products with fetched products
  useEffect(() => {
    if (products) {
      setLocalProducts(products);
    }
  }, [products]);

  useEffect(() => {
    if (authLoading) return;
    
    if (!user) {
      navigate('/login', { replace: true });
    } else if (!isAdmin) {
      navigate('/', { replace: true });
    }
  }, [isAdmin, authLoading, user, navigate]);

  if (authLoading || isLoading) {
    return (
      <div className="container py-16 text-center">
        <div className="animate-pulse text-muted-foreground">Carregando...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  const formatPrice = (price: number) => {
    return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const handleDelete = async () => {
    if (deleteId) {
      await deleteProduct.mutateAsync(deleteId);
      setDeleteId(null);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = localProducts.findIndex((p) => p.id === active.id);
      const newIndex = localProducts.findIndex((p) => p.id === over.id);

      const newProducts = arrayMove(localProducts, oldIndex, newIndex);
      setLocalProducts(newProducts);

      // Update the order in the database
      const updates = newProducts.map((product, index) => ({
        id: product.id,
        display_order: index + 1,
      }));

      await updateProductOrder.mutateAsync(updates);
    }
  };

  return (
    <main className="container py-6 md:py-8 px-3 md:px-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6 md:mb-8">
        <Button variant="ghost" size="icon" onClick={() => navigate('/admin')} className="self-start">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-xl md:text-2xl font-bold">Produtos</h1>
          <p className="text-muted-foreground text-sm">Arraste para reordenar os produtos</p>
        </div>
        <Button className="btn-glow w-full sm:w-auto" onClick={() => navigate('/admin/products/new')}>
          <Plus className="h-4 w-4 mr-2" />
          Novo Produto
        </Button>
      </div>

      {localProducts.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground mb-4">Nenhum produto cadastrado</p>
            <Button onClick={() => navigate('/admin/products/new')}>
              <Plus className="h-4 w-4 mr-2" />
              Adicionar primeiro produto
            </Button>
          </CardContent>
        </Card>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={localProducts.map((p) => p.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="grid gap-3">
              {localProducts.map((product) => (
                <SortableProductCard
                  key={product.id}
                  product={product}
                  onEdit={(id) => navigate(`/admin/products/${id}`)}
                  onDelete={(id) => setDeleteId(id)}
                  formatPrice={formatPrice}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O produto será removido permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
};

export default AdminProducts;