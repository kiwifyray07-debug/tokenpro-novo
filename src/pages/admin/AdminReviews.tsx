import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Star, Check, X, Trash2, Clock, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/hooks/useAuth';
import { useAllReviews, useUpdateReviewStatus, useDeleteReview, Review } from '@/hooks/useReviews';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const AdminReviews = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: authLoading, user } = useAuth();
  const { data: reviews, isLoading: reviewsLoading } = useAllReviews();
  const updateStatus = useUpdateReviewStatus();
  const deleteReview = useDeleteReview();
  const [activeTab, setActiveTab] = useState('pending');

  useEffect(() => {
    if (authLoading) return;
    
    if (!user) {
      navigate('/login', { replace: true });
    } else if (!isAdmin) {
      navigate('/', { replace: true });
    }
  }, [isAdmin, authLoading, user, navigate]);

  if (authLoading || reviewsLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  const pendingReviews = reviews?.filter(r => r.status === 'pending') || [];
  const approvedReviews = reviews?.filter(r => r.status === 'approved') || [];
  const rejectedReviews = reviews?.filter(r => r.status === 'rejected') || [];

  const renderStars = (rating: number) => (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`h-4 w-4 ${
            star <= rating
              ? 'fill-yellow-400 text-yellow-400'
              : 'text-muted-foreground'
          }`}
        />
      ))}
    </div>
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" /> Pendente</Badge>;
      case 'approved':
        return <Badge className="bg-green-500/20 text-green-500 hover:bg-green-500/30"><CheckCircle className="h-3 w-3 mr-1" /> Aprovada</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" /> Rejeitada</Badge>;
      default:
        return null;
    }
  };

  const ReviewCard = ({ review }: { review: Review }) => (
    <Card className="p-4">
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Product Image */}
        {review.product?.image_url && (
          <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-secondary">
            <img
              src={review.product.image_url}
              alt={review.product.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">
              {review.profile?.full_name || 'Usuário'}
            </span>
            <span className="text-sm text-muted-foreground">
              ({review.profile?.email})
            </span>
            {getStatusBadge(review.status)}
          </div>

          <div className="flex items-center gap-2">
            {renderStars(review.rating)}
            <span className="text-sm text-muted-foreground">
              para <span className="font-medium text-foreground">{review.product?.name}</span>
            </span>
          </div>

          {review.comment && (
            <p className="text-sm text-muted-foreground bg-secondary/50 p-3 rounded-lg">
              "{review.comment}"
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            {format(new Date(review.created_at), "dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })}
          </p>
        </div>

        {/* Actions */}
        <div className="flex sm:flex-col gap-2 flex-shrink-0">
          {review.status === 'pending' && (
            <>
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700"
                onClick={() => updateStatus.mutate({ reviewId: review.id, status: 'approved' })}
                disabled={updateStatus.isPending}
              >
                <Check className="h-4 w-4 mr-1" />
                Aprovar
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => updateStatus.mutate({ reviewId: review.id, status: 'rejected' })}
                disabled={updateStatus.isPending}
              >
                <X className="h-4 w-4 mr-1" />
                Rejeitar
              </Button>
            </>
          )}

          {review.status === 'rejected' && (
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700"
              onClick={() => updateStatus.mutate({ reviewId: review.id, status: 'approved' })}
              disabled={updateStatus.isPending}
            >
              <Check className="h-4 w-4 mr-1" />
              Aprovar
            </Button>
          )}

          {review.status === 'approved' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => updateStatus.mutate({ reviewId: review.id, status: 'rejected' })}
              disabled={updateStatus.isPending}
            >
              <X className="h-4 w-4 mr-1" />
              Rejeitar
            </Button>
          )}

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir avaliação?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta ação não pode ser desfeita. A avaliação será permanentemente removida.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => deleteReview.mutate(review.id)}
                >
                  Excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </Card>
  );

  const EmptyState = ({ message }: { message: string }) => (
    <Card className="p-8 text-center">
      <Star className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
      <p className="text-muted-foreground">{message}</p>
    </Card>
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Avaliações</h1>
            <p className="text-sm text-muted-foreground">
              Gerencie as avaliações dos produtos
            </p>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="pending" className="gap-2">
              <Clock className="h-4 w-4" />
              Pendentes
              {pendingReviews.length > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {pendingReviews.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="approved" className="gap-2">
              <CheckCircle className="h-4 w-4" />
              Aprovadas
            </TabsTrigger>
            <TabsTrigger value="rejected" className="gap-2">
              <XCircle className="h-4 w-4" />
              Rejeitadas
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-3">
            {pendingReviews.length > 0 ? (
              pendingReviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))
            ) : (
              <EmptyState message="Nenhuma avaliação pendente de aprovação." />
            )}
          </TabsContent>

          <TabsContent value="approved" className="space-y-3">
            {approvedReviews.length > 0 ? (
              approvedReviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))
            ) : (
              <EmptyState message="Nenhuma avaliação aprovada ainda." />
            )}
          </TabsContent>

          <TabsContent value="rejected" className="space-y-3">
            {rejectedReviews.length > 0 ? (
              rejectedReviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))
            ) : (
              <EmptyState message="Nenhuma avaliação rejeitada." />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminReviews;
