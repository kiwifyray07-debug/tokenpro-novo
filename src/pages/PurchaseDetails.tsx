import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Package, Clock, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/hooks/useAuth';
import { usePurchase } from '@/hooks/usePurchases';
import PurchaseChat from '@/components/PurchaseChat';
import { useEffect } from 'react';

const PurchaseDetails = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const { data: purchase, isLoading } = usePurchase(id || '');

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login');
    }
  }, [user, authLoading, navigate]);

  const formatPrice = (price: number) => {
    return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
            <CheckCircle className="h-3 w-3 mr-1" />
            Aprovado
          </Badge>
        );
      case 'pending':
        return (
          <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
            <Clock className="h-3 w-3 mr-1" />
            Pendente
          </Badge>
        );
      case 'rejected':
      case 'cancelled':
        return (
          <Badge className="bg-red-500/20 text-red-400 border-red-500/30">
            <XCircle className="h-3 w-3 mr-1" />
            Cancelado
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (authLoading || isLoading) {
    return (
      <main className="container py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 bg-secondary rounded" />
          <div className="h-64 bg-secondary rounded" />
        </div>
      </main>
    );
  }

  if (!purchase) {
    return (
      <main className="container py-8">
        <Card className="bg-card border-border">
          <CardContent className="p-12 text-center">
            <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">Compra não encontrada</h2>
            <p className="text-muted-foreground mb-6">
              Esta compra não existe ou você não tem permissão para visualizá-la.
            </p>
            <Button onClick={() => navigate('/my-purchases')}>
              Ver minhas compras
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="container py-8">
      <Button variant="ghost" onClick={() => navigate('/my-purchases')} className="mb-4">
        <ArrowLeft className="h-4 w-4 mr-2" />
        Voltar para minhas compras
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Purchase Details */}
        <Card className="bg-card border-border">
          <CardHeader>
            <div className="flex items-start justify-between">
              <CardTitle>Detalhes da Compra</CardTitle>
              {getStatusBadge(purchase.payment_status)}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Product Info */}
            <div className="flex items-start gap-4">
              <img
                src={purchase.product_image || '/placeholder.svg'}
                alt={purchase.product_name}
                className="h-24 w-24 rounded-lg object-cover flex-shrink-0"
              />
              <div>
                <h3 className="font-semibold text-lg">{purchase.product_name}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Quantidade: {purchase.quantity}
                </p>
                <p className="text-sm text-muted-foreground">
                  Preço unitário: {formatPrice(purchase.unit_price)}
                </p>
              </div>
            </div>

            <Separator />

            {/* Order Summary */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Data do pedido</span>
                <span>{formatDate(purchase.created_at)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">ID do pagamento</span>
                <span className="font-mono text-xs">
                  {purchase.payment_id || 'N/A'}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span className="text-lg">{formatPrice(purchase.total_price)}</span>
              </div>
            </div>

            {/* Status Info */}
            {purchase.payment_status === 'approved' && (
              <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                <div className="flex items-center gap-2 text-green-400">
                  <CheckCircle className="h-5 w-5" />
                  <span className="font-medium">Pagamento aprovado!</span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  Seu produto será entregue em breve. Use o chat ao lado para falar com o vendedor.
                </p>
              </div>
            )}

            {purchase.payment_status === 'pending' && (
              <div className="p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                <div className="flex items-center gap-2 text-yellow-400">
                  <Clock className="h-5 w-5" />
                  <span className="font-medium">Aguardando pagamento</span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  Complete o pagamento PIX para receber seu produto.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chat */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle>Chat com o Vendedor</CardTitle>
          </CardHeader>
          <CardContent>
            <PurchaseChat 
              purchaseId={purchase.id} 
              productId={purchase.product_id}
              productName={purchase.product_name}
              offerName={purchase.offer_name}
            />
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default PurchaseDetails;
