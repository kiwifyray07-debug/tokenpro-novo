import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Tag,
  Percent,
  DollarSign,
  Copy,
  Pencil,
  Trash2,
  Sparkles,
  Calendar,
  Hash,
  Globe,
  Package,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { useAdminProducts } from '@/hooks/useProducts';
import {
  useAdminCoupons,
  useCreateCoupon,
  useUpdateCoupon,
  useDeleteCoupon,
  Coupon,
} from '@/hooks/useCoupons';
import { toast } from 'sonner';

const ALL_PRODUCTS_VALUE = '__all__';

const generateRandomCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TOKEN${suffix}`;
};

const AdminCoupons = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: authLoading, user } = useAuth();
  const { data: coupons = [], isLoading: couponsLoading } = useAdminCoupons();
  const { data: products = [], isLoading: productsLoading } = useAdminProducts();

  const createCoupon = useCreateCoupon();
  const updateCoupon = useUpdateCoupon();
  const deleteCoupon = useDeleteCoupon();

  // Form modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [code, setCode] = useState('');
  const [productId, setProductId] = useState<string>(ALL_PRODUCTS_VALUE);
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [deletingCoupon, setDeletingCoupon] = useState<Coupon | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login', { replace: true });
    } else if (!isAdmin) {
      navigate('/', { replace: true });
    }
  }, [isAdmin, authLoading, user, navigate]);

  const productById = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const formatPrice = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  const openCreateModal = () => {
    setEditingCoupon(null);
    setCode('');
    setProductId(ALL_PRODUCTS_VALUE);
    setDiscountType('percent');
    setDiscountValue('');
    setMaxUses('');
    setExpiresAt('');
    setIsActive(true);
    setFormOpen(true);
  };

  const openEditModal = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setCode(coupon.code);
    setProductId(coupon.product_id || ALL_PRODUCTS_VALUE);
    setDiscountType(coupon.discount_type);
    setDiscountValue(String(coupon.discount_value));
    setMaxUses(coupon.max_uses ? String(coupon.max_uses) : '');
    setExpiresAt(coupon.expires_at ? coupon.expires_at.slice(0, 10) : '');
    setIsActive(coupon.is_active);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, '');
    const numericValue = parseFloat(discountValue.replace(',', '.'));

    if (!cleanCode) {
      toast.error('Digite um código para o cupom');
      return;
    }
    if (isNaN(numericValue) || numericValue <= 0) {
      toast.error('Informe um valor de desconto maior que zero');
      return;
    }
    if (discountType === 'percent' && numericValue > 100) {
      toast.error('A porcentagem não pode passar de 100%');
      return;
    }

    const parsedMaxUses = maxUses.trim() ? parseInt(maxUses, 10) : null;
    const parsedExpires = expiresAt.trim()
      ? new Date(`${expiresAt}T23:59:59`).toISOString()
      : null;

    const payload = {
      code: cleanCode,
      product_id: productId === ALL_PRODUCTS_VALUE ? null : productId,
      discount_type: discountType,
      discount_value: numericValue,
      max_uses: parsedMaxUses && parsedMaxUses > 0 ? parsedMaxUses : null,
      expires_at: parsedExpires,
      is_active: isActive,
    };

    if (editingCoupon) {
      await updateCoupon.mutateAsync({ id: editingCoupon.id, ...payload });
    } else {
      await createCoupon.mutateAsync(payload);
    }

    setFormOpen(false);
  };

  const copyCode = (couponCode: string) => {
    navigator.clipboard.writeText(couponCode);
    toast.success(`Código "${couponCode}" copiado!`);
  };

  // Live discount preview when a specific product is selected
  const selectedProduct = productId !== ALL_PRODUCTS_VALUE ? productById.get(productId) : null;
  const previewDiscount = useMemo(() => {
    const val = parseFloat(discountValue.replace(',', '.'));
    if (!selectedProduct || isNaN(val) || val <= 0) return null;
    const base = Number(selectedProduct.price);
    const discounted =
      discountType === 'percent'
        ? Math.max(0, base * (1 - Math.min(100, val) / 100))
        : Math.max(0, base - val);
    return { base, discounted };
  }, [selectedProduct, discountType, discountValue]);

  const activeCount = coupons.filter((c) => c.is_active).length;
  const totalUses = coupons.reduce((sum, c) => sum + (c.uses_count || 0), 0);

  if (authLoading || couponsLoading || productsLoading) {
    return (
      <div className="container py-16 text-center">
        <div className="animate-pulse text-muted-foreground">Carregando cupons...</div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <main className="container py-6 md:py-8 px-3 md:px-4 max-w-5xl space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
              Promoções & Descontos
            </span>
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
              Cupons de Desconto
            </h1>
            <p className="text-sm text-muted-foreground">
              Crie cupons por porcentagem ou valor fixo para toda a loja ou produtos específicos
            </p>
          </div>
        </div>

        <Button
          type="button"
          className="btn-glow rounded-xl font-semibold"
          onClick={openCreateModal}
        >
          <Plus className="h-4 w-4 mr-2" />
          Novo Cupom
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="vault-card p-4">
          <span className="text-xs text-muted-foreground">Total de Cupons</span>
          <p className="font-display text-2xl font-bold mt-1">{coupons.length}</p>
        </div>
        <div className="vault-card p-4">
          <span className="text-xs text-muted-foreground">Ativos</span>
          <p className="font-display text-2xl font-bold text-primary mt-1">{activeCount}</p>
        </div>
        <div className="vault-card p-4">
          <span className="text-xs text-muted-foreground">Usos Realizados</span>
          <p className="font-display text-2xl font-bold mt-1">{totalUses}</p>
        </div>
      </div>

      {/* Coupons List */}
      {coupons.length === 0 ? (
        <Card className="vault-card">
          <CardContent className="py-16 text-center space-y-4">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Tag className="h-7 w-7 text-primary" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold">Nenhum cupom criado ainda</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Crie seu primeiro cupom de desconto em porcentagem (%) ou valor fixo (R$).
              </p>
            </div>
            <Button onClick={openCreateModal} className="btn-glow rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Criar Primeiro Cupom
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {coupons.map((coupon) => {
            const linkedProduct = coupon.product_id ? productById.get(coupon.product_id) : null;
            const isExpired = Boolean(
              coupon.expires_at && new Date(coupon.expires_at) < new Date()
            );
            const isExhausted = Boolean(
              coupon.max_uses && coupon.uses_count >= coupon.max_uses
            );

            return (
              <Card
                key={coupon.id}
                className={`vault-card transition-all hover:border-primary/30 ${
                  !coupon.is_active || isExpired || isExhausted ? 'opacity-70' : ''
                }`}
              >
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="h-12 w-12 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center shrink-0">
                      {coupon.discount_type === 'percent' ? (
                        <Percent className="h-5 w-5 text-primary" />
                      ) : (
                        <DollarSign className="h-5 w-5 text-primary" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => copyCode(coupon.code)}
                          className="inline-flex items-center gap-1.5 font-mono font-bold text-base text-white bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 px-2.5 py-0.5 rounded-lg transition-colors"
                          title="Clique para copiar o código"
                        >
                          <span>{coupon.code}</span>
                          <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                        </button>

                        <Badge className="bg-primary/15 text-emerald-300 border border-primary/30 font-display font-bold">
                          {coupon.discount_type === 'percent'
                            ? `${coupon.discount_value}% OFF`
                            : `${formatPrice(Number(coupon.discount_value))} OFF`}
                        </Badge>

                        {isExpired ? (
                          <Badge variant="destructive" className="text-[10px]">
                            Expirado
                          </Badge>
                        ) : isExhausted ? (
                          <Badge variant="destructive" className="text-[10px]">
                            Esgotado
                          </Badge>
                        ) : !coupon.is_active ? (
                          <Badge variant="secondary" className="text-[10px]">
                            Pausado
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          {linkedProduct ? (
                            <>
                              <Package className="h-3.5 w-3.5 text-primary/80" />
                              <span>{linkedProduct.name}</span>
                            </>
                          ) : (
                            <>
                              <Globe className="h-3.5 w-3.5 text-primary/80" />
                              <span>Todos os produtos</span>
                            </>
                          )}
                        </span>

                        <span className="inline-flex items-center gap-1">
                          <Hash className="h-3.5 w-3.5" />
                          <span>
                            {coupon.uses_count}
                            {coupon.max_uses ? ` / ${coupon.max_uses} usos` : ' usos (ilimitado)'}
                          </span>
                        </span>

                        {coupon.expires_at && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            <span>
                              Válido até{' '}
                              {new Date(coupon.expires_at).toLocaleDateString('pt-BR')}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <Switch
                      checked={coupon.is_active}
                      onCheckedChange={(checked) =>
                        updateCoupon.mutate({ id: coupon.id, is_active: checked })
                      }
                      aria-label="Ativar ou pausar cupom"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 rounded-lg border-white/10"
                      onClick={() => openEditModal(coupon)}
                      title="Editar cupom"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 rounded-lg border-white/10 text-destructive hover:text-destructive hover:border-destructive/40"
                      onClick={() => setDeletingCoupon(coupon)}
                      title="Excluir cupom"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Coupon Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg bg-card border-white/10">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {editingCoupon ? 'Editar Cupom' : 'Criar Novo Cupom'}
            </DialogTitle>
            <DialogDescription>
              Configure o código, produto alvo, tipo de desconto e limites de uso.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 mt-2">
            {/* Code + Auto-Generate Button */}
            <div className="space-y-2">
              <Label htmlFor="coupon-code">Código do Cupom *</Label>
              <div className="flex gap-2">
                <Input
                  id="coupon-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="Ex: TOKEN10, PROMO20"
                  className="bg-secondary/70 border-white/10 font-mono uppercase"
                  required
                />
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0 rounded-xl border-white/10"
                  onClick={() => setCode(generateRandomCode())}
                >
                  <Sparkles className="h-4 w-4 mr-1.5 text-primary" />
                  Gerar
                </Button>
              </div>
            </div>

            {/* Product Selector */}
            <div className="space-y-2">
              <Label>Aplicar em qual produto?</Label>
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger className="bg-secondary/70 border-white/10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_PRODUCTS_VALUE}>
                    🌐 Todos os produtos da loja
                  </SelectItem>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      📦 {p.name} ({formatPrice(Number(p.price))})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Discount Type Toggle Cards */}
            <div className="space-y-2">
              <Label>Tipo de Desconto *</Label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDiscountType('percent')}
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-sm font-semibold transition-all ${
                    discountType === 'percent'
                      ? 'bg-primary/15 border-primary text-emerald-300'
                      : 'bg-white/[0.02] border-white/[0.08] text-muted-foreground hover:bg-white/[0.05]'
                  }`}
                >
                  <Percent className="h-4 w-4" />
                  <span>Porcentagem (%)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('fixed')}
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-sm font-semibold transition-all ${
                    discountType === 'fixed'
                      ? 'bg-primary/15 border-primary text-emerald-300'
                      : 'bg-white/[0.02] border-white/[0.08] text-muted-foreground hover:bg-white/[0.05]'
                  }`}
                >
                  <DollarSign className="h-4 w-4" />
                  <span>Preço Fixo (R$)</span>
                </button>
              </div>
            </div>

            {/* Discount Value */}
            <div className="space-y-2">
              <Label htmlFor="coupon-value">
                {discountType === 'percent' ? 'Porcentagem de Desconto (%) *' : 'Valor do Desconto (R$) *'}
              </Label>
              <Input
                id="coupon-value"
                type="number"
                step="0.01"
                min="0.01"
                max={discountType === 'percent' ? '100' : undefined}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === 'percent' ? 'Ex: 15' : 'Ex: 5.00'}
                className="bg-secondary/70 border-white/10"
                required
              />
              {previewDiscount && (
                <p className="text-xs text-emerald-400">
                  Simulação em <strong>{selectedProduct?.name}</strong>: de{' '}
                  <span className="line-through text-muted-foreground">
                    {formatPrice(previewDiscount.base)}
                  </span>{' '}
                  por <strong>{formatPrice(previewDiscount.discounted)}</strong>
                </p>
              )}
            </div>

            {/* Max Uses & Expiration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="coupon-max-uses">Limite de usos (opcional)</Label>
                <Input
                  id="coupon-max-uses"
                  type="number"
                  min="1"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="Ilimitado"
                  className="bg-secondary/70 border-white/10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="coupon-expires">Expira em (opcional)</Label>
                <Input
                  id="coupon-expires"
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="bg-secondary/70 border-white/10"
                />
              </div>
            </div>

            {/* Active Toggle */}
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <div>
                <p className="text-sm font-medium">Cupom Ativo</p>
                <p className="text-xs text-muted-foreground">
                  Clientes podem aplicar este cupom no carrinho
                </p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="btn-glow"
                disabled={createCoupon.isPending || updateCoupon.isPending}
              >
                {editingCoupon ? 'Salvar Alterações' : 'Criar Cupom'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deletingCoupon}
        onOpenChange={(open) => !open && setDeletingCoupon(null)}
      >
        <AlertDialogContent className="bg-card border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover cupom "{deletingCoupon?.code}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita e o código deixará de funcionar no checkout.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!deletingCoupon) return;
                await deleteCoupon.mutateAsync(deletingCoupon.id);
                setDeletingCoupon(null);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
};

export default AdminCoupons;
