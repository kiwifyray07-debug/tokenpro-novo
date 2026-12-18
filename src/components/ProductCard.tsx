import { ShoppingCart, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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

  return (
    <Card 
      className="group cursor-pointer overflow-hidden bg-card border-border card-hover animate-fade-in"
      onClick={() => navigate(`/product/${product.id}`)}
    >
      {/* Image - 1600x900 (16:9 widescreen ratio) */}
      <div className="relative product-image overflow-hidden bg-secondary border-b border-border/50">
        <img
          src={product.image}
          alt={product.name}
          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
            isSoldOut ? 'blur-[4px] grayscale-[30%] opacity-60' : ''
          }`}
        />
        {/* Sold Out Badge */}
        {isSoldOut && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Badge variant="destructive" className="text-sm font-bold px-4 py-1.5 shadow-lg">
              ESGOTADO
            </Badge>
          </div>
        )}
        {/* Instant Delivery Badge */}
        {product.instantDelivery && !isSoldOut && (
          <div className="absolute top-1.5 right-1.5 flex items-center gap-1 bg-primary/90 text-primary-foreground px-1.5 py-0.5 rounded text-[10px] font-medium">
            <Zap className="h-2.5 w-2.5" />
            Entrega Rápida
          </div>
        )}
      </div>

      <CardContent className="p-3 space-y-2">
        {/* Title */}
        <h3 className="font-semibold text-xs line-clamp-2 min-h-[2rem] group-hover:text-primary transition-colors leading-tight">
          {product.name}
        </h3>

        {/* Price */}
        <div className="space-y-0.5">
          {product.originalPrice && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground line-through text-[10px]">
                {formatPrice(product.originalPrice)}
              </span>
              <span className="bg-primary/20 text-primary px-1 py-0.5 rounded text-[10px] font-semibold">
                -{product.discountPercent}%
              </span>
            </div>
          )}
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-bold">{formatPrice(product.price)}</span>
            {!product.originalPrice && <span className="text-muted-foreground text-xs">+</span>}
          </div>
          <span className="text-[10px] text-muted-foreground">À vista no PIX</span>
        </div>

        {/* Actions - Hide when sold out */}
        {!isSoldOut && (
          <div className="flex gap-1.5 pt-1">
            <Button 
              className="flex-1 btn-glow h-8 text-xs" 
              size="sm"
              onClick={handleBuy}
            >
              Comprar
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="shrink-0 h-8 w-8"
              onClick={handleAddToCart}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ProductCard;
