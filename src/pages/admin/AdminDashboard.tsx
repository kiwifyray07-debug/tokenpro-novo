import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Plus, Users, ShoppingCart, TrendingUp, MessageSquare, CreditCard, Star, User, Link, Store, Copy, ExternalLink, Bell, BellOff, FolderKanban, Wallet, Tag, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAdminProducts } from '@/hooks/useProducts';
import { useAdminCategories } from '@/hooks/useCategories';
import { useMyStore } from '@/hooks/useStore';
import { useAuth } from '@/hooks/useAuth';
import { useOneSignal } from '@/hooks/useOneSignal';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import ProfileSettings from '@/components/ProfileSettings';
import AdminMfaDialog from '@/components/admin/AdminMfaDialog';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

// Master admin user ID
const MASTER_ADMIN_ID = '86497995-9c6f-40f1-b76e-eccb9b4fa29a';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: authLoading, user } = useAuth();
  const { data: products, isLoading } = useAdminProducts();
  const { data: adminCategories = [] } = useAdminCategories();
  const { data: myStore } = useMyStore();
  const { isSubscribed, requestPermission, forceResubscribe, diagnosticInfo } = useOneSignal();

  // Check if current user is the master admin
  const isMasterAdmin = user?.id === MASTER_ADMIN_ID;
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMfaOpen, setIsMfaOpen] = useState(false);
  const [isMfaEnabled, setIsMfaEnabled] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [showDiagnostic, setShowDiagnostic] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);

  useEffect(() => {
    const checkMfaStatus = async () => {
      if (!user) return;
      const { data } = await supabase.auth.mfa.listFactors();
      const hasVerified = (data?.totp || []).some((f) => f.status === 'verified');
      setIsMfaEnabled(hasVerified);
    };
    checkMfaStatus();
  }, [user]);

  const handleSendTestNotification = async () => {
    if (!user?.id) return;
    
    setIsSendingTest(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-push-notification', {
        body: {
          type: 'pix_generated',
          ownerId: user.id,
          data: {
            productName: 'Produto de Teste',
            buyerName: 'Cliente Teste',
            buyerEmail: 'teste@exemplo.com',
            amount: 100,
          },
        },
      });

      if (error) throw error;

      const anyData: any = data;
      console.log('Test notification response:', anyData);

      // If backend says it couldn't deliver (e.g., unsubscribed), surface it to the admin
      if (anyData?.success === false) {
        const msg =
          anyData?.warning ||
          (Array.isArray(anyData?.errors) ? anyData.errors.join(' | ') : null) ||
          'Não foi possível entregar a notificação (dispositivo não inscrito).';
        toast.error(msg);
        setShowDiagnostic(true);
        return;
      }

      toast.success('Notificação de teste enviada! Verifique seu dispositivo.');
    } catch (error) {
      console.error('Error sending test notification:', error);
      toast.error('Erro ao enviar notificação de teste. Verifique o console.');
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleEnableNotifications = async () => {
    setIsRequestingPermission(true);
    try {
      const success = await requestPermission();
      if (success) {
        toast.success('Notificações ativadas com sucesso!');
      } else {
        // iOS tip: push typically works only when installed to home screen
        const ua = window.navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/i.test(ua);
        const isStandalone =
          window.matchMedia?.('(display-mode: standalone)')?.matches ||
          (window.navigator as any)?.standalone === true;

        if (isIOS && !isStandalone) {
          toast.error('No iPhone, instale o app na Tela de Início (Compartilhar → Adicionar à Tela de Início) e ative de novo.');
        } else {
          toast.error('Não foi possível ativar. Verifique se as notificações estão permitidas para este site no navegador.');
        }
      }
    } catch (error) {
      toast.error('Erro ao ativar notificações');
    } finally {
      setIsRequestingPermission(false);
    }
  };

  const handleForceResubscribe = async () => {
    setIsRequestingPermission(true);
    try {
      const success = await forceResubscribe();
      if (success) {
        toast.success('Subscrição forçada com sucesso! Tente fazer uma nova compra.');
      } else {
        toast.error('Erro ao forçar subscrição');
      }
    } catch (error) {
      toast.error('Erro ao forçar subscrição');
    } finally {
      setIsRequestingPermission(false);
    }
  };

  // Fetch total users count (clientes que compraram dos produtos deste admin)
  const { data: usersCount } = useQuery({
    queryKey: ['admin-users-count', user?.id],
    queryFn: async () => {
      if (!user?.id) return 0;
      
      // Conta apenas compradores únicos das compras deste admin
      const { data, error } = await supabase
        .from('purchases')
        .select('user_id')
        .eq('owner_id', user.id);

      if (error) throw error;
      
      // Contar user_ids únicos
      const uniqueUsers = new Set(data?.map(p => p.user_id) || []);
      return uniqueUsers.size;
    },
    enabled: isAdmin && !!user?.id,
  });

  useEffect(() => {
    if (authLoading) return;
    
    if (!user) {
      navigate('/login', { replace: true });
    } else if (!isAdmin) {
      navigate('/', { replace: true });
    }
  }, [isAdmin, authLoading, user, navigate]);

  if (authLoading || isLoading) {
    return (
      <div className="container py-16 text-center">
        <div className="animate-pulse text-muted-foreground">Carregando...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  const totalProducts = products?.length || 0;
  const totalStock = products?.reduce((acc, p) => acc + p.stock, 0) || 0;
  const totalSold = products?.reduce((acc, p) => acc + p.sold, 0) || 0;

  const storeUrl = myStore ? `${window.location.origin}/loja/${myStore.slug}` : null;

  const copyStoreLink = () => {
    if (storeUrl) {
      navigator.clipboard.writeText(storeUrl);
      toast.success('Link copiado!');
    }
  };

  return (
    <main className="container py-6 md:py-8 px-3 md:px-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 md:mb-8">
        <div>
          <span className="text-[11px] font-display font-bold uppercase tracking-[0.16em] text-primary">
            Administração
          </span>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">Painel Admin</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie seus produtos, categorias e vendas</p>
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <Button
            variant="outline"
            className="rounded-xl border-white/10 bg-white/[0.03] hover:bg-white/[0.08] flex-1 sm:flex-none"
            onClick={() => navigate('/admin/categories')}
          >
            <FolderKanban className="h-4 w-4 mr-2 text-primary" />
            Categorias
          </Button>
          <Button className="btn-glow rounded-xl font-semibold flex-1 sm:flex-none" onClick={() => navigate('/admin/products/new')}>
            <Plus className="h-4 w-4 mr-2" />
            Novo Produto
          </Button>
        </div>
      </div>

      {/* Store Link Card */}
      {myStore && storeUrl && (
        <Card className="bg-gradient-to-r from-primary/10 to-accent/10 border-primary/30 mb-6">
          <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Store className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">{myStore.name}</h3>
                <p className="text-sm text-muted-foreground break-all">{storeUrl}</p>
              </div>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <Button variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={copyStoreLink}>
                <Copy className="h-4 w-4 mr-2" />
                Copiar Link
              </Button>
              <Button variant="outline" size="sm" className="flex-1 sm:flex-none" asChild>
                <a href={storeUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Abrir Loja
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total de Produtos
            </CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalProducts}</div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Estoque Total
            </CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStock}</div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Vendidos
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalSold}</div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border cursor-pointer card-hover" onClick={() => navigate('/admin/purchases')}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Clientes
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{usersCount ?? '-'}</div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 md:gap-4">
        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => navigate('/admin/products')}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center shrink-0">
              <Package className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="font-display font-semibold">Gerenciar Produtos</h3>
              <p className="text-sm text-muted-foreground">
                Adicione, edite ou remova produtos
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => navigate('/admin/categories')}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <FolderKanban className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-display font-semibold flex items-center gap-2">
                <span>Gerenciar Categorias</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/15 text-primary font-medium">
                  {adminCategories.length}
                </span>
              </h3>
              <p className="text-sm text-muted-foreground">
                Crie categorias e adicione produtos nelas
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => navigate('/admin/gateways')}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-teal-500/15 border border-teal-500/25 flex items-center justify-center shrink-0">
              <Wallet className="h-6 w-6 text-teal-400" />
            </div>
            <div>
              <h3 className="font-display font-semibold">Gateways & Pagamento</h3>
              <p className="text-sm text-muted-foreground">
                Configure Mercado Pago, Efí Bank, PIX e Cartão
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => navigate('/admin/coupons')}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-pink-500/15 border border-pink-500/25 flex items-center justify-center shrink-0">
              <Tag className="h-6 w-6 text-pink-400" />
            </div>
            <div>
              <h3 className="font-display font-semibold">Cupons de Desconto</h3>
              <p className="text-sm text-muted-foreground">
                Crie cupons em % ou R$ por produto ou loja
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => navigate('/admin/purchases')}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-green-500/15 border border-green-500/25 flex items-center justify-center shrink-0">
              <CreditCard className="h-6 w-6 text-green-400" />
            </div>
            <div>
              <h3 className="font-display font-semibold">{isMasterAdmin ? 'Pagamentos e Usuários' : 'Pagamentos'}</h3>
              <p className="text-sm text-muted-foreground">
                {isMasterAdmin ? 'Gerencie pagamentos e usuários' : 'Gerencie seus pagamentos'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => navigate('/admin/chats')}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center shrink-0">
              <MessageSquare className="h-6 w-6 text-cyan-400" />
            </div>
            <div>
              <h3 className="font-display font-semibold">Chats</h3>
              <p className="text-sm text-muted-foreground">
                Converse com compradores
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => navigate('/admin/reviews')}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
              <Star className="h-6 w-6 text-amber-400" />
            </div>
            <div>
              <h3 className="font-display font-semibold">Avaliações</h3>
              <p className="text-sm text-muted-foreground">
                Gerencie as avaliações
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => navigate('/admin/products/new')}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center shrink-0">
              <Plus className="h-6 w-6 text-blue-400" />
            </div>
            <div>
              <h3 className="font-display font-semibold">Adicionar Produto</h3>
              <p className="text-sm text-muted-foreground">
                Cadastre um novo produto
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="vault-card cursor-pointer card-hover"
          onClick={() => setIsProfileOpen(true)}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-purple-500/15 border border-purple-500/25 flex items-center justify-center shrink-0">
              <User className="h-6 w-6 text-purple-400" />
            </div>
            <div>
              <h3 className="font-display font-semibold">Meu Perfil</h3>
              <p className="text-sm text-muted-foreground">
                Altere sua foto, nome e senha
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className={`vault-card cursor-pointer card-hover ${isMfaEnabled ? 'border-emerald-500/40' : ''}`}
          onClick={() => setIsMfaOpen(true)}
        >
          <CardContent className="p-6 flex items-center gap-4">
            <div className={`h-12 w-12 rounded-xl border flex items-center justify-center shrink-0 ${
              isMfaEnabled
                ? 'bg-emerald-500/15 border-emerald-500/30'
                : 'bg-amber-500/15 border-amber-500/30'
            }`}>
              <ShieldCheck className={`h-6 w-6 ${isMfaEnabled ? 'text-emerald-400' : 'text-amber-400'}`} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-display font-semibold truncate">Autenticação 2FA</h3>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  isMfaEnabled
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                }`}>
                  {isMfaEnabled ? 'Ativo' : 'Desativado'}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                Google Authenticator para proteger o admin
              </p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className={`bg-card border-border ${isSubscribed ? 'border-green-500/50' : ''}`}
        >
          <CardContent className="p-6 flex flex-col gap-4">
            <div className="flex items-center gap-4 cursor-pointer card-hover" onClick={handleEnableNotifications}>
            <div className={`h-12 w-12 rounded-lg flex items-center justify-center ${isSubscribed ? 'bg-green-500/20' : 'bg-orange-500/20'}`}>
              {isSubscribed ? (
                <Bell className="h-6 w-6 text-green-500" />
              ) : (
                <BellOff className="h-6 w-6 text-orange-500" />
              )}
            </div>
            <div>
              <h3 className="font-semibold">
                {isSubscribed ? 'Notificações Ativas' : 'Ativar Notificações'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {isRequestingPermission 
                  ? 'Solicitando permissão...' 
                  : isSubscribed 
                    ? 'Você receberá alertas de vendas e mensagens' 
                    : 'Receba alertas de vendas e mensagens'}
              </p>
            </div>
            </div>
            {!isSubscribed && (
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowDiagnostic(true)}
                  className="flex-1"
                >
                  Diagnóstico
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={handleForceResubscribe}
                  disabled={isRequestingPermission}
                  className="flex-1"
                >
                  Forçar Re-inscrição
                </Button>
              </div>
            )}
            {isSubscribed && (
              <div className="space-y-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleSendTestNotification}
                  disabled={isSendingTest}
                  className="w-full"
                >
                  {isSendingTest ? 'Enviando...' : '🔔 Testar Notificação'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDiagnostic(true)}
                  className="w-full text-xs"
                >
                  🔍 Ver Diagnóstico
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Profile Modal */}
      <ProfileSettings isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />

      {/* 2FA Google Authenticator Modal */}
      <AdminMfaDialog
        open={isMfaOpen}
        onOpenChange={setIsMfaOpen}
        onStatusChange={setIsMfaEnabled}
      />

      {/* Diagnostic Modal */}
      <AlertDialog open={showDiagnostic} onOpenChange={setShowDiagnostic}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Diagnóstico de Notificações</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-left">
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-1">Permissão do Navegador:</p>
                  <p className="text-sm font-mono">
                    {diagnosticInfo.browserPermission}
                    {diagnosticInfo.browserPermission === 'granted' && ' ✓'}
                    {diagnosticInfo.browserPermission === 'denied' && ' ✗'}
                  </p>
                </div>

                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-1">Status OneSignal:</p>
                  <p className="text-sm font-mono">
                    {diagnosticInfo.oneSignalOptedIn === true && 'Inscrito ✓'}
                    {diagnosticInfo.oneSignalOptedIn === false && 'Não inscrito ✗'}
                    {diagnosticInfo.oneSignalOptedIn === undefined && 'Desconhecido'}
                  </p>
                </div>

                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-1">ID do Usuário OneSignal:</p>
                  <p className="text-sm font-mono break-all">
                    {diagnosticInfo.userId || 'Não registrado'}
                  </p>
                </div>

                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-1">ID do Dispositivo:</p>
                  <p className="text-sm font-mono break-all">
                    {diagnosticInfo.playerId || 'Não registrado'}
                  </p>
                </div>

                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-1">Service Worker:</p>
                  <p className="text-sm font-mono">
                    {diagnosticInfo.serviceWorkerState === 'active' && '✓ Ativo'}
                    {diagnosticInfo.serviceWorkerState === 'installing' && '⏳ Instalando...'}
                    {diagnosticInfo.serviceWorkerState === 'waiting' && '⏳ Aguardando...'}
                    {diagnosticInfo.serviceWorkerState === 'not-registered' && '✗ Não registrado'}
                    {diagnosticInfo.serviceWorkerState === 'not-supported' && '✗ Não suportado'}
                    {!diagnosticInfo.serviceWorkerState && 'Desconhecido'}
                  </p>
                </div>

                {diagnosticInfo.browserPermission === 'denied' && (
                  <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                    <p className="text-sm text-destructive font-medium">
                      ⚠️ As notificações estão bloqueadas no navegador.
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Você precisa permitir notificações nas configurações do navegador e recarregar a página.
                    </p>
                  </div>
                )}

                {diagnosticInfo.browserPermission === 'granted' && 
                 diagnosticInfo.oneSignalOptedIn === true && 
                 !diagnosticInfo.playerId && (
                  <div className="p-3 bg-warning/10 border border-warning/20 rounded-lg">
                    <p className="text-sm text-warning font-medium">
                      ⚠️ Permissão concedida mas dispositivo não registrado
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      O OneSignal está com problemas para registrar este dispositivo. 
                      Clique em "Forçar Re-inscrição" e aguarde 5 segundos.
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Se não funcionar, tente:
                    </p>
                    <ul className="text-xs text-muted-foreground mt-1 list-disc list-inside">
                      <li>Limpar os dados do site nas configurações do navegador</li>
                      <li>Recarregar a página</li>
                      <li>Clicar em "Ativar Notificações" novamente</li>
                    </ul>
                  </div>
                )}

                {diagnosticInfo.browserPermission === 'granted' && diagnosticInfo.oneSignalOptedIn === false && (
                  <div className="p-3 bg-warning/10 border border-warning/20 rounded-lg">
                    <p className="text-sm text-warning font-medium">
                      ⚠️ Navegador permite, mas OneSignal não está inscrito.
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Clique em "Forçar Re-inscrição" para tentar corrigir.
                    </p>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Fechar</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
};

export default AdminDashboard;
