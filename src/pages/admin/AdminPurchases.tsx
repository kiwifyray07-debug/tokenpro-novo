import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Search, User, Mail, Calendar, Package, CreditCard, RefreshCw, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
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

interface PurchaseWithProfile {
  id: string;
  user_id: string;
  product_id: string | null;
  product_name: string;
  product_image: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  payment_id: string | null;
  payment_status: string;
  created_at: string;
  profile?: {
    full_name: string | null;
    email: string | null;
  } | null;
}

const AdminPurchases = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [purchaseToDelete, setPurchaseToDelete] = useState<PurchaseWithProfile | null>(null);

  const { data: purchases, isLoading, refetch } = useQuery({
    queryKey: ['admin-purchases'],
    queryFn: async () => {
      const { data: purchasesData, error } = await supabase
        .from('purchases')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch profiles for each purchase
      const enrichedPurchases = await Promise.all(
        (purchasesData || []).map(async (purchase) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, email')
            .eq('user_id', purchase.user_id)
            .maybeSingle();

          return {
            ...purchase,
            profile,
          };
        })
      );

      return enrichedPurchases as PurchaseWithProfile[];
    },
    enabled: isAdmin,
  });

  const deleteMutation = useMutation({
    mutationFn: async (purchaseId: string) => {
      const { error } = await supabase
        .from('purchases')
        .delete()
        .eq('id', purchaseId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-purchases'] });
      toast.success('Pagamento excluído com sucesso!');
      setPurchaseToDelete(null);
    },
    onError: (error) => {
      console.error('Error deleting purchase:', error);
      toast.error('Erro ao excluir pagamento');
    },
  });

  const handleDeleteClick = (purchase: PurchaseWithProfile) => {
    setPurchaseToDelete(purchase);
  };

  const confirmDelete = () => {
    if (purchaseToDelete) {
      deleteMutation.mutate(purchaseToDelete.id);
    }
  };

  if (authLoading) {
    return (
      <div className="container py-8 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    navigate('/login');
    return null;
  }

  if (!isAdmin) {
    navigate('/');
    return null;
  }

  const formatPrice = (price: number) => {
    return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-500/20 text-green-500 border-green-500/30">Aprovado</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30">Pendente</Badge>;
      case 'rejected':
      case 'cancelled':
        return <Badge className="bg-red-500/20 text-red-500 border-red-500/30">Cancelado</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const filteredPurchases = purchases?.filter((purchase) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      purchase.product_name.toLowerCase().includes(searchLower) ||
      purchase.profile?.full_name?.toLowerCase().includes(searchLower) ||
      purchase.profile?.email?.toLowerCase().includes(searchLower) ||
      purchase.payment_id?.includes(searchTerm)
    );
  });

  // Calculate stats
  const totalPurchases = purchases?.length || 0;
  const pendingPurchases = purchases?.filter(p => p.payment_status === 'pending').length || 0;
  const approvedPurchases = purchases?.filter(p => p.payment_status === 'approved').length || 0;
  const totalRevenue = purchases?.filter(p => p.payment_status === 'approved').reduce((sum, p) => sum + Number(p.total_price), 0) || 0;

  return (
    <>
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!purchaseToDelete} onOpenChange={(open) => !open && setPurchaseToDelete(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pagamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este pagamento?
              <br />
              <span className="font-medium text-foreground">
                {purchaseToDelete?.product_name}
              </span>
              <br />
              <span className="text-sm">
                Cliente: {purchaseToDelete?.profile?.full_name || 'Sem nome'} ({purchaseToDelete?.profile?.email || 'Sem email'})
              </span>
              <br />
              <span className="text-destructive font-medium">
                Esta ação não pode ser desfeita.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <main className="container py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Pagamentos PIX</h1>
            <p className="text-muted-foreground">Gerencie todos os pagamentos realizados</p>
          </div>
          <Button variant="outline" size="icon" className="ml-auto" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <CreditCard className="h-4 w-4" />
                <span className="text-sm">Total PIX</span>
              </div>
              <p className="text-2xl font-bold">{totalPurchases}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-yellow-500 mb-1">
                <Package className="h-4 w-4" />
                <span className="text-sm">Pendentes</span>
              </div>
              <p className="text-2xl font-bold">{pendingPurchases}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-green-500 mb-1">
                <Package className="h-4 w-4" />
                <span className="text-sm">Aprovados</span>
              </div>
              <p className="text-2xl font-bold">{approvedPurchases}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-primary mb-1">
                <CreditCard className="h-4 w-4" />
                <span className="text-sm">Receita</span>
              </div>
              <p className="text-2xl font-bold">{formatPrice(totalRevenue)}</p>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, email ou ID do pagamento..."
            className="pl-10 bg-secondary"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Purchases List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : filteredPurchases?.length === 0 ? (
          <Card className="bg-card border-border">
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">Nenhum pagamento encontrado</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredPurchases?.map((purchase) => (
              <Card key={purchase.id} className="bg-card border-border hover:border-primary/50 transition-colors">
                <CardContent className="p-4">
                  <div className="flex flex-col md:flex-row md:items-center gap-4">
                    {/* Product Image */}
                    <div className="flex-shrink-0">
                      {purchase.product_image ? (
                        <img
                          src={purchase.product_image}
                          alt={purchase.product_name}
                          className="h-16 w-16 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="h-16 w-16 rounded-lg bg-secondary flex items-center justify-center">
                          <Package className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-medium line-clamp-1">{purchase.product_name}</h3>
                          <p className="text-sm text-muted-foreground">
                            {purchase.quantity}x {formatPrice(Number(purchase.unit_price))}
                          </p>
                        </div>
                        <div className="text-right flex items-start gap-2">
                          <div>
                            <p className="font-bold text-primary">{formatPrice(Number(purchase.total_price))}</p>
                            {getStatusBadge(purchase.payment_status)}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => handleDeleteClick(purchase)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      {/* Customer Info */}
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          <span>{purchase.profile?.full_name || 'Sem nome'}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          <span>{purchase.profile?.email || 'Sem email'}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          <span>
                            {format(new Date(purchase.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                          </span>
                        </div>
                      </div>

                      {/* Payment ID */}
                      {purchase.payment_id && (
                        <p className="text-xs text-muted-foreground">
                          ID Pagamento: <span className="font-mono">{purchase.payment_id}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </>
  );
};

export default AdminPurchases;
