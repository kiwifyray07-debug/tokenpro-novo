import { ShoppingCart, Zap, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Product } from '@/types/product';
import { useCart } from '@/contexts/CartContext';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';

interface ProductCardProps {
  product: Product & { isSoldOut?: boolean };
}

const ProductCard = ({ product }: ProductCardProps) => {
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const isSoldOut = product.isSoldOut === true;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSoldOut) return;
    addToCart(product);
    toast.success('Produto adicionado ao carrinho!');
  };

  const handleBuy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/product/${product.id}`);
  };

  const formatPrice = (price: number) => {
    return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const hasOriginalPrice = Boolean(product.originalPrice && product.originalPrice > product.price);
  const computedDiscountPercent =
    product.discountPercent && product.discountPercent > 0
      ? product.discountPercent
      : hasOriginalPrice && product.originalPrice
        ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
        : 0;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/product/${product.id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/product/${product.id}`);
        }
      }}
      className="group cursor-pointer vault-card card-hover overflow-hidden flex flex-col animate-fade-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {/* 16:9 Widescreen Cover */}
      <div className="relative product-image overflow-hidden bg-black/50 border-b border-white/[0.06]">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06] ${
            isSoldOut ? 'blur-[4px] grayscale-[40%] opacity-55' : ''
          }`}
        />

        {/* Subtle bottom vignette for seamless transition into dark card */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0b100d] via-[#0b100d]/40 to-transparent" />

        {/* Sold Out Overlay */}
        {isSoldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <Badge
              variant="destructive"
              className="font-display tracking-wider text-xs sm:text-sm font-bold px-4 py-1.5 shadow-xl border border-red-400/30"
            >
              ESGOTADO
            </Badge>
          </div>
        )}

        {/* Instant Delivery Floating Pill */}
        {product.instantDelivery && !isSoldOut && (
          <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-md border border-primary/40 text-emerald-300 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold shadow-lg">
            <Zap className="h-3 w-3 fill-emerald-400 text-emerald-400" />
            <span>Automática</span>
          </div>
        )}

        {/* Discount Pill */}
        {computedDiscountPercent > 0 && !isSoldOut && (
          <div className="absolute top-2.5 right-2.5 rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[10px] sm:text-[11px] font-display font-bold shadow-lg">
            -{computedDiscountPercent}%
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-3">
        <div className="space-y-1.5">
          {/* Title */}
          <h3 className="font-display font-semibold text-sm sm:text-[15px] leading-snug line-clamp-2 min-h-[2.4rem] text-foreground group-hover:text-emerald-300 transition-colors">
            {product.name}
          </h3>

          {/* Price Hierarchy */}
          <div className="pt-0.5 space-y-0.5">
            {hasOriginalPrice && product.originalPrice ? (
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground line-through text-xs">
                  {formatPrice(product.originalPrice)}
                </span>
                {computedDiscountPercent > 0 && (
                  <span className="text-[10px] font-display font-bold px-1.5 py-0.2 rounded bg-primary/15 text-emerald-300 border border-primary/30">
                    -{computedDiscountPercent}%
                  </span>
                )}
              </div>
            ) : (
              <span className="block text-[11px] uppercase tracking-wider text-muted-foreground/80 font-medium">
                A partir de
              </span>
            )}

            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                {formatPrice(product.price)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400/90 font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>À vista no PIX</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        {!isSoldOut ? (
          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              onClick={handleBuy}
              className="flex-1 h-9 rounded-xl btn-glow font-semibold text-xs sm:text-sm gap-1.5"
            >
              <span>Comprar</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0 h-9 w-9 rounded-xl border-white/10 bg-white/[0.03] hover:bg-primary/15 hover:border-primary/40 hover:text-emerald-300 transition-colors"
              onClick={handleAddToCart}
              title="Adicionar ao carrinho"
            >
              <ShoppingCart className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="h-9 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center text-xs font-medium text-muted-foreground">
            Indisponível no momento
          </div>
        )}
      </div>
    </article>
  );
};

export default ProductCard;
