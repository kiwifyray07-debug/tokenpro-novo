import { useNavigate, useLocation } from 'react-router-dom';
import { Trash2, Zap, Minus, Plus, Tag, X, Check, CreditCard, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/hooks/useAuth';
import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import PixLogo from '@/components/PixLogo';
import PixPaymentModal from '@/components/PixPaymentModal';
import CheckoutRegisterDialog from '@/components/CheckoutRegisterDialog';
import { useValidateCoupon, Coupon } from '@/hooks/useCoupons';
import { useStorePaymentMethods } from '@/hooks/usePaymentGateways';
import { supabase } from '@/integrations/supabase/client';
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

interface CartLocationState {
  prefillName?: string;
  prefillEmail?: string;
  acceptedTerms?: boolean;
}

const CHECKOUT_DRAFT_KEY = 'checkout_draft_v1';

const Cart = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { items, removeFromCart, updateQuantity, totalPrice, clearCart } = useCart();

  // Get prefilled data from location state (when returning from register)
  const locationState = location.state as CartLocationState | null;

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(locationState?.acceptedTerms || false);
  const [showCouponInput, setShowCouponInput] = useState(false);
  const [productToRemove, setProductToRemove] = useState<string | null>(null);
  const [productNameToRemove, setProductNameToRemove] = useState('');
  const [customerName, setCustomerName] = useState(locationState?.prefillName || '');
  const [customerEmail, setCustomerEmail] = useState(locationState?.prefillEmail || '');

  // Auth-in-checkout flow
  const [showRegisterDialog, setShowRegisterDialog] = useState(false);
  const [pendingCheckoutAfterRegister, setPendingCheckoutAfterRegister] = useState(false);

  // Payment states
  const { data: paymentMethods } = useStorePaymentMethods(items[0]?.product.id);
  const pixEnabled = paymentMethods?.pix_enabled ?? true;
  const cardEnabled = paymentMethods?.card_enabled ?? false;
  const [selectedMethod, setSelectedMethod] = useState<'pix' | 'card'>('pix');
  const [cardRedirectLoading, setCardRedirectLoading] = useState(false);

  useEffect(() => {
    if (selectedMethod === 'pix' && !pixEnabled && cardEnabled) {
      setSelectedMethod('card');
    } else if (selectedMethod === 'card' && !cardEnabled && pixEnabled) {
      setSelectedMethod('pix');
    }
  }, [pixEnabled, cardEnabled, selectedMethod]);

  const [showPixModal, setShowPixModal] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentData, setPaymentData] = useState<{
    payment_id: string;
    status: string;
    qr_code: string;
    qr_code_base64: string;
    ticket_url: string;
    expiration_date: string;
    purchase_ids?: string[];
  } | null>(null);

  // Clear location state after reading to prevent stale data on refresh
  // IMPORTANT: Use React Router's navigate instead of window.history.replaceState
  // to avoid breaking the router's internal state tracking
  const didClearLocationStateRef = useRef(false);
  useEffect(() => {
    if (!locationState) return;
    // Avoid double-navigation in dev (React.StrictMode mounts effects twice)
    if (didClearLocationStateRef.current) return;
    didClearLocationStateRef.current = true;
      navigate(location.pathname + location.search, { replace: true, state: null });
  }, [locationState, navigate, location.pathname, location.search]);

  // Load/restore draft checkout fields (name/email/terms) so refresh doesn't wipe them
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { name?: string; email?: string; acceptTerms?: boolean };

      // Don't override values coming from navigation state
      if (!locationState?.prefillName) setCustomerName((prev) => prev || (parsed.name ?? ''));
      if (!locationState?.prefillEmail) setCustomerEmail((prev) => prev || (parsed.email ?? ''));
      if (locationState?.acceptedTerms === undefined) setAcceptTerms((prev) => prev || !!parsed.acceptTerms);
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist draft on every change
  useEffect(() => {
    try {
      localStorage.setItem(
        CHECKOUT_DRAFT_KEY,
        JSON.stringify({ name: customerName, email: customerEmail, acceptTerms })
      );
    } catch {
      // ignore
    }
  }, [customerName, customerEmail, acceptTerms]);
  const validateCoupon = useValidateCoupon();

  const formatPrice = (price: number) => {
    return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  // Calculate discount
  const calculateDiscount = () => {
    if (!appliedCoupon) return 0;
    
    if (appliedCoupon.discount_type === 'percent') {
      return totalPrice * (appliedCoupon.discount_value / 100);
    } else {
      return Math.min(appliedCoupon.discount_value, totalPrice);
    }
  };

  const discount = calculateDiscount();
  const finalPrice = totalPrice - discount;

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error('Digite um código de cupom');
      return;
    }

    try {
      const productIds = items.map(item => item.product.id);
      const coupon = await validateCoupon.mutateAsync({ 
        code: couponCode, 
        productIds 
      });
      setAppliedCoupon(coupon);
      setShowCouponInput(false);
      toast.success(`Cupom "${coupon.code}" aplicado!`);
    } catch (error: any) {
      toast.error(error.message || 'Cupom inválido');
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    toast.info('Cupom removido');
  };

  const handleRemoveRequest = (productKey: string, productName: string) => {
    setProductToRemove(productKey);
    setProductNameToRemove(productName);
  };

  const getProductKey = (product: { id: string; name: string }) => {
    return `${product.id}-${product.name}`;
  };

  const confirmRemove = () => {
    if (productToRemove) {
      removeFromCart(productToRemove);
      toast.success('Produto removido do carrinho');
    }
    setProductToRemove(null);
    setProductNameToRemove('');
  };

  const startPixPayment = useCallback(async (overrideUserId?: string) => {
    const activeUserId = overrideUserId || user?.id;
    if (!activeUserId) return;

    setPaymentLoading(true);
    setPaymentError(null);
    setPaymentData(null);
    setShowPixModal(true);

    try {
      // Use the explicit offerName field from the product
      const itemsWithOffer = items.map(({ product, quantity }) => ({
        id: product.id,
        name: product.name,
        quantity,
        price: product.price,
        image: product.image,
        offer_name: product.offerName || null,
      }));

      const { data, error } = await supabase.functions.invoke('create-pix-payment', {
        body: {
          amount: finalPrice,
          description: `Compra na Token Pro - ${items.length} item(s)`,
          email: customerEmail.trim(),
          name: customerName.trim(),
          userId: activeUserId,
          items: itemsWithOffer,
        },
      });

      if (error) {
        throw new Error(error.message || 'Erro ao criar pagamento');
      }

      if (!data.success) {
        throw new Error(data.error || 'Erro ao criar pagamento');
      }

      setPaymentData(data);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao criar pagamento';
      setPaymentError(errorMessage);
      console.error('Payment error:', error);
    } finally {
      setPaymentLoading(false);
    }
  }, [user, finalPrice, items, customerEmail, customerName]);

  const startCardPayment = useCallback(async (overrideUserId?: string) => {
    const activeUserId = overrideUserId || user?.id;
    if (!activeUserId) return;
    setCardRedirectLoading(true);
    try {
      const itemsWithOffer = items.map(({ product, quantity }) => ({
        id: product.id,
        name: product.name,
        quantity,
        price: product.price,
        image: product.image,
        offer_name: product.offerName || null,
      }));

      const { data, error } = await supabase.functions.invoke('create-card-payment', {
        body: {
          amount: finalPrice,
          description: `Compra na Token Pro - ${items.length} item(s)`,
          email: customerEmail.trim(),
          name: customerName.trim(),
          userId: activeUserId,
          items: itemsWithOffer,
        },
      });

      if (error) throw new Error(error.message || 'Erro ao iniciar pagamento com cartão');
      if (!data?.success || !data?.checkout_url) {
        throw new Error(data?.error || 'Não foi possível gerar o checkout do cartão');
      }

      toast.success('Redirecionando para o pagamento seguro...');
      window.location.href = data.checkout_url;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Erro ao criar pagamento com cartão';
      toast.error(msg);
      console.error('Card payment error:', error);
    } finally {
      setCardRedirectLoading(false);
    }
  }, [user, finalPrice, items, customerEmail, customerName]);

  const startSelectedPayment = useCallback(async (overrideUserId?: string) => {
    if (selectedMethod === 'card') {
      await startCardPayment(overrideUserId);
    } else {
      await startPixPayment(overrideUserId);
    }
  }, [selectedMethod, startCardPayment, startPixPayment]);

  const handleCheckout = async () => {
    if (!pixEnabled && !cardEnabled) {
      toast.error('Nenhuma forma de pagamento está disponível no momento');
      return;
    }
    if (!acceptTerms) {
      toast.error('Você precisa aceitar os termos de serviço');
      return;
    }
    if (items.length === 0) {
      toast.error('Seu carrinho está vazio');
      return;
    }
    if (!customerName.trim()) {
      toast.error('Por favor, informe seu nome');
      return;
    }
    if (!customerEmail.trim() || !customerEmail.includes('@')) {
      toast.error('Por favor, informe um e-mail válido');
      return;
    }

    // If user is not logged in, open the in-checkout register dialog (no navigation)
    if (!user) {
      toast.info('Crie sua conta para finalizar a compra');
      setShowRegisterDialog(true);
      setPendingCheckoutAfterRegister(true);
      return;
    }

    await startSelectedPayment();
  };

  const handleClosePixModal = () => {
    setShowPixModal(false);
    setPaymentData(null);
    setPaymentError(null);
  };

  // After registering (user becomes available), continue the checkout automatically.
  // Use a small async boundary to avoid nested-dialog (overlay) glitches.
  useEffect(() => {
    if (!user) return;
    if (!pendingCheckoutAfterRegister) return;

    setPendingCheckoutAfterRegister(false);
    setShowRegisterDialog(false);

    const t = window.setTimeout(() => {
      startSelectedPayment();
    }, 0);

    return () => window.clearTimeout(t);
  }, [user, pendingCheckoutAfterRegister, startSelectedPayment]);

  if (items.length === 0) {
    return (
      <main className="container py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">Seu carrinho está vazio</h1>
        <p className="text-muted-foreground mb-6">Adicione produtos para continuar</p>
        <Button onClick={() => navigate('/')}>Ver produtos</Button>
      </main>
    );
  }

  return (
    <>
      {/* Confirmation Dialog */}
      <AlertDialog open={!!productToRemove} onOpenChange={(open) => !open && setProductToRemove(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover "{productNameToRemove}" do carrinho?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <main className="container py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Carrinhos de compras</h1>
        <p className="text-muted-foreground">
          Nesta página, você encontra os produtos adicionados ao seu carrinho.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payment Info */}
        <Card className="lg:col-span-1 bg-card border-border h-fit">
          <CardContent className="p-6 space-y-6">
            <h2 className="font-semibold">Informações de pagamento</h2>
            
            {/* Payment Method Selector */}
            <div className="space-y-2.5">
              <label className="text-xs font-display font-semibold uppercase tracking-wider text-muted-foreground block">
                Forma de pagamento
              </label>

              {!pixEnabled && !cardEnabled ? (
                <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>Nenhuma forma de pagamento ativa no momento.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {pixEnabled && (
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('pix')}
                      className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                        selectedMethod === 'pix'
                          ? 'bg-primary/12 border-primary shadow-[0_0_18px_-6px_rgba(34,197,94,0.5)]'
                          : 'bg-white/[0.02] border-white/[0.08] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div
                        className={`h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          selectedMethod === 'pix' ? 'border-primary' : 'border-white/25'
                        }`}
                      >
                        {selectedMethod === 'pix' && (
                          <div className="h-2.5 w-2.5 rounded-full bg-primary" />
                        )}
                      </div>
                      <PixLogo size={26} />
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-sm block">PIX</span>
                        <span className="text-[11px] text-emerald-400">
                          Aprovação imediata • Entrega na hora
                        </span>
                      </div>
                    </button>
                  )}

                  {cardEnabled && (
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('card')}
                      className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                        selectedMethod === 'card'
                          ? 'bg-primary/12 border-primary shadow-[0_0_18px_-6px_rgba(34,197,94,0.5)]'
                          : 'bg-white/[0.02] border-white/[0.08] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div
                        className={`h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          selectedMethod === 'card' ? 'border-primary' : 'border-white/25'
                        }`}
                      >
                        {selectedMethod === 'card' && (
                          <div className="h-2.5 w-2.5 rounded-full bg-primary" />
                        )}
                      </div>
                      <div className="h-7 w-7 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shrink-0">
                        <CreditCard className="h-4 w-4 text-blue-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-sm block">Cartão de Crédito</span>
                        <span className="text-[11px] text-muted-foreground">
                          Pagamento seguro em ambiente criptografado
                        </span>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Customer Info */}
            <div className="space-y-4">
              <div>
                <label className="text-sm mb-2 block">Seu nome</label>
                <Input 
                  placeholder="Digite seu nome" 
                  className="bg-secondary"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm mb-2 block">Seu e-mail</label>
                <Input 
                  placeholder="Digite seu e-mail" 
                  type="email" 
                  className="bg-secondary"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                />
              </div>
            </div>

            {/* Coupon */}
            {appliedCoupon ? (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/10 border border-primary/30">
                <Check className="h-5 w-5 text-primary" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-primary">{appliedCoupon.code}</div>
                  <div className="text-xs text-muted-foreground">
                    {appliedCoupon.discount_type === 'percent' 
                      ? `${appliedCoupon.discount_value}% de desconto` 
                      : `${formatPrice(appliedCoupon.discount_value)} de desconto`}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={removeCoupon}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : showCouponInput ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    placeholder="Digite o código"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="bg-secondary flex-1"
                  />
                  <Button 
                    onClick={handleApplyCoupon}
                    disabled={validateCoupon.isPending}
                    size="sm"
                  >
                    {validateCoupon.isPending ? '...' : 'Aplicar'}
                  </Button>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="w-full"
                  onClick={() => setShowCouponInput(false)}
                >
                  Cancelar
                </Button>
              </div>
            ) : (
              <div 
                className="flex items-center gap-3 p-3 rounded-lg bg-secondary cursor-pointer hover:bg-secondary/80 transition-colors"
                onClick={() => setShowCouponInput(true)}
              >
                <Tag className="h-5 w-5 text-muted-foreground" />
                <div className="flex-1">
                  <div className="text-sm font-medium">Cupom de desconto</div>
                  <div className="text-xs text-muted-foreground">Adicione desconto em seu pedido!</div>
                </div>
                <Button variant="ghost" size="sm">
                  <Tag className="h-4 w-4 mr-1" />
                  Adicionar
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cart Items */}
        <Card className="lg:col-span-1 bg-card border-border h-fit">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Produtos no carrinho</h2>
              <span className="text-xs bg-secondary px-2 py-0.5 rounded">
                {items.length} {items.length === 1 ? 'item' : 'itens'}
              </span>
            </div>

            <div className="space-y-4">
              {items.map(({ product, quantity }) => {
                const productKey = getProductKey(product);
                return (
                <div key={productKey} className="py-3 border-b border-border last:border-b-0">
                  <div className="flex items-start gap-3">
                    {/* Product Image */}
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-14 w-14 rounded-lg object-cover flex-shrink-0"
                    />
                    
                    <div className="flex-1 min-w-0">
                      {/* Top row: Quantity + Price */}
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1 border border-border rounded-md">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => updateQuantity(productKey, quantity - 1)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-5 text-center text-xs">{quantity}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => updateQuantity(productKey, quantity + 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="font-semibold text-sm">
                          {formatPrice(product.price * quantity)}
                        </div>
                      </div>
                      
                      {/* Product Name */}
                      <h3 className="text-sm font-medium line-clamp-2 mb-1">
                        {product.badge} {product.name}
                      </h3>
                    </div>
                  </div>

                  {/* Actions row */}
                  <div className="flex items-center gap-2 mt-2 ml-[68px]">
                    <Button
                      variant="destructive"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => handleRemoveRequest(productKey, product.name)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                    {product.instantDelivery && (
                      <div className="h-6 w-6 rounded bg-primary/20 flex items-center justify-center">
                        <Zap className="h-3 w-3 text-primary" />
                      </div>
                    )}
                    <span className="text-xs text-muted-foreground">{product.stock} disponíveis</span>
                  </div>
                </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Order Summary */}
        <Card className="lg:col-span-1 bg-card border-border h-fit">
          <CardContent className="p-6 space-y-6">
            <h2 className="font-semibold">Resumo da compra</h2>

            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatPrice(totalPrice)}</span>
              </div>
              {appliedCoupon && (
                <div className="flex justify-between text-sm text-primary">
                  <span>Desconto ({appliedCoupon.code})</span>
                  <span>-{formatPrice(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Método</span>
                <div className="flex items-center gap-2">
                  {selectedMethod === 'card' ? (
                    <>
                      <CreditCard className="h-4 w-4 text-blue-400" />
                      <span>Cartão de Crédito</span>
                    </>
                  ) : (
                    <>
                      <PixLogo size={20} />
                      <span>Pix</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-border">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Total</span>
                <span className="text-2xl font-bold">{formatPrice(finalPrice)}</span>
              </div>
            </div>

            {/* Terms */}
            <div className="flex items-start gap-2">
              <Checkbox
                id="terms"
                checked={acceptTerms}
                onCheckedChange={(checked) => setAcceptTerms(checked as boolean)}
              />
              <label htmlFor="terms" className="text-sm text-muted-foreground">
                Li e concordo com os{' '}
                <a href="/terms" className="text-accent hover:underline">
                  Termos de Serviço
                </a>
              </label>
            </div>

            <Button
              className="w-full btn-glow rounded-xl font-semibold"
              size="lg"
              onClick={handleCheckout}
              disabled={cardRedirectLoading || (!pixEnabled && !cardEnabled)}
            >
              {cardRedirectLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Abrindo checkout...
                </>
              ) : selectedMethod === 'card' ? (
                'Pagar com Cartão'
              ) : (
                'Gerar pagamento PIX'
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>

    {/* PIX Payment Modal */}
    <PixPaymentModal
      isOpen={showPixModal}
      onClose={handleClosePixModal}
      paymentData={paymentData}
      amount={finalPrice}
      isLoading={paymentLoading}
      error={paymentError}
      productId={items[0]?.product.id}
      productName={items[0]?.product.name}
      offerName={(() => {
        // Extract offer name from product name if it contains " - "
        const name = items[0]?.product.name;
        if (!name) return null;
        const parts = name.split(' - ');
        return parts.length > 1 ? parts[parts.length - 1] : null;
      })()}
    />

    {/* Register popup (when user tries to pay without account) */}
    <CheckoutRegisterDialog
      open={showRegisterDialog}
      onOpenChange={(open) => {
        setShowRegisterDialog(open);
        // If the user closes the dialog without being logged in, cancel the pending checkout.
        if (!open && !user) setPendingCheckoutAfterRegister(false);
      }}
      name={customerName}
      email={customerEmail}
      onNameChange={setCustomerName}
      onEmailChange={setCustomerEmail}
      paymentMethodLabel={selectedMethod === 'card' ? 'Cartão de Crédito' : 'PIX'}
      onAuthSuccess={(newUserId) => {
        setPendingCheckoutAfterRegister(false);
        setShowRegisterDialog(false);
        window.setTimeout(() => {
          startSelectedPayment(newUserId);
        }, 120);
      }}
    />
    </>
  );
};

export default Cart;
