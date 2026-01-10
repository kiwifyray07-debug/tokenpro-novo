import { useState } from 'react';
import { Star, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useProductReviews, useCanReview } from '@/hooks/useReviews';
import { useAuth } from '@/hooks/useAuth';
import ReviewModal from './ReviewModal';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ProductReviewsProps {
  productId: string;
  productName: string;
}

const ProductReviews = ({ productId, productName }: ProductReviewsProps) => {
  const { user } = useAuth();
  const { data: reviews, isLoading } = useProductReviews(productId);
  const { data: canReviewData } = useCanReview(productId);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  const averageRating = reviews && reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;

  const renderStars = (rating: number, size: 'sm' | 'md' = 'sm') => {
    const sizeClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${sizeClass} ${
              star <= rating
                ? 'fill-yellow-400 text-yellow-400'
                : 'text-muted-foreground'
            }`}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-semibold">Avaliações</h3>
          {reviews && reviews.length > 0 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {renderStars(Math.round(averageRating), 'md')}
              <span className="font-medium text-foreground">
                {averageRating.toFixed(1)}
              </span>
              <span>({reviews.length} {reviews.length === 1 ? 'avaliação' : 'avaliações'})</span>
            </div>
          )}
        </div>
        
        {user && canReviewData?.canReview && (
          <Button onClick={() => setIsReviewModalOpen(true)} size="sm">
            <Star className="h-4 w-4 mr-2" />
            Avaliar
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">
          Carregando avaliações...
        </div>
      ) : reviews && reviews.length > 0 ? (
        <div className="space-y-3">
          {reviews.map((review) => {
            const initials = review.user_full_name
              ? review.user_full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
              : 'U';
            
            return (
              <Card key={review.id} className="p-4">
                <div className="flex items-start gap-3">
                  <Avatar className="h-10 w-10 flex-shrink-0">
                    <AvatarImage src={review.user_avatar_url || undefined} alt="Avatar" />
                    <AvatarFallback className="bg-primary/20 text-primary text-sm">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">
                        {review.user_full_name || 'Usuário'}
                      </span>
                      {renderStars(review.rating)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(review.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                    </p>
                    {review.comment && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {review.comment}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="p-8 text-center">
          <MessageSquare className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground">
            Ainda não há avaliações para este produto.
          </p>
          {user && canReviewData?.canReview && (
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => setIsReviewModalOpen(true)}
            >
              Seja o primeiro a avaliar!
            </Button>
          )}
        </Card>
      )}

      {user && canReviewData?.hasReviewed && (
        <p className="text-sm text-muted-foreground text-center">
          Você já avaliou este produto.
        </p>
      )}

      <ReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        productId={productId}
        productName={productName}
      />
    </div>
  );
};

export default ProductReviews;
