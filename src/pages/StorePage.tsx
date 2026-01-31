import { Flame, Search } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { useProductsByStoreSlug } from '@/hooks/useProducts';
import { useStoreBySlug } from '@/hooks/useStore';
import { Skeleton } from '@/components/ui/skeleton';
import { useSearchParams, useParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import CategoryFilter from '@/components/CategoryFilter';

const StorePage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: store, isLoading: storeLoading, error: storeError } = useStoreBySlug(slug || '');
  const { data: products, isLoading: productsLoading } = useProductsByStoreSlug(slug || '');
  const [searchParams] = useSearchParams();
  const searchTerm = searchParams.get('q') || '';
  const [selectedCategory, setSelectedCategory] = useState('todos');

  const isLoading = storeLoading || productsLoading;

  // Filter products based on search term and category
  const filteredProducts = useMemo(() => {
    if (!products) return [];
    
    let result = products;
    
    // Filter by category
    if (selectedCategory !== 'todos') {
      result = result.filter(product => 
        product.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }
    
    // Filter by search term
    if (searchTerm.trim()) {
      const normalizedSearch = searchTerm.toLowerCase().trim();
      result = result.filter(product => 
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.description?.toLowerCase().includes(normalizedSearch)
      );
    }
    
    return result;
  }, [products, searchTerm, selectedCategory]);

  if (storeError) {
    return (
      <main className="container py-16">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Loja não encontrada</h1>
          <p className="text-muted-foreground">A loja que você procura não existe ou foi removida.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="container py-8">
      {/* Store Header */}
      {store && (
        <div className="mb-8">
          <div className="flex items-center gap-4">
            {store.logo_url && (
              <img 
                src={store.logo_url} 
                alt={store.name} 
                className="h-16 w-16 rounded-lg object-cover"
              />
            )}
            <div>
              <h1 className="text-2xl font-bold">{store.name}</h1>
              {store.description && (
                <p className="text-muted-foreground">{store.description}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Category Filter */}
      <div className="mb-6">
        <CategoryFilter 
          selectedCategory={selectedCategory} 
          onCategoryChange={setSelectedCategory} 
        />
      </div>

      {/* Section Title */}
      <div className="flex items-center gap-2 mb-6">
        {searchTerm ? (
          <>
            <Search className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold uppercase tracking-wide">
              Resultados para "{searchTerm}"
            </h2>
            <span className="text-sm text-muted-foreground">
              ({filteredProducts.length} {filteredProducts.length === 1 ? 'produto' : 'produtos'})
            </span>
          </>
        ) : (
          <>
            <Flame className="h-5 w-5 text-warning" />
            <h2 className="text-lg font-bold uppercase tracking-wide">
              PRODUTOS
            </h2>
          </>
        )}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="product-grid">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="space-y-4">
              <Skeleton className="aspect-[4/3] rounded-lg" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredProducts.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            {searchTerm 
              ? `Nenhum produto encontrado para "${searchTerm}"`
              : 'Nenhum produto disponível no momento'
            }
          </p>
        </div>
      )}

      {/* Products Grid */}
      {!isLoading && filteredProducts.length > 0 && (
        <div className="product-grid">
          {filteredProducts.map((product, index) => (
            <div
              key={product.id}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <ProductCard
                product={{
                  id: product.id,
                  name: product.name,
                  description: product.description || '',
                  fullDescription: product.full_description || undefined,
                  price: Number(product.price),
                  originalPrice: product.original_price ? Number(product.original_price) : undefined,
                  discountPercent: product.discount_percent || undefined,
                  image: product.image_url || '/placeholder.svg',
                  category: product.category,
                  badge: product.badge || undefined,
                  badgeColor: (product.badge_color as 'primary' | 'accent' | 'warning' | 'destructive') || 'primary',
                  stock: product.stock,
                  sold: product.sold,
                  instantDelivery: product.instant_delivery || false,
                  features: product.features || undefined,
                  isSoldOut: product.is_sold_out || false,
                }}
              />
            </div>
          ))}
        </div>
      )}
    </main>
  );
};

export default StorePage;
