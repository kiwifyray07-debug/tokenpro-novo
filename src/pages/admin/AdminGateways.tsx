import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CreditCard,
  ShieldCheck,
  Upload,
  CheckCircle2,
  Eye,
  EyeOff,
  Copy,
  RefreshCw,
  Webhook,
  FileKey2,
  Trash2,
  Zap,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import PixLogo from '@/components/PixLogo';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  useAdminPaymentGateways,
  useSavePaymentGateway,
  useAdminPaymentSettings,
  useSavePaymentSettings,
  parseP12Certificate,
  GatewayProvider,
  GatewayEnvironment,
} from '@/hooks/usePaymentGateways';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';

const AdminGateways = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: authLoading, user } = useAuth();

  const { data: gateways = [], isLoading: gatewaysLoading } = useAdminPaymentGateways();
  const { data: paymentSettings, isLoading: settingsLoading } = useAdminPaymentSettings();
  const saveGateway = useSavePaymentGateway();
  const saveSettings = useSavePaymentSettings();

  // Payment methods state
  const [pixEnabled, setPixEnabled] = useState(true);
  const [pixGateway, setPixGateway] = useState<GatewayProvider>('mercadopago');
  const [cardEnabled, setCardEnabled] = useState(false);
  const [cardGateway, setCardGateway] = useState<GatewayProvider>('mercadopago');

  // Mercado Pago state
  const [mpEnabled, setMpEnabled] = useState(false);
  const [mpEnv, setMpEnv] = useState<GatewayEnvironment>('production');
  const [mpAccessToken, setMpAccessToken] = useState('');
  const [mpPublicKey, setMpPublicKey] = useState('');
  const [showMpToken, setShowMpToken] = useState(false);

  // Efí Bank (Efí Pay) state
  const [efiEnabled, setEfiEnabled] = useState(false);
  const [efiEnv, setEfiEnv] = useState<GatewayEnvironment>('production');
  const [efiClientId, setEfiClientId] = useState('');
  const [efiClientSecret, setEfiClientSecret] = useState('');
  const [efiPixKey, setEfiPixKey] = useState('');
  const [efiP12Password, setEfiP12Password] = useState('');
  const [efiP12Filename, setEfiP12Filename] = useState('');
  const [efiP12ValidTo, setEfiP12ValidTo] = useState('');
  const [efiCertPem, setEfiCertPem] = useState('');
  const [efiKeyPem, setEfiKeyPem] = useState('');
  const [showEfiSecret, setShowEfiSecret] = useState(false);
  const [parsingP12, setParsingP12] = useState(false);

  // Test & Webhook actions
  const [testingProvider, setTestingProvider] = useState<GatewayProvider | null>(null);
  const [registeringWebhook, setRegisteringWebhook] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login', { replace: true });
    } else if (!isAdmin) {
      navigate('/', { replace: true });
    }
  }, [isAdmin, authLoading, user, navigate]);

  // Hydrate payment methods settings
  useEffect(() => {
    if (!paymentSettings) return;
    setPixEnabled(paymentSettings.pix_enabled);
    setPixGateway(paymentSettings.pix_gateway || 'mercadopago');
    setCardEnabled(paymentSettings.card_enabled);
    setCardGateway(paymentSettings.card_gateway || 'mercadopago');
  }, [paymentSettings]);

  // Hydrate gateways
  useEffect(() => {
    const mp = gateways.find((g) => g.provider === 'mercadopago');
    if (mp) {
      setMpEnabled(mp.is_enabled);
      setMpEnv(mp.environment || 'production');
      setMpAccessToken(mp.credentials?.access_token || '');
      setMpPublicKey(mp.credentials?.public_key || '');
    }

    const efi = gateways.find((g) => g.provider === 'efi');
    if (efi) {
      setEfiEnabled(efi.is_enabled);
      setEfiEnv(efi.environment || 'production');
      setEfiClientId(efi.credentials?.client_id || '');
      setEfiClientSecret(efi.credentials?.client_secret || '');
      setEfiPixKey(efi.credentials?.pix_key || '');
      setEfiP12Filename(efi.credentials?.p12_filename || '');
      setEfiP12ValidTo(efi.credentials?.p12_valid_to || '');
      setEfiCertPem(efi.credentials?.cert_pem || '');
      setEfiKeyPem(efi.credentials?.key_pem || '');
    }
  }, [gateways]);

  const handleP12Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsingP12(true);
    try {
      const parsed = await parseP12Certificate(file, efiP12Password);
      setEfiCertPem(parsed.certPem);
      setEfiKeyPem(parsed.keyPem);
      setEfiP12Filename(parsed.filename);
      setEfiP12ValidTo(parsed.validTo || '');
      toast.success(
        `Certificado "${parsed.filename}" lido com sucesso! Clique em "Salvar Efí Bank" para aplicar.`
      );
    } catch (err: any) {
      toast.error(err.message || 'Erro ao ler o certificado .p12');
    } finally {
      setParsingP12(false);
      e.target.value = '';
    }
  };

  const handleSavePaymentMethods = async () => {
    if (!pixEnabled && !cardEnabled) {
      toast.warning('Atenção: nenhuma forma de pagamento está ativa no checkout.');
    }
    await saveSettings.mutateAsync({
      pix_enabled: pixEnabled,
      pix_gateway: pixGateway,
      card_enabled: cardEnabled,
      card_gateway: cardGateway,
    });
  };

  const handleSaveMercadoPago = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveGateway.mutateAsync({
      provider: 'mercadopago',
      display_name: 'Mercado Pago',
      is_enabled: mpEnabled,
      environment: mpEnv,
      credentials: {
        access_token: mpAccessToken.trim(),
        public_key: mpPublicKey.trim(),
      },
    });
  };

  const handleSaveEfi = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveGateway.mutateAsync({
      provider: 'efi',
      display_name: 'Efí Bank (Efí Pay)',
      is_enabled: efiEnabled,
      environment: efiEnv,
      credentials: {
        client_id: efiClientId.trim(),
        client_secret: efiClientSecret.trim(),
        pix_key: efiPixKey.trim(),
        p12_filename: efiP12Filename,
        p12_valid_to: efiP12ValidTo,
        cert_pem: efiCertPem,
        key_pem: efiKeyPem,
      },
    });
  };

  const handleTestConnection = async (provider: GatewayProvider) => {
    setTestingProvider(provider);
    try {
      const { data, error } = await supabase.functions.invoke('manage-gateway', {
        body: { action: 'test', provider },
      });
      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error || 'Falha na conexão');
      toast.success(data.message || 'Conexão validada com sucesso!');
    } catch (err: any) {
      toast.error(err.message || 'Erro ao testar conexão com o gateway');
    } finally {
      setTestingProvider(null);
    }
  };

  const handleRegisterEfiWebhook = async () => {
    setRegisteringWebhook(true);
    try {
      const { data, error } = await supabase.functions.invoke('manage-gateway', {
        body: { action: 'register_efi_webhook', provider: 'efi' },
      });
      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error || 'Falha ao registrar webhook');
      toast.success(data.message || 'Webhook PIX registrado na Efí Bank com sucesso!');
    } catch (err: any) {
      toast.error(err.message || 'Erro ao registrar webhook na Efí');
    } finally {
      setRegisteringWebhook(false);
    }
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copiada!`);
  };

  const mpWebhookUrl = `${SUPABASE_URL}/functions/v1/mercadopago-webhook?owner_id=${user?.id || ''}`;
  const efiWebhookUrl = `${SUPABASE_URL}/functions/v1/efi-webhook?owner_id=${user?.id || ''}`;

  const mpConfigured = !!mpAccessToken.trim();
  const efiConfigured = Boolean(
    efiClientId.trim() && efiClientSecret.trim() && efiPixKey.trim() && efiCertPem && efiKeyPem
  );

  if (authLoading || gatewaysLoading || settingsLoading) {
    return (
      <div className="container py-16 text-center">
        <div className="animate-pulse text-muted-foreground">Carregando gateways...</div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <main className="container py-6 md:py-8 px-3 md:px-4 max-w-5xl space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-10 w-10 rounded-xl border-white/10 bg-white/[0.03] hover:bg-white/[0.08]"
          onClick={() => navigate('/admin')}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <span className="text-[11px] font-display font-bold uppercase tracking-[0.16em] text-primary">
            Pagamentos & Integrações
          </span>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
            Gateways e Formas de Pagamento
          </h1>
          <p className="text-sm text-muted-foreground">
            Escolha quais métodos aceitar (PIX e Cartão), qual gateway usar em cada um e configure suas chaves
          </p>
        </div>
      </div>

      {/* SECTION 1: Payment Methods & Routing */}
      <section className="vault-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              Formas de Pagamento no Checkout
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Ative só PIX, só Cartão ou os dois juntos, e defina qual gateway processa cada forma
            </p>
          </div>
          <Button
            type="button"
            className="btn-glow rounded-xl font-semibold"
            onClick={handleSavePaymentMethods}
            disabled={saveSettings.isPending}
          >
            {saveSettings.isPending ? 'Salvando...' : 'Salvar Formas de Pagamento'}
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* PIX Method Card */}
          <div
            className={`rounded-xl border p-4 sm:p-5 space-y-4 transition-all ${
              pixEnabled
                ? 'bg-primary/[0.06] border-primary/35'
                : 'bg-white/[0.02] border-white/[0.07] opacity-80'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-[#32BCAD]/15 border border-[#32BCAD]/30 flex items-center justify-center">
                  <PixLogo size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-base">PIX</h3>
                    <Badge
                      variant="outline"
                      className={
                        pixEnabled
                          ? 'border-primary/40 bg-primary/15 text-emerald-300 text-[10px]'
                          : 'border-white/15 text-muted-foreground text-[10px]'
                      }
                    >
                      {pixEnabled ? 'Ativo' : 'Desativado'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    QR Code instantâneo + entrega automática
                  </p>
                </div>
              </div>
              <Switch checked={pixEnabled} onCheckedChange={setPixEnabled} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Gateway responsável pelo PIX</Label>
              <Select
                value={pixGateway}
                onValueChange={(v) => setPixGateway(v as GatewayProvider)}
                disabled={!pixEnabled}
              >
                <SelectTrigger className="bg-secondary/70 border-white/10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mercadopago">
                    Mercado Pago {mpConfigured ? '✅' : '(não configurado)'}
                  </SelectItem>
                  <SelectItem value="efi">
                    Efí Bank (Efí Pay) {efiConfigured ? '✅' : '(não configurado)'}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Credit Card Method Card */}
          <div
            className={`rounded-xl border p-4 sm:p-5 space-y-4 transition-all ${
              cardEnabled
                ? 'bg-primary/[0.06] border-primary/35'
                : 'bg-white/[0.02] border-white/[0.07] opacity-80'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center">
                  <CreditCard className="h-5 w-5 text-blue-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-base">Cartão de Crédito</h3>
                    <Badge
                      variant="outline"
                      className={
                        cardEnabled
                          ? 'border-primary/40 bg-primary/15 text-emerald-300 text-[10px]'
                          : 'border-white/15 text-muted-foreground text-[10px]'
                      }
                    >
                      {cardEnabled ? 'Ativo' : 'Desativado'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Checkout seguro com cartão via gateway escolhido
                  </p>
                </div>
              </div>
              <Switch checked={cardEnabled} onCheckedChange={setCardEnabled} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Gateway responsável pelo Cartão
              </Label>
              <Select
                value={cardGateway}
                onValueChange={(v) => setCardGateway(v as GatewayProvider)}
                disabled={!cardEnabled}
              >
                <SelectTrigger className="bg-secondary/70 border-white/10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mercadopago">
                    Mercado Pago (Checkout Pro) {mpConfigured ? '✅' : '(não configurado)'}
                  </SelectItem>
                  <SelectItem value="efi">
                    Efí Bank (Link Cartão) {efiClientId && efiClientSecret ? '✅' : '(não configurado)'}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Gateway Credentials */}
      <section className="vault-card p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Credenciais dos Gateways
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Suas chaves ficam protegidas no banco com acesso restrito exclusivamente à sua conta admin
            </p>
          </div>
        </div>

        <Tabs defaultValue="mercadopago" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl h-auto">
            <TabsTrigger
              value="mercadopago"
              className="rounded-lg py-2.5 font-display font-semibold text-xs sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Mercado Pago {mpConfigured ? '• Configurado' : ''}
            </TabsTrigger>
            <TabsTrigger
              value="efi"
              className="rounded-lg py-2.5 font-display font-semibold text-xs sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Efí Bank (Efí Pay) {efiConfigured ? '• Configurado' : ''}
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: MERCADO PAGO */}
          <TabsContent value="mercadopago" className="pt-5">
            <form onSubmit={handleSaveMercadoPago} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div>
                  <p className="font-semibold text-sm">Ativar Mercado Pago</p>
                  <p className="text-xs text-muted-foreground">
                    Suporta PIX instantâneo e Cartão de Crédito (Checkout Pro)
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Select
                    value={mpEnv}
                    onValueChange={(v) => setMpEnv(v as GatewayEnvironment)}
                  >
                    <SelectTrigger className="w-36 h-9 bg-secondary/70 border-white/10 rounded-lg text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="production">Produção</SelectItem>
                      <SelectItem value="sandbox">Sandbox (Teste)</SelectItem>
                    </SelectContent>
                  </Select>
                  <Switch checked={mpEnabled} onCheckedChange={setMpEnabled} />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="mp-token">Access Token *</Label>
                  <div className="relative">
                    <Input
                      id="mp-token"
                      type={showMpToken ? 'text' : 'password'}
                      value={mpAccessToken}
                      onChange={(e) => setMpAccessToken(e.target.value)}
                      placeholder="APP_USR-0000000000000000-..."
                      className="bg-secondary/70 border-white/10 pr-10 font-mono text-xs sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowMpToken(!showMpToken)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showMpToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Encontre em <strong>Mercado Pago Developers → Suas integrações → Credenciais de produção</strong>.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="mp-public-key">Public Key (opcional)</Label>
                  <Input
                    id="mp-public-key"
                    type="text"
                    value={mpPublicKey}
                    onChange={(e) => setMpPublicKey(e.target.value)}
                    placeholder="APP_USR-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    className="bg-secondary/70 border-white/10 font-mono text-xs sm:text-sm"
                  />
                </div>

                {/* Webhook Info */}
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold flex items-center gap-1.5 text-emerald-300">
                      <Webhook className="h-3.5 w-3.5" />
                      URL de Webhook (enviada automaticamente em cada cobrança)
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => copyText(mpWebhookUrl, 'URL do Webhook Mercado Pago')}
                    >
                      <Copy className="h-3.5 w-3.5 mr-1" />
                      Copiar
                    </Button>
                  </div>
                  <code className="block text-[11px] text-muted-foreground break-all bg-black/30 rounded-lg px-3 py-2 border border-white/[0.05]">
                    {mpWebhookUrl}
                  </code>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl border-white/10"
                  disabled={!mpConfigured || testingProvider === 'mercadopago'}
                  onClick={() => handleTestConnection('mercadopago')}
                >
                  <RefreshCw
                    className={`h-4 w-4 mr-2 ${
                      testingProvider === 'mercadopago' ? 'animate-spin' : ''
                    }`}
                  />
                  Testar Conexão
                </Button>
                <Button
                  type="submit"
                  className="btn-glow rounded-xl font-semibold"
                  disabled={saveGateway.isPending}
                >
                  Salvar Mercado Pago
                </Button>
              </div>
            </form>
          </TabsContent>

          {/* TAB 2: EFÍ BANK (EFÍ PAY / GERENCIANET) */}
          <TabsContent value="efi" className="pt-5">
            <form onSubmit={handleSaveEfi} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div>
                  <p className="font-semibold text-sm">Ativar Efí Bank (Efí Pay)</p>
                  <p className="text-xs text-muted-foreground">
                    PIX via mTLS (certificado .p12) e Cartão de Crédito via Link de Pagamento Efí
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Select
                    value={efiEnv}
                    onValueChange={(v) => setEfiEnv(v as GatewayEnvironment)}
                  >
                    <SelectTrigger className="w-40 h-9 bg-secondary/70 border-white/10 rounded-lg text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="production">Produção</SelectItem>
                      <SelectItem value="sandbox">Homologação (Teste)</SelectItem>
                    </SelectContent>
                  </Select>
                  <Switch checked={efiEnabled} onCheckedChange={setEfiEnabled} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="efi-client-id">Client ID *</Label>
                  <Input
                    id="efi-client-id"
                    value={efiClientId}
                    onChange={(e) => setEfiClientId(e.target.value)}
                    placeholder="Client_Id_..."
                    className="bg-secondary/70 border-white/10 font-mono text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="efi-client-secret">Client Secret *</Label>
                  <div className="relative">
                    <Input
                      id="efi-client-secret"
                      type={showEfiSecret ? 'text' : 'password'}
                      value={efiClientSecret}
                      onChange={(e) => setEfiClientSecret(e.target.value)}
                      placeholder="Client_Secret_..."
                      className="bg-secondary/70 border-white/10 pr-10 font-mono text-xs sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEfiSecret(!showEfiSecret)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showEfiSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="efi-pix-key">Chave PIX cadastrada na Efí *</Label>
                <Input
                  id="efi-pix-key"
                  value={efiPixKey}
                  onChange={(e) => setEfiPixKey(e.target.value)}
                  placeholder="Chave aleatória, e-mail, CPF/CNPJ ou telefone cadastrado na Efí"
                  className="bg-secondary/70 border-white/10 text-sm"
                />
              </div>

              {/* Certificate .p12 Upload Box */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center shrink-0">
                      <FileKey2 className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-display font-semibold text-sm">
                        Certificado Digital Efí (.p12 / .pfx)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        O arquivo .p12 é convertido automaticamente para PEM no navegador (obrigatório para PIX na Efí)
                      </p>
                    </div>
                  </div>
                  {efiCertPem && efiKeyPem && (
                    <Badge className="bg-primary/15 text-emerald-300 border border-primary/30 gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Certificado pronto
                    </Badge>
                  )}
                </div>

                {efiCertPem && efiKeyPem ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-primary/10 border border-primary/25 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-emerald-200 truncate">
                        {efiP12Filename || 'certificado-efi.p12'}
                      </p>
                      <p className="text-xs text-emerald-300/75">
                        Certificado + chave privada extraídos com sucesso
                        {efiP12ValidTo ? ` • Válido até ${efiP12ValidTo}` : ''}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive shrink-0"
                      onClick={() => {
                        setEfiCertPem('');
                        setEfiKeyPem('');
                        setEfiP12Filename('');
                        setEfiP12ValidTo('');
                      }}
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Remover
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="max-w-xs space-y-1">
                      <Label htmlFor="efi-p12-pass" className="text-xs text-muted-foreground">
                        Senha do certificado (deixe vazio se não tiver)
                      </Label>
                      <Input
                        id="efi-p12-pass"
                        type="password"
                        value={efiP12Password}
                        onChange={(e) => setEfiP12Password(e.target.value)}
                        placeholder="Geralmente vazio na Efí"
                        className="h-9 bg-secondary/70 border-white/10 text-xs"
                      />
                    </div>

                    <label className="flex flex-col items-center justify-center w-full py-7 px-4 border-2 border-dashed border-white/15 rounded-xl cursor-pointer hover:border-primary/50 hover:bg-primary/[0.04] transition-all">
                      <Upload className="h-7 w-7 text-primary mb-2" />
                      <span className="text-sm font-medium text-foreground">
                        {parsingP12
                          ? 'Lendo certificado .p12...'
                          : 'Clique para enviar o certificado .p12 da Efí Bank'}
                      </span>
                      <span className="text-xs text-muted-foreground mt-1">
                        Aceita .p12, .pfx ou .pem (API → Meus Certificados no painel Efí)
                      </span>
                      <input
                        type="file"
                        accept=".p12,.pfx,.pem"
                        onChange={handleP12Upload}
                        disabled={parsingP12}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Efí Webhook Box + 1-Click Register */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold flex items-center gap-1.5 text-emerald-300">
                    <Webhook className="h-3.5 w-3.5" />
                    Webhook PIX da Efí Bank
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => copyText(efiWebhookUrl, 'URL do Webhook Efí')}
                    >
                      <Copy className="h-3.5 w-3.5 mr-1" />
                      Copiar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs border-primary/35 bg-primary/10 text-emerald-300 hover:bg-primary/20"
                      disabled={!efiConfigured || registeringWebhook}
                      onClick={handleRegisterEfiWebhook}
                    >
                      <Webhook className="h-3.5 w-3.5 mr-1.5" />
                      {registeringWebhook ? 'Registrando...' : 'Registrar Webhook na Efí'}
                    </Button>
                  </div>
                </div>
                <code className="block text-[11px] text-muted-foreground break-all bg-black/30 rounded-lg px-3 py-2 border border-white/[0.05]">
                  {efiWebhookUrl}
                </code>
                <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>
                    Salve as credenciais primeiro e depois clique em <strong>Registrar Webhook na Efí</strong> para receber aprovações automáticas no PIX.
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl border-white/10"
                  disabled={!efiConfigured || testingProvider === 'efi'}
                  onClick={() => handleTestConnection('efi')}
                >
                  <RefreshCw
                    className={`h-4 w-4 mr-2 ${testingProvider === 'efi' ? 'animate-spin' : ''}`}
                  />
                  Testar Conexão (mTLS)
                </Button>
                <Button
                  type="submit"
                  className="btn-glow rounded-xl font-semibold"
                  disabled={saveGateway.isPending}
                >
                  Salvar Efí Bank
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </section>
    </main>
  );
};

export default AdminGateways;
