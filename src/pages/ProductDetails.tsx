import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ShoppingCart,
  Zap,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Headphones,
  Package,
  Flame,
  Minus,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useProduct, useProducts } from '@/hooks/useProducts';
import { useCategories } from '@/hooks/useCategories';
import { useCart } from '@/contexts/CartContext';
import ProductCard from '@/components/ProductCard';
import ProductReviews from '@/components/ProductReviews';
import PixLogo from '@/components/PixLogo';
import FormattedDescription from '@/components/FormattedDescription';
import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [selectedOfferIndex, setSelectedOfferIndex] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isCarouselHovered, setIsCarouselHovered] = useState(false);

  const { data: product, isLoading, error } = useProduct(id || '');
  const { data: allProducts } = useProducts();
  const { data: categories = [] } = useCategories();

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const list = Array.isArray(product.gallery_images)
      ? product.gallery_images.filter((url) => typeof url === 'string' && url.trim().length > 0)
      : [];
    if (list.length > 0) return list;
    return product.image_url ? [product.image_url] : [];
  }, [product]);

  // Reset carousel index when navigating to another product
  useEffect(() => {
    setActiveImageIndex(0);
    setSelectedOfferIndex(null);
  }, [id]);

  // Autoplay carousel if configured and more than 1 image
  useEffect(() => {
    if (!product?.carousel_autoplay || galleryImages.length <= 1 || isCarouselHovered) {
      return;
    }
    const intervalMs = Math.max(1, Number(product.carousel_interval_seconds) || 5) * 1000;
    const timer = window.setInterval(() => {
      setActiveImageIndex((prev) => (prev + 1) % galleryImages.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [product?.carousel_autoplay, product?.carousel_interval_seconds, galleryImages.length, isCarouselHovered]);

  const similarProducts = allProducts?.filter((p) => p.id !== id).slice(0, 4) || [];

  const hasMultipleOffers = Boolean(
    product?.has_multiple_offers && product.offers && product.offers.length > 0
  );
  const offers = product?.offers || [];

  // Auto-select first available offer (only if it has stock > 0)
  useEffect(() => {
    if (hasMultipleOffers && offers.length > 0 && selectedOfferIndex === null) {
      const firstAvailable = offers.findIndex((o) => Number(o.stock ?? 0) > 0);
      if (firstAvailable >= 0) {
        setSelectedOfferIndex(firstAvailable);
      }
    }
  }, [hasMultipleOffers, offers, selectedOfferIndex]);

  const categoryInfo = useMemo(() => {
    if (!product) return null;
    return (
      categories.find(
        (c) => c.slug.toLowerCase() === (product.category || '').toLowerCase()
      ) || null
    );
  }, [categories, product]);

  if (isLoading) {
    return (
      <main className="container max-w-6xl py-8 px-4 space-y-8">
        <Skeleton className="h-5 w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <Skeleton className="aspect-video rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <div className="lg:col-span-5">
            <Skeleton className="h-[460px] rounded-2xl" />
          </div>
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <div className="container py-20 text-center">
        <div className="vault-card max-w-md mx-auto p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold">Produto não encontrado</h1>
          <p className="text-sm text-muted-foreground">
            Este produto pode ter sido removido ou está indisponível.
          </p>
          <Button onClick={() => navigate('/')} className="btn-glow rounded-xl">
            Voltar para a loja
          </Button>
        </div>
      </div>
    );
  }

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);

  const isSoldOut = product.is_sold_out === true;
  const selectedOffer = selectedOfferIndex !== null ? offers[selectedOfferIndex] : null;
  const hasCustomOfferDescription = Boolean(
    selectedOffer?.use_custom_description && selectedOffer.description?.trim()
  );
  const activeDescription = hasCustomOfferDescription
    ? selectedOffer!.description!
    : product.full_description || product.description || '';
  const activeImageUrl =
    galleryImages[activeImageIndex] || galleryImages[0] || product.image_url || '/placeholder.svg';

  const handlePrevImage = () => {
    if (galleryImages.length <= 1) return;
    setActiveImageIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  const handleNextImage = () => {
    if (galleryImages.length <= 1) return;
    setActiveImageIndex((prev) => (prev + 1) % galleryImages.length);
  };

  const currentPrice = selectedOffer
    ? Number((selectedOffer as any)?.price ?? 0)
    : Number(product.price);
  const currentOriginalPrice = selectedOffer
    ? (selectedOffer as any)?.original_price && Number((selectedOffer as any).original_price) > currentPrice
      ? Number((selectedOffer as any).original_price)
      : null
    : product.original_price && Number(product.original_price) > currentPrice
      ? Number(product.original_price)
      : null;
  const currentDiscountPercent = (() => {
    const rawDiscount = selectedOffer
      ? Number((selectedOffer as any)?.discount_percent ?? 0)
      : Number(product.discount_percent ?? 0);
    if (rawDiscount > 0) return rawDiscount;
    if (currentOriginalPrice && currentOriginalPrice > currentPrice && currentPrice > 0) {
      return Math.round(((currentOriginalPrice - currentPrice) / currentOriginalPrice) * 100);
    }
    return 0;
  })();
  const currentStock = selectedOffer
    ? Number((selectedOffer as any)?.stock ?? 0)
    : Number(product.stock);
  const priceFormatted = formatPrice(currentPrice);

  const buildCartPayload = () => ({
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
    offerName: selectedOffer?.name || undefined,
  });

  const handleAddToCart = () => {
    if (isSoldOut || currentStock <= 0) {
      toast.error('Esta opção está sem estoque no momento');
      return;
    }
    if (hasMultipleOffers && selectedOfferIndex === null) {
      toast.error('Selecione uma opção disponível');
      return;
    }
    const cartQuantity = hasMultipleOffers ? 1 : quantity;
    addToCart(buildCartPayload(), cartQuantity);
    toast.success('Produto adicionado ao carrinho!');
  };

  const handleBuyNow = () => {
    if (isSoldOut || currentStock <= 0) {
      toast.error('Esta opção está sem estoque no momento');
      return;
    }
    if (hasMultipleOffers && selectedOfferIndex === null) {
      toast.error('Selecione uma opção disponível');
      return;
    }
    const cartQuantity = hasMultipleOffers ? 1 : quantity;
    addToCart(buildCartPayload(), cartQuantity);
    navigate('/cart');
  };

  const getYouTubeId = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  };
  const youtubeId = product.video_url ? getYouTubeId(product.video_url) : null;

  return (
    <main className="relative min-h-screen pb-14 animate-fade-in">
      {/* Ambient Blurred Artwork Backdrop (Black Water signature polish) */}
      {(activeImageUrl && activeImageUrl !== '/placeholder.svg') && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden opacity-25"
        >
          <img
            src={activeImageUrl}
            alt=""
            className="w-full h-full object-cover blur-[90px] scale-125 transition-all duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>
      )}

      <div className="container relative z-10 max-w-6xl px-4 pt-6 space-y-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-muted-foreground overflow-x-auto whitespace-nowrap"
        >
          <Link to="/" className="hover:text-primary transition-colors">
            Início
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-50" />
          <span className="inline-flex items-center gap-1">
            {categoryInfo ? (
              <>
                <span>{categoryInfo.icon}</span>
                <span>{categoryInfo.name}</span>
              </>
            ) : (
              <span className="capitalize">{product.category}</span>
            )}
          </span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-50" />
          <span className="text-foreground font-medium truncate max-w-[220px] sm:max-w-md">
            {product.name}
          </span>
        </nav>

        {/* Main 2-Column Layout: Left (7 cols) Media & Info | Right (5 cols) Sticky Buy Box */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT COLUMN */}
          <div className="lg:col-span-7 space-y-6">
            {/* 16:9 Framed Product Cover & Carousel */}
            <div
              className="vault-card p-2.5 sm:p-3 overflow-hidden space-y-2.5"
              onMouseEnter={() => setIsCarouselHovered(true)}
              onMouseLeave={() => setIsCarouselHovered(false)}
            >
              <div className="relative product-image w-full rounded-xl overflow-hidden bg-black/60 border border-white/[0.08] group">
                <img
                  key={activeImageUrl}
                  src={activeImageUrl}
                  alt={`${product.name}${galleryImages.length > 1 ? ` - Foto ${activeImageIndex + 1}` : ''}`}
                  className={`h-full w-full object-cover transition-opacity duration-300 ${
                    isSoldOut ? 'blur-[4px] grayscale-[40%] opacity-60' : ''
                  }`}
                />
                {isSoldOut && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                    <Badge
                      variant="destructive"
                      className="font-display tracking-wider text-base font-bold px-6 py-2 shadow-xl"
                    >
                      ESGOTADO
                    </Badge>
                  </div>
                )}
                {product.instant_delivery && !isSoldOut && (
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/75 backdrop-blur-md border border-primary/40 text-emerald-300 px-3 py-1 text-xs font-semibold shadow-lg">
                    <Zap className="h-3.5 w-3.5 fill-emerald-400 text-emerald-400" />
                    <span>Entrega Automática 24h</span>
                  </div>
                )}

                {/* Carousel Prev/Next Controls & Counter */}
                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrevImage}
                      aria-label="Foto anterior"
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition-all opacity-90 sm:opacity-75 sm:group-hover:opacity-100 shadow-lg"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextImage}
                      aria-label="Próxima foto"
                      className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition-all opacity-90 sm:opacity-75 sm:group-hover:opacity-100 shadow-lg"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                    <div className="absolute bottom-3 right-3 rounded-full bg-black/75 backdrop-blur-md border border-white/15 px-2.5 py-0.5 text-xs font-semibold text-white tabular-nums shadow">
                      {activeImageIndex + 1}/{galleryImages.length}
                    </div>
                  </>
                )}
              </div>

              {/* Thumbnail Strip */}
              {galleryImages.length > 1 && (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {galleryImages.map((imgUrl, idx) => {
                    const isActive = idx === activeImageIndex;
                    return (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        aria-label={`Ver foto ${idx + 1}`}
                        className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all bg-black/50 ${
                          isActive
                            ? 'border-primary ring-2 ring-primary/30 opacity-100'
                            : 'border-white/10 opacity-60 hover:opacity-95 hover:border-white/30'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Miniatura ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Mobile Buy Box appears right below cover on small screens; desktop shows in right column */}
            <div className="lg:hidden">
              <BuyBox
                product={product}
                isSoldOut={isSoldOut}
                hasMultipleOffers={hasMultipleOffers}
                offers={offers}
                selectedOfferIndex={selectedOfferIndex}
                setSelectedOfferIndex={setSelectedOfferIndex}
                quantity={quantity}
                setQuantity={setQuantity}
                currentStock={currentStock}
                priceFormatted={priceFormatted}
                currentOriginalPrice={currentOriginalPrice}
                currentDiscountPercent={currentDiscountPercent}
                formatPrice={formatPrice}
                handleBuyNow={handleBuyNow}
                handleAddToCart={handleAddToCart}
              />
            </div>

            {/* 3-Step Delivery Explainer */}
            <div className="vault-card p-5 sm:p-6">
              <span className="text-[11px] font-display font-bold uppercase tracking-[0.16em] text-primary">
                Como funciona
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                {[
                  { n: '01', t: 'Escolha o plano', d: 'Selecione a opção ideal ao lado.' },
                  { n: '02', t: 'Pague via PIX', d: 'Aprovação instantânea em segundos.' },
                  { n: '03', t: 'Receba no chat', d: 'Acesso entregue direto no pedido.' },
                ].map((step) => (
                  <div
                    key={step.n}
                    className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-3.5 space-y-1"
                  >
                    <span className="font-display text-sm font-bold text-primary">{step.n}</span>
                    <p className="font-display text-sm font-semibold">{step.t}</p>
                    <p className="text-xs text-muted-foreground">{step.d}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Description & Video */}
            {(activeDescription || youtubeId) && (
              <div className="vault-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-display font-bold uppercase tracking-[0.16em] text-primary">
                      Detalhes do Produto
                    </span>
                    <h2 className="font-display text-lg font-bold mt-0.5">
                      Sobre este produto
                    </h2>
                  </div>
                  {hasCustomOfferDescription && selectedOffer?.name && (
                    <Badge
                      variant="outline"
                      className="bg-primary/10 text-primary border-primary/30 text-xs font-medium"
                    >
                      Oferta: {selectedOffer.name}
                    </Badge>
                  )}
                </div>

                {activeDescription && (
                  <FormattedDescription
                    key={selectedOfferIndex ?? 'default'}
                    text={activeDescription}
                    className="text-sm text-foreground/90 leading-relaxed animate-fade-in"
                  />
                )}

                {youtubeId && (
                  <div className="pt-2">
                    <div className="aspect-video rounded-xl overflow-hidden bg-black/50 border border-white/10">
                      <iframe
                        src={`https://www.youtube.com/embed/${youtubeId}`}
                        title="Vídeo do produto"
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Reviews Section */}
            <div className="vault-card p-5 sm:p-6">
              <ProductReviews productId={product.id} productName={product.name} />
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Buy Box (Desktop) */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-28">
            <BuyBox
              product={product}
              isSoldOut={isSoldOut}
              hasMultipleOffers={hasMultipleOffers}
              offers={offers}
              selectedOfferIndex={selectedOfferIndex}
              setSelectedOfferIndex={setSelectedOfferIndex}
              quantity={quantity}
              setQuantity={setQuantity}
              currentStock={currentStock}
              priceFormatted={priceFormatted}
              currentOriginalPrice={currentOriginalPrice}
              currentDiscountPercent={currentDiscountPercent}
              formatPrice={formatPrice}
              handleBuyNow={handleBuyNow}
              handleAddToCart={handleAddToCart}
            />
          </div>
        </div>

        {/* Similar Products */}
        {similarProducts.length > 0 && (
          <section className="pt-4 space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
                <Flame className="h-4 w-4 text-amber-400" />
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight">
                Você também pode gostar
              </h2>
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
          </section>
        )}
      </div>
    </main>
  );
};

interface BuyBoxProps {
  product: any;
  isSoldOut: boolean;
  hasMultipleOffers: boolean;
  offers: any[];
  selectedOfferIndex: number | null;
  setSelectedOfferIndex: (i: number) => void;
  quantity: number;
  setQuantity: (q: number) => void;
  currentStock: number;
  priceFormatted: string;
  currentOriginalPrice: number | null;
  currentDiscountPercent: number;
  formatPrice: (price: number) => string;
  handleBuyNow: () => void;
  handleAddToCart: () => void;
}

const BuyBox = ({
  product,
  isSoldOut,
  hasMultipleOffers,
  offers,
  selectedOfferIndex,
  setSelectedOfferIndex,
  quantity,
  setQuantity,
  currentStock,
  priceFormatted,
  currentOriginalPrice,
  currentDiscountPercent,
  formatPrice,
  handleBuyNow,
  handleAddToCart,
}: BuyBoxProps) => {
  return (
    <div className="vault-card p-5 sm:p-6 space-y-5">
      {/* Title & Sold Count */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
            <Package className="h-3.5 w-3.5 text-primary" />
            +{product.sold || 0} vendidos
          </span>
          {currentDiscountPercent > 0 && !isSoldOut && (
            <span className="rounded-full bg-primary/15 border border-primary/30 text-emerald-300 px-2.5 py-0.5 text-[11px] font-display font-bold">
              -{currentDiscountPercent}% OFF
            </span>
          )}
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold leading-tight text-white">
          {product.name}
        </h1>
      </div>

      {/* Side-by-Side Status Chips: ESTOQUE & ENTREGA (Black Water + LMT pattern) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-3.5 py-2.5">
          <span className="block text-[10px] font-display uppercase tracking-wider text-muted-foreground">
            Estoque
          </span>
          <div className="flex items-center gap-1.5 mt-1">
            <span
              className={`h-2 w-2 rounded-full ${
                isSoldOut || currentStock <= 0 ? 'bg-red-500' : 'bg-primary animate-pulse'
              }`}
            />
            <span className="text-xs sm:text-sm font-semibold">
              {isSoldOut ? 'Esgotado' : `${currentStock} disponível`}
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-3.5 py-2.5">
          <span className="block text-[10px] font-display uppercase tracking-wider text-muted-foreground">
            Entrega
          </span>
          <div className="flex items-center gap-1.5 mt-1">
            <Zap
              className={`h-3.5 w-3.5 ${
                product.instant_delivery ? 'text-primary fill-primary' : 'text-amber-400'
              }`}
            />
            <span className="text-xs sm:text-sm font-semibold">
              {product.instant_delivery ? 'Automática' : 'Via Chat'}
            </span>
          </div>
        </div>
      </div>

      {/* Price Display */}
      <div className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-4 space-y-1">
        {currentOriginalPrice && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground line-through">
              {formatPrice(currentOriginalPrice)}
            </span>
            {currentDiscountPercent > 0 && (
              <span className="text-[10px] font-display font-bold px-1.5 py-0.5 rounded bg-primary/15 text-emerald-300 border border-primary/30">
                -{currentDiscountPercent}%
              </span>
            )}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span className="font-display text-3xl font-bold tracking-tight text-white">
            {priceFormatted}
          </span>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#32BCAD]/15 border border-[#32BCAD]/30 text-[11px] font-semibold text-[#5eead4]">
            <PixLogo size={14} />
            <span>À vista no PIX</span>
          </div>
        </div>
      </div>

      {isSoldOut ? (
        <div className="rounded-xl bg-destructive/10 border border-destructive/30 p-4 text-center space-y-1.5">
          <AlertTriangle className="h-7 w-7 mx-auto text-destructive" />
          <p className="font-display text-sm font-semibold text-destructive">
            Produto Esgotado
          </p>
          <p className="text-xs text-muted-foreground">
            Este produto não está disponível no momento.
          </p>
        </div>
      ) : (
        <>
          {/* Stacked Radio-Style Plan / Offer Selector (LMT + Black Water signature) */}
          {hasMultipleOffers ? (
            <div className="space-y-2.5">
              <span className="block text-xs font-display font-semibold uppercase tracking-wider text-muted-foreground">
                Escolha sua opção
              </span>
              <div className="space-y-2">
                {offers.map((offer, idx) => {
                  const offerStock = Number(offer.stock ?? 0);
                  const isOfferOutOfStock = offerStock <= 0;
                  const isSelected = !isOfferOutOfStock && selectedOfferIndex === idx;
                  const offerPrice = Number(offer.price ?? 0);
                  const offerOriginalPrice =
                    offer.original_price && Number(offer.original_price) > offerPrice
                      ? Number(offer.original_price)
                      : null;
                  const offerDiscount =
                    offer.discount_percent && Number(offer.discount_percent) > 0
                      ? Number(offer.discount_percent)
                      : offerOriginalPrice && offerPrice > 0
                        ? Math.round(((offerOriginalPrice - offerPrice) / offerOriginalPrice) * 100)
                        : 0;

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isOfferOutOfStock}
                      onClick={() => !isOfferOutOfStock && setSelectedOfferIndex(idx)}
                      className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-all ${
                        isOfferOutOfStock
                          ? 'bg-white/[0.015] border-white/[0.05] opacity-50 cursor-not-allowed'
                          : isSelected
                          ? 'bg-primary/12 border-primary shadow-[0_0_20px_-6px_rgba(34,197,94,0.5)]'
                          : 'bg-white/[0.02] border-white/[0.08] hover:bg-white/[0.05] hover:border-white/15'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isOfferOutOfStock
                              ? 'border-white/15'
                              : isSelected
                              ? 'border-primary'
                              : 'border-white/25'
                          }`}
                        >
                          {isSelected && (
                            <span className="h-2 w-2 rounded-full bg-primary" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p
                              className={`font-semibold text-sm truncate ${
                                isOfferOutOfStock
                                  ? 'text-muted-foreground line-through'
                                  : 'text-foreground'
                              }`}
                            >
                              {offer.name}
                            </p>
                            {isOfferOutOfStock && (
                              <span className="rounded-md bg-red-500/15 border border-red-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-red-400 shrink-0">
                                Indisponível
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-[11px] ${
                              isOfferOutOfStock ? 'text-red-400/80' : 'text-emerald-400'
                            }`}
                          >
                            {isOfferOutOfStock ? 'Sem estoque' : `${offerStock} em estoque`}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        {offerOriginalPrice && (
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-[11px] text-muted-foreground line-through">
                              {formatPrice(offerOriginalPrice)}
                            </span>
                            {offerDiscount > 0 && (
                              <span className="text-[10px] font-display font-bold px-1.5 py-0.2 rounded bg-primary/15 text-emerald-300 border border-primary/30">
                                -{offerDiscount}%
                              </span>
                            )}
                          </div>
                        )}
                        <span
                          className={`block font-display font-bold text-sm sm:text-base ${
                            isOfferOutOfStock ? 'text-muted-foreground' : 'text-white'
                          }`}
                        >
                          {formatPrice(offerPrice)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-white/[0.025] border border-white/[0.07] px-4 py-2.5">
              <span className="text-xs font-medium text-muted-foreground">Quantidade</span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-lg border-white/10"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <span className="w-8 text-center font-display font-bold text-sm">
                  {quantity}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-lg border-white/10"
                  onClick={() =>
                    setQuantity(Math.min(Math.max(1, currentStock), quantity + 1))
                  }
                  disabled={quantity >= Math.max(1, currentStock)}
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Primary & Secondary CTAs */}
          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              size="lg"
              className="w-full h-12 rounded-xl btn-glow font-display font-bold text-sm sm:text-base"
              onClick={handleBuyNow}
              disabled={(hasMultipleOffers && selectedOfferIndex === null) || currentStock <= 0}
            >
              {currentStock <= 0 ? 'Sem Estoque' : 'Comprar Agora'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full h-11 rounded-xl border-white/12 bg-white/[0.03] hover:bg-white/[0.08] font-semibold text-sm gap-2"
              onClick={handleAddToCart}
              disabled={(hasMultipleOffers && selectedOfferIndex === null) || currentStock <= 0}
            >
              <ShoppingCart className="h-4 w-4 text-primary" />
              <span>Adicionar ao Carrinho</span>
            </Button>
          </div>
        </>
      )}

      {/* Trust Guarantees Checklist */}
      <div className="pt-4 border-t border-white/[0.07] space-y-2.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
          <span>Aprovação imediata via PIX 24h por dia</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Zap className="h-4 w-4 text-primary shrink-0" />
          <span>Entrega direta no chat da página do seu pedido</span>
        </div>
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
          <span>Garantia de funcionamento e reposição</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Headphones className="h-4 w-4 text-primary shrink-0" />
          <span>Suporte humano rápido no Chat e Discord</span>
        </div>
      </div>
    </div>
  );
};

export default ProductDetails;
