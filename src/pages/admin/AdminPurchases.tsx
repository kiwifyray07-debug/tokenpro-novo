import { useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, Search, User, Mail, Calendar, Package, CreditCard, RefreshCw, Trash2, Users, Shield, ShieldOff, Send, RotateCcw } from 'lucide-react';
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
  offer_name?: string | null;
  profile?: {
    full_name: string | null;
    email: string | null;
  } | null;
  hasChat?: boolean;
}

interface UserProfile {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
  isAdmin?: boolean;
}

// Master admin user ID - only this user can manage other users
const MASTER_ADMIN_ID = '0e55b247-d858-436c-889e-105590aaacf3';

const AdminPurchases = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [purchaseToDelete, setPurchaseToDelete] = useState<PurchaseWithProfile | null>(null);
  const [purchaseToRefund, setPurchaseToRefund] = useState<PurchaseWithProfile | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [userToToggleAdmin, setUserToToggleAdmin] = useState<{ user: UserProfile; makeAdmin: boolean } | null>(null);
  const [activeTab, setActiveTab] = useState('payments');
  const [sendingDelivery, setSendingDelivery] = useState<string | null>(null);

  // Check if current user is the master admin
  const isMasterAdmin = user?.id === MASTER_ADMIN_ID;

  // Fetch purchases with chat status
  const { data: purchases, isLoading, refetch } = useQuery({
    queryKey: ['admin-purchases'],
    queryFn: async () => {
      const { data: purchasesData, error } = await supabase
        .from('purchases')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get all chat conversations for this owner
      const { data: conversations } = await supabase
        .from('chat_conversations')
        .select('buyer_user_id, product_id');

      const conversationSet = new Set(
        (conversations || []).map(c => `${c.buyer_user_id}-${c.product_id}`)
      );

      const enrichedPurchases = await Promise.all(
        (purchasesData || []).map(async (purchase) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, email')
            .eq('user_id', purchase.user_id)
            .maybeSingle();

          // Check if chat exists for this purchase
          const hasChat = conversationSet.has(`${purchase.user_id}-${purchase.product_id}`);

          return {
            ...purchase,
            profile,
            hasChat,
          };
        })
      );

      return enrichedPurchases as PurchaseWithProfile[];
    },
    enabled: isAdmin,
  });

  // Fetch users - only for master admin
  const { data: users, isLoading: usersLoading, refetch: refetchUsers } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      // Get all profiles
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get admin user IDs
      const { data: adminRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'admin');

      const adminUserIds = new Set((adminRoles || []).map(r => r.user_id));

      return (profiles || []).map(profile => ({
        ...profile,
        isAdmin: adminUserIds.has(profile.user_id),
      })) as UserProfile[];
    },
    enabled: isAdmin && isMasterAdmin, // Only fetch for master admin
  });

  // Send delivery mutation
  const sendDeliveryMutation = useMutation({
    mutationFn: async ({ purchaseId, forceResend }: { purchaseId: string; forceResend?: boolean }) => {
      const { data, error } = await supabase.functions.invoke('send-purchase-delivery', {
        body: { purchaseId, forceResend },
      });

      if (error) throw error;
      if (!data.success && data.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-purchases'] });
      if (data.alreadyExists) {
        toast.info('Mensagem já foi enviada anteriormente');
      } else {
        toast.success('Entrega enviada com sucesso!');
      }
      setSendingDelivery(null);
    },
    onError: (error: any) => {
      console.error('Error sending delivery:', error);
      toast.error(error.message || 'Erro ao enviar entrega');
      setSendingDelivery(null);
    },
  });

  const handleSendDelivery = (purchase: PurchaseWithProfile, forceResend = false) => {
    setSendingDelivery(purchase.id);
    sendDeliveryMutation.mutate({ purchaseId: purchase.id, forceResend });
  };

  // Realtime subscription for purchases (new PIX payments and status changes)
  useEffect(() => {
    if (!isAdmin) return;

    const channel = supabase
      .channel('purchases-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'purchases',
        },
        () => {
          // Refetch purchases when any purchase changes (new payment, status update)
          queryClient.invalidateQueries({ queryKey: ['admin-purchases'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAdmin, queryClient]);

  // Realtime subscription for profiles (new user registrations)
  useEffect(() => {
    if (!isMasterAdmin) return;

    const channel = supabase
      .channel('profiles-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
        },
        () => {
          // Refetch users when any profile changes (new user, update, delete)
          queryClient.invalidateQueries({ queryKey: ['admin-users'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isMasterAdmin, queryClient]);

  // Delete purchase mutation
  const deletePurchaseMutation = useMutation({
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

  // Refund purchase mutation
  const refundPurchaseMutation = useMutation({
    mutationFn: async (purchaseId: string) => {
      const { data, error } = await supabase.functions.invoke('refund-payment', {
        body: { purchaseId },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-purchases'] });
      toast.success(`Reembolso de ${data.refund_amount ? `R$ ${data.refund_amount.toFixed(2)}` : ''} processado com sucesso!`);
      setPurchaseToRefund(null);
    },
    onError: (error: any) => {
      console.error('Error processing refund:', error);
      toast.error(error.message || 'Erro ao processar reembolso');
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { userId },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-purchases'] });
      toast.success('Usuário removido com sucesso!');
      setUserToDelete(null);
    },
    onError: (error: any) => {
      console.error('Error deleting user:', error);
      toast.error(error.message || 'Erro ao remover usuário');
    },
  });

  // Toggle admin mutation
  const toggleAdminMutation = useMutation({
    mutationFn: async ({ userId, makeAdmin }: { userId: string; makeAdmin: boolean }) => {
      const { data, error } = await supabase.functions.invoke('toggle-admin', {
        body: { userId, makeAdmin },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success(variables.makeAdmin 
        ? 'Usuário promovido a administrador!' 
        : 'Privilégio de administrador removido!'
      );
      setUserToToggleAdmin(null);
    },
    onError: (error: any) => {
      console.error('Error toggling admin:', error);
      toast.error(error.message || 'Erro ao alterar privilégio');
    },
  });

  const handleDeletePurchaseClick = (purchase: PurchaseWithProfile) => {
    setPurchaseToDelete(purchase);
  };

  const confirmDeletePurchase = () => {
    if (purchaseToDelete) {
      deletePurchaseMutation.mutate(purchaseToDelete.id);
    }
  };

  const handleRefundClick = (purchase: PurchaseWithProfile) => {
    setPurchaseToRefund(purchase);
  };

  const confirmRefund = () => {
    if (purchaseToRefund) {
      refundPurchaseMutation.mutate(purchaseToRefund.id);
    }
  };

  const handleDeleteUserClick = (userProfile: UserProfile) => {
    setUserToDelete(userProfile);
  };

  const confirmDeleteUser = () => {
    if (userToDelete) {
      deleteUserMutation.mutate(userToDelete.user_id);
    }
  };

  const handleToggleAdminClick = (userProfile: UserProfile) => {
    setUserToToggleAdmin({ user: userProfile, makeAdmin: !userProfile.isAdmin });
  };

  const confirmToggleAdmin = () => {
    if (userToToggleAdmin) {
      toggleAdminMutation.mutate({ 
        userId: userToToggleAdmin.user.user_id, 
        makeAdmin: userToToggleAdmin.makeAdmin 
      });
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
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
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
      case 'refunded':
        return <Badge className="bg-orange-500/20 text-orange-500 border-orange-500/30">Reembolsado</Badge>;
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

  const filteredUsers = users?.filter((userProfile) => {
    const searchLower = userSearchTerm.toLowerCase();
    return (
      userProfile.full_name?.toLowerCase().includes(searchLower) ||
      userProfile.email?.toLowerCase().includes(searchLower) ||
      userProfile.user_id.toLowerCase().includes(searchLower)
    );
  });

  // Calculate stats
  const totalPurchases = purchases?.length || 0;
  const pendingPurchases = purchases?.filter(p => p.payment_status === 'pending').length || 0;
  const approvedPurchases = purchases?.filter(p => p.payment_status === 'approved').length || 0;
  const totalRevenue = purchases?.filter(p => p.payment_status === 'approved').reduce((sum, p) => sum + Number(p.total_price), 0) || 0;
  const totalUsers = users?.length || 0;

  return (
    <>
      {/* Refund Confirmation Dialog */}
      <AlertDialog open={!!purchaseToRefund} onOpenChange={(open) => !open && setPurchaseToRefund(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-orange-500" />
              Confirmar Reembolso?
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                Tem certeza que deseja reembolsar esta compra? O valor será devolvido ao cliente via Mercado Pago.
              </span>
              <span className="block font-medium text-foreground">
                {purchaseToRefund?.product_name}
              </span>
              <span className="block text-sm">
                Cliente: {purchaseToRefund?.profile?.full_name || 'Sem nome'} ({purchaseToRefund?.profile?.email || 'Sem email'})
              </span>
              <span className="block font-bold text-primary text-lg">
                Valor: {purchaseToRefund?.total_price ? formatPrice(Number(purchaseToRefund.total_price)) : ''}
              </span>
              <span className="block text-orange-500 font-medium">
                As contas entregues serão devolvidas ao estoque automaticamente.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmRefund}
              className="bg-orange-500 text-white hover:bg-orange-600"
              disabled={refundPurchaseMutation.isPending}
            >
              {refundPurchaseMutation.isPending ? 'Processando...' : 'Confirmar Reembolso'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Purchase Confirmation Dialog */}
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
              onClick={confirmDeletePurchase}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deletePurchaseMutation.isPending}
            >
              {deletePurchaseMutation.isPending ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete User Confirmation Dialog */}
      <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover usuário?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover este usuário da plataforma?
              <br />
              <span className="font-medium text-foreground">
                {userToDelete?.full_name || 'Sem nome'}
              </span>
              <br />
              <span className="text-sm">
                E-mail: {userToDelete?.email || 'Sem email'}
              </span>
              <br />
              <span className="text-destructive font-medium">
                Isso irá remover o usuário, suas compras e dados permanentemente. Esta ação não pode ser desfeita.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDeleteUser}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteUserMutation.isPending}
            >
              {deleteUserMutation.isPending ? 'Removendo...' : 'Remover'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Toggle Admin Confirmation Dialog */}
      <AlertDialog open={!!userToToggleAdmin} onOpenChange={(open) => !open && setUserToToggleAdmin(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {userToToggleAdmin?.makeAdmin ? 'Promover a Administrador?' : 'Remover Administrador?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {userToToggleAdmin?.makeAdmin ? (
                <>
                  Tem certeza que deseja promover este usuário a administrador?
                  <br />
                  <span className="font-medium text-foreground">
                    {userToToggleAdmin?.user.full_name || 'Sem nome'}
                  </span>
                  <br />
                  <span className="text-sm">
                    E-mail: {userToToggleAdmin?.user.email || 'Sem email'}
                  </span>
                  <br />
                  <span className="text-primary font-medium">
                    O usuário terá acesso total ao painel administrativo.
                  </span>
                </>
              ) : (
                <>
                  Tem certeza que deseja remover o privilégio de administrador deste usuário?
                  <br />
                  <span className="font-medium text-foreground">
                    {userToToggleAdmin?.user.full_name || 'Sem nome'}
                  </span>
                  <br />
                  <span className="text-sm">
                    E-mail: {userToToggleAdmin?.user.email || 'Sem email'}
                  </span>
                  <br />
                  <span className="text-yellow-500 font-medium">
                    O usuário perderá acesso ao painel administrativo.
                  </span>
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmToggleAdmin}
              className={userToToggleAdmin?.makeAdmin 
                ? "bg-primary text-primary-foreground hover:bg-primary/90" 
                : "bg-yellow-500 text-white hover:bg-yellow-600"
              }
              disabled={toggleAdminMutation.isPending}
            >
              {toggleAdminMutation.isPending 
                ? 'Processando...' 
                : userToToggleAdmin?.makeAdmin ? 'Promover' : 'Remover Admin'
              }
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
            <h1 className="text-2xl font-bold">
              {isMasterAdmin ? 'Pagamentos e Usuários' : 'Pagamentos'}
            </h1>
            <p className="text-muted-foreground">
              {isMasterAdmin 
                ? 'Gerencie pagamentos e usuários da plataforma' 
                : 'Gerencie pagamentos da sua loja'
              }
            </p>
          </div>
          <Button 
            variant="outline" 
            size="icon" 
            className="ml-auto" 
            onClick={() => {
              refetch();
              if (isMasterAdmin) refetchUsers();
            }}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {/* Tabs - Only show tabs if master admin */}
        {isMasterAdmin ? (
          <Tabs defaultValue="payments" value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="bg-secondary w-full md:w-auto grid grid-cols-2 md:flex">
              <TabsTrigger value="payments" className="data-[state=active]:bg-card gap-2">
                <CreditCard className="h-4 w-4" />
                <span>Pagamentos</span>
              </TabsTrigger>
              <TabsTrigger value="users" className="data-[state=active]:bg-card gap-2">
                <Users className="h-4 w-4" />
                <span>Usuários ({totalUsers})</span>
              </TabsTrigger>
            </TabsList>

            {/* Payments Tab */}
            <TabsContent value="payments" className="space-y-6">
              {renderPaymentsContent()}
            </TabsContent>

            {/* Users Tab */}
            <TabsContent value="users" className="space-y-6">
              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <Card className="bg-card border-border">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Users className="h-4 w-4" />
                      <span className="text-sm">Total de Usuários</span>
                    </div>
                    <p className="text-2xl font-bold">{totalUsers}</p>
                  </CardContent>
                </Card>
                <Card className="bg-card border-border">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-primary mb-1">
                      <User className="h-4 w-4" />
                      <span className="text-sm">Administradores</span>
                    </div>
                    <p className="text-2xl font-bold">{users?.filter(u => u.isAdmin).length || 0}</p>
                  </CardContent>
                </Card>
                <Card className="bg-card border-border">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <User className="h-4 w-4" />
                      <span className="text-sm">Clientes</span>
                    </div>
                    <p className="text-2xl font-bold">{users?.filter(u => !u.isAdmin).length || 0}</p>
                  </CardContent>
                </Card>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome ou email..."
                  className="pl-10 bg-secondary"
                  value={userSearchTerm}
                  onChange={(e) => setUserSearchTerm(e.target.value)}
                />
              </div>

              {/* Users List */}
              {usersLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : filteredUsers?.length === 0 ? (
                <Card className="bg-card border-border">
                  <CardContent className="p-8 text-center">
                    <p className="text-muted-foreground">Nenhum usuário encontrado</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {filteredUsers?.map((userProfile) => (
                    <Card key={userProfile.id} className="bg-card border-border hover:border-primary/50 transition-colors">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                          {/* Avatar */}
                          <div className="h-12 w-12 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                            <User className="h-6 w-6 text-muted-foreground" />
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="font-medium truncate">{userProfile.full_name || 'Sem nome'}</h3>
                              {userProfile.isAdmin && (
                                <Badge className="bg-primary/20 text-primary border-primary/30">Admin</Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Mail className="h-3 w-3" />
                                <span className="truncate">{userProfile.email || 'Sem email'}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                <span>
                                  {format(new Date(userProfile.created_at), "dd/MM/yyyy", { locale: ptBR })}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1">
                            {userProfile.user_id !== user?.id && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className={`h-8 w-8 ${userProfile.isAdmin 
                                  ? 'text-yellow-500 hover:text-yellow-600 hover:bg-yellow-500/10' 
                                  : 'text-primary hover:text-primary hover:bg-primary/10'
                                }`}
                                onClick={() => handleToggleAdminClick(userProfile)}
                                title={userProfile.isAdmin ? 'Remover admin' : 'Promover a admin'}
                              >
                                {userProfile.isAdmin ? <ShieldOff className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
                              </Button>
                            )}
                            {!userProfile.isAdmin && userProfile.user_id !== user?.id && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteUserClick(userProfile)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        ) : (
          // For non-master admins, show only payments without tabs
          <div className="space-y-6">
            {renderPaymentsContent()}
          </div>
        )}
      </main>
    </>
  );

  function renderPaymentsContent() {
    return (
      <>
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
                            {purchase.offer_name && (
                              <span className="ml-2 text-primary">({purchase.offer_name})</span>
                            )}
                          </p>
                        </div>
                        <div className="text-right flex items-start gap-2">
                          <div>
                            <p className="font-bold text-primary">{formatPrice(Number(purchase.total_price))}</p>
                            <div className="flex items-center gap-1">
                              {getStatusBadge(purchase.payment_status)}
                              {purchase.payment_status === 'approved' && !purchase.hasChat && (
                                <Badge className="bg-orange-500/20 text-orange-500 border-orange-500/30 text-xs">
                                  Sem chat
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col gap-1">
                            {/* Send Delivery Button */}
                            {purchase.payment_status === 'approved' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-green-500 hover:text-green-600 hover:bg-green-500/10"
                                onClick={() => handleSendDelivery(purchase, !purchase.hasChat)}
                                disabled={sendingDelivery === purchase.id}
                                title={purchase.hasChat ? "Reenviar entrega" : "Enviar entrega"}
                              >
                                {sendingDelivery === purchase.id ? (
                                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-500"></div>
                                ) : (
                                  <Send className="h-4 w-4" />
                                )}
                              </Button>
                            )}
                            {/* Refund Button - Only for approved payments with payment_id */}
                            {purchase.payment_status === 'approved' && purchase.payment_id && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-orange-500 hover:text-orange-600 hover:bg-orange-500/10"
                                onClick={() => handleRefundClick(purchase)}
                                title="Reembolsar"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeletePurchaseClick(purchase)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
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
      </>
    );
  }
};

export default AdminPurchases;
