import { useParams, useNavigate } from 'react-router-dom';
import { ShoppingCart, Zap, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useProduct, useProducts } from '@/hooks/useProducts';
import { useCart } from '@/contexts/CartContext';
import { useState } from 'react';
import { toast } from 'sonner';
import ProductCard from '@/components/ProductCard';
import PixLogo from '@/components/PixLogo';
import ProductReviews from '@/components/ProductReviews';
import OfferSelect from '@/components/OfferSelect';

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [selectedOfferIndex, setSelectedOfferIndex] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);

  const { data: product, isLoading, error } = useProduct(id || '');
  const { data: allProducts } = useProducts();
  
  const similarProducts = allProducts?.filter(p => p.id !== id).slice(0, 5) || [];

  if (isLoading) {
    return (
      <main className="container py-8 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <Skeleton className="lg:col-span-5 aspect-[4/3] rounded-lg" />
          <div className="lg:col-span-4 space-y-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-10 w-32" />
          </div>
          <Skeleton className="lg:col-span-3 h-80 rounded-lg" />
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <div className="container py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">Produto não encontrado</h1>
        <Button onClick={() => navigate('/')}>Voltar para a loja</Button>
      </div>
    );
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  // Check if product is sold out
  const isSoldOut = product.is_sold_out === true;

  // Check if product has multiple offers
  const hasMultipleOffers = product.has_multiple_offers && product.offers && product.offers.length > 0;
  const offers = product.offers || [];
  const selectedOffer = selectedOfferIndex !== null ? offers[selectedOfferIndex] : null;
  
  // Get current price and stock based on selection (defensive against malformed offer JSON)
  const currentPrice = selectedOffer ? Number((selectedOffer as any)?.price ?? 0) : Number(product.price);
  const currentStock = selectedOffer ? Number((selectedOffer as any)?.stock ?? 0) : Number(product.stock);
  const priceFormatted = formatPrice(currentPrice);

  const handleAddToCart = () => {
    if (isSoldOut) return;
    if (hasMultipleOffers && selectedOfferIndex === null) {
      toast.error('Selecione uma opção');
      return;
    }
    
    const cartQuantity = hasMultipleOffers ? 1 : quantity;
    
    addToCart({
      id: product.id,
      name: selectedOffer ? `${product.name} - ${selectedOffer.name}` : product.name,
      description: product.description || '',
      price: currentPrice,
      originalPrice: product.original_price ? Number(product.original_price) : undefined,
      discountPercent: product.discount_percent || undefined,
      image: product.image_url || '/placeholder.svg',
      category: product.category,
      badge: product.badge || undefined,
      stock: currentStock,
      sold: product.sold,
      instantDelivery: product.instant_delivery || false,
    }, cartQuantity);
    toast.success('Produto adicionado ao carrinho!');
  };

  const handleBuyNow = () => {
    if (isSoldOut) return;
    if (hasMultipleOffers && selectedOfferIndex === null) {
      toast.error('Selecione uma opção');
      return;
    }
    
    const cartQuantity = hasMultipleOffers ? 1 : quantity;
    
    addToCart({
      id: product.id,
      name: selectedOffer ? `${product.name} - ${selectedOffer.name}` : product.name,
      description: product.description || '',
      price: currentPrice,
      originalPrice: product.original_price ? Number(product.original_price) : undefined,
      discountPercent: product.discount_percent || undefined,
      image: product.image_url || '/placeholder.svg',
      category: product.category,
      badge: product.badge || undefined,
      stock: currentStock,
      sold: product.sold,
      instantDelivery: product.instant_delivery || false,
    }, cartQuantity);
    navigate('/cart');
  };

  return (
    <main className="min-h-screen bg-background/50 py-4 md:py-6 animate-fade-in">
      <div className="container max-w-6xl px-3 md:px-4">
        {/* Product Info Card - Compact on mobile */}
        <div className="bg-card border border-border rounded-xl p-4 md:p-6 mb-4 md:mb-6">
          {/* Mobile Layout */}
          <div className="lg:hidden space-y-4">
            {/* Image + Quick Info Row */}
            <div className="flex gap-3">
              {/* Small Image */}
              <div className="w-28 h-28 flex-shrink-0 rounded-lg overflow-hidden bg-secondary relative">
                <img
                  src={product.image_url || '/placeholder.svg'}
                  alt={product.name}
                  className={`h-full w-full object-cover ${isSoldOut ? 'blur-[4px] grayscale-[30%] opacity-60' : ''}`}
                />
                {isSoldOut && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Badge variant="destructive" className="text-[10px] font-bold px-2 py-0.5">
                      ESGOTADO
                    </Badge>
                  </div>
                )}
              </div>
              
              {/* Info beside image */}
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-muted-foreground mb-1">+{product.sold} Vendidos</div>
                  <h1 className="text-sm font-bold leading-tight line-clamp-2 mb-2">
                    {product.name}
                  </h1>
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  {product.original_price && (
                    <span className="text-muted-foreground line-through text-xs">
                      R$ {Number(product.original_price).toFixed(2).replace('.', ',')}
                    </span>
                  )}
                  {product.discount_percent && (
                    <span className="text-primary font-semibold text-xs">-{product.discount_percent}%</span>
                  )}
                </div>
                <div className="text-xl font-bold whitespace-nowrap">
                  {priceFormatted}
                </div>
              </div>
            </div>

            {/* Sold Out Alert */}
            {isSoldOut && (
              <div className="flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/30 rounded-lg px-3 py-2">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-sm font-medium">Produto Indisponível</span>
              </div>
            )}

            {/* Badges Row - Hide when sold out */}
            {!isSoldOut && (
              <div className="flex items-center gap-2">
                {product.instant_delivery && (
                  <div className="inline-flex items-center gap-1 bg-accent/10 text-accent px-2 py-1 rounded-full text-xs font-medium border border-accent/30">
                    <Zap className="h-3 w-3" />
                    Entrega Automática
                  </div>
                )}
                <div className="text-xs text-muted-foreground">{currentStock} em estoque</div>
              </div>
            )}

            {/* Offer Selector or Quantity - Hide when sold out */}
            {!isSoldOut && (
              <>
                {hasMultipleOffers ? (
                  <OfferSelect
                    offers={offers}
                    value={selectedOfferIndex}
                    onChange={setSelectedOfferIndex}
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Quantidade:</span>
                    <div className="flex items-center border border-border rounded-md">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        disabled={quantity <= 1}
                      >
                        -
                      </Button>
                      <span className="w-8 text-center text-sm font-medium">{quantity}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                        disabled={quantity >= currentStock}
                      >
                        +
                      </Button>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <Button 
                    className="flex-1 h-10 text-sm font-semibold" 
                    onClick={handleBuyNow}
                    disabled={hasMultipleOffers && selectedOfferIndex === null}
                  >
                    Comprar
                  </Button>
                  <Button 
                    variant="outline" 
                    size="icon"
                    className="h-10 w-10" 
                    onClick={handleAddToCart}
                    disabled={hasMultipleOffers && selectedOfferIndex === null}
                  >
                    <ShoppingCart className="h-4 w-4" />
                  </Button>
                </div>

                {/* Payment Method */}
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Pagamento via</span>
                  <div className="h-6 px-2 rounded bg-[#32BCAD]/10 flex items-center justify-center border border-[#32BCAD]/30">
                    <PixLogo size={16} />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Desktop Layout */}
          <div className="hidden lg:grid grid-cols-12 gap-6">
            {/* Image - Left */}
            <div className="col-span-5">
              <div className="product-image rounded-lg overflow-hidden bg-secondary relative">
                <img
                  src={product.image_url || '/placeholder.svg'}
                  alt={product.name}
                  className={`h-full w-full object-cover ${isSoldOut ? 'blur-[4px] grayscale-[30%] opacity-60' : ''}`}
                />
                {isSoldOut && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Badge variant="destructive" className="text-lg font-bold px-6 py-2 shadow-lg">
                      ESGOTADO
                    </Badge>
                  </div>
                )}
              </div>
            </div>

            {/* Product Details - Top aligned */}
            <div className="col-span-4 flex flex-col justify-start space-y-3">
              <div className="text-sm text-muted-foreground">
                +{product.sold} Vendidos
              </div>
              <h1 className="text-xl font-bold leading-tight">
                {product.name}
              </h1>
              
              <div className="flex items-baseline gap-2 flex-wrap">
                {product.original_price && (
                  <span className="text-muted-foreground line-through text-sm">
                    R$ {Number(product.original_price).toFixed(2).replace('.', ',')}
                  </span>
                )}
                {product.discount_percent && (
                  <span className="text-primary font-semibold text-sm">-{product.discount_percent}%</span>
                )}
                <span className="text-2xl font-bold whitespace-nowrap">
                  {priceFormatted}
                </span>
              </div>

              {product.instant_delivery && !isSoldOut && (
                <div className="inline-flex items-center gap-2 bg-accent/10 text-accent px-3 py-1 rounded-full text-xs font-medium border border-accent/30 w-fit">
                  <Zap className="h-3 w-3" />
                  Entrega Automática
                </div>
              )}
              
              {/* Sold Out Alert - Desktop */}
              {isSoldOut && (
                <div className="flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/30 rounded-lg px-4 py-3">
                  <AlertTriangle className="h-5 w-5" />
                  <span className="font-medium">Produto Indisponível</span>
                </div>
              )}
            </div>

            {/* Purchase Box - Right - More Compact */}
            <div className="col-span-3 bg-secondary/30 rounded-lg p-4 h-fit">
              {isSoldOut ? (
                <div className="space-y-3">
                  <div className="text-center py-4">
                    <AlertTriangle className="h-8 w-8 mx-auto text-destructive mb-2" />
                    <p className="text-sm font-semibold text-destructive">Produto Esgotado</p>
                    <p className="text-xs text-muted-foreground mt-1">Este produto não está disponível no momento</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="text-xs text-muted-foreground">Estoque disponível</div>
                    <div className="text-2xl font-bold whitespace-nowrap">
                      {priceFormatted}
                    </div>
                    <div className="text-xs text-muted-foreground">{currentStock} Disponível</div>
                  </div>

                  {/* Offer Selector - Show when multiple offers */}
                  {hasMultipleOffers ? (
                    <OfferSelect
                      offers={offers}
                      value={selectedOfferIndex}
                      onChange={setSelectedOfferIndex}
                    />
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Quantidade:</span>
                      <div className="flex items-center border border-border rounded-md">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          disabled={quantity <= 1}
                        >
                          -
                        </Button>
                        <span className="w-8 text-center text-sm font-medium">{quantity}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                          disabled={quantity >= currentStock}
                        >
                          +
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons - Compact */}
                  <div className="space-y-2">
                    <Button 
                      variant="outline" 
                      className="w-full h-9 text-sm font-semibold hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all" 
                      onClick={handleBuyNow}
                      disabled={hasMultipleOffers && selectedOfferIndex === null}
                    >
                      Comprar agora
                    </Button>
                    <Button 
                      variant="secondary" 
                      className="w-full h-9 text-sm" 
                      onClick={handleAddToCart}
                      disabled={hasMultipleOffers && selectedOfferIndex === null}
                    >
                      Adicionar ao carrinho
                    </Button>
                  </div>

                  {/* Payment Methods - Compact */}
                  <div className="pt-2 border-t border-border">
                    <div className="text-xs font-semibold mb-1">Meios de pagamentos</div>
                    <div className="text-xs text-muted-foreground mb-1">À vista</div>
                    <div className="flex items-center gap-2">
                      <div className="h-7 px-2 rounded bg-[#32BCAD]/10 flex items-center justify-center border border-[#32BCAD]/30">
                        <PixLogo size={20} />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Description Section - Closer to product info */}
        <div className="bg-card border border-border rounded-xl p-6">
          <h2 className="text-base font-semibold mb-4 uppercase tracking-wide">Descrição do Anúncio</h2>
          
          <div className="text-foreground text-sm leading-relaxed" style={{ whiteSpace: 'pre-wrap' }}>
            {product.full_description || product.description}
          </div>
          
          {/* YouTube Video */}
          {product.video_url && (() => {
            const getYouTubeId = (url: string) => {
              const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
              const match = url.match(regExp);
              return (match && match[2].length === 11) ? match[2] : null;
            };
            const videoId = getYouTubeId(product.video_url);
            
            if (videoId) {
              return (
                <div className="mt-6">
                  <div className="aspect-video rounded-lg overflow-hidden bg-secondary max-w-2xl">
                    <iframe
                      src={`https://www.youtube.com/embed/${videoId}`}
                      title="Vídeo do produto"
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              );
            }
            return null;
          })()}
        </div>

        {/* Reviews Section */}
        <div className="bg-card border border-border rounded-xl p-6">
          <ProductReviews productId={product.id} productName={product.name} />
        </div>

        {/* Similar Products */}
        {similarProducts.length > 0 && (
          <div className="mt-6 bg-card border border-border rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Produtos Similares</h2>
              <div className="flex gap-2">
                <Button variant="outline" size="icon" className="h-8 w-8 rounded-full">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" className="h-8 w-8 rounded-full">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="product-grid">
              {similarProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={{
                    id: p.id,
                    name: p.name,
                    description: p.description || '',
                    price: Number(p.price),
                    originalPrice: p.original_price ? Number(p.original_price) : undefined,
                    discountPercent: p.discount_percent || undefined,
                    image: p.image_url || '/placeholder.svg',
                    category: p.category,
                    badge: p.badge || undefined,
                    stock: p.stock,
                    sold: p.sold,
                    instantDelivery: p.instant_delivery || false,
                    isSoldOut: p.is_sold_out || false,
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};

export default ProductDetails;
