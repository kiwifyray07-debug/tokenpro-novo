import { Flame, Search, BadgeCheck, Zap } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { useProductsByStoreSlug } from '@/hooks/useProducts';
import { useCategoriesByStoreSlug } from '@/hooks/useCategories';
import { useStoreBySlug } from '@/hooks/useStore';
import { Skeleton } from '@/components/ui/skeleton';
import { useSearchParams, useParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import CategoryFilter from '@/components/CategoryFilter';

const StorePage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: store, isLoading: storeLoading, error: storeError } = useStoreBySlug(slug || '');
  const { data: products, isLoading: productsLoading } = useProductsByStoreSlug(slug || '');
  const { data: categories = [] } = useCategoriesByStoreSlug(slug || '');
  const [searchParams] = useSearchParams();
  const searchTerm = searchParams.get('q') || '';
  const [selectedCategory, setSelectedCategory] = useState('todos');

  const isLoading = storeLoading || productsLoading;

  const productCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products || []) {
      const key = (p.category || '').toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (!products) return [];

    let result = products;

    if (selectedCategory !== 'todos') {
      result = result.filter(
        (product) => product.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    if (searchTerm.trim()) {
      const normalizedSearch = searchTerm.toLowerCase().trim();
      result = result.filter(
        (product) =>
          product.name.toLowerCase().includes(normalizedSearch) ||
          product.description?.toLowerCase().includes(normalizedSearch)
      );
    }

    return result;
  }, [products, searchTerm, selectedCategory]);

  if (storeError) {
    return (
      <main className="container py-16">
        <div className="vault-card py-14 text-center max-w-lg mx-auto">
          <h1 className="font-display text-2xl font-bold mb-2">Loja não encontrada</h1>
          <p className="text-muted-foreground text-sm">
            A loja que você procura não existe ou foi removida.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="container py-8 px-4 space-y-8">
      {/* Store Header Banner */}
      {store && (
        <div className="relative overflow-hidden vault-card p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0 vault-grid-bg opacity-60" />
          <div className="pointer-events-none absolute -top-16 right-0 h-48 w-64 rounded-full bg-primary/15 blur-[80px]" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {store.logo_url && (
                <img
                  src={store.logo_url}
                  alt={store.name}
                  className="h-16 w-16 rounded-2xl object-cover border border-white/10"
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    {store.name}
                  </h1>
                  <BadgeCheck className="h-5 w-5 text-primary" />
                </div>
                {store.description && (
                  <p className="text-sm text-muted-foreground mt-1">{store.description}</p>
                )}
              </div>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/12 border border-primary/25 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 w-fit">
              <Zap className="h-3.5 w-3.5 fill-emerald-300" />
              <span>Entrega Automática via PIX</span>
            </div>
          </div>
        </div>
      )}

      {/* Category Filter */}
      <CategoryFilter
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        categories={categories}
        productCounts={productCounts}
        totalCount={products?.length}
      />

      {/* Section Title */}
      <div className="flex items-center gap-2.5">
        {searchTerm ? (
          <>
            <Search className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">
              Resultados para "{searchTerm}"
            </h2>
            <span className="text-sm text-muted-foreground">
              ({filteredProducts.length}{' '}
              {filteredProducts.length === 1 ? 'produto' : 'produtos'})
            </span>
          </>
        ) : (
          <>
            <div className="h-8 w-8 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
              <Flame className="h-4 w-4 text-amber-400" />
            </div>
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">
              Produtos
            </h2>
          </>
        )}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="product-grid">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="vault-card p-3 space-y-3">
              <Skeleton className="aspect-video rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-9 w-full rounded-xl" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredProducts.length === 0 && (
        <div className="vault-card py-14 text-center">
          <p className="text-muted-foreground">
            {searchTerm
              ? `Nenhum produto encontrado para "${searchTerm}"`
              : 'Nenhum produto disponível no momento'}
          </p>
        </div>
      )}

      {/* Products Grid */}
      {!isLoading && filteredProducts.length > 0 && (
        <div className="product-grid">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={{
                id: product.id,
                name: product.name,
                description: product.description || '',
                price: Number(product.price),
                originalPrice: product.original_price ? Number(product.original_price) : undefined,
                discountPercent: product.discount_percent || undefined,
                image: product.image_url || '/placeholder.svg',
                category: product.category,
                badge: product.badge || undefined,
                stock: product.stock,
                sold: product.sold,
                instantDelivery: product.instant_delivery || false,
                isSoldOut: product.is_sold_out || false,
              }}
            />
          ))}
        </div>
      )}
    </main>
  );
};

export default StorePage;
