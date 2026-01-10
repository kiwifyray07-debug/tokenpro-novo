import { useState } from 'react';
import { Plus, Trash2, Tag, Percent, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useProductCoupons, useCreateCoupon, useDeleteCoupon, Coupon, CouponInput } from '@/hooks/useCoupons';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface CouponsSectionProps {
  productId: string;
}

const CouponsSection: React.FC<CouponsSectionProps> = ({ productId }) => {
  const { data: coupons, isLoading } = useProductCoupons(productId);
  const createCoupon = useCreateCoupon();
  const deleteCoupon = useDeleteCoupon();

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<CouponInput>({
    code: '',
    product_id: productId,
    discount_type: 'percent',
    discount_value: 0,
    max_uses: null,
    is_active: true,
  });
  const [discountDisplay, setDiscountDisplay] = useState('');

  const formatPriceInput = (value: number): string => {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const parsePriceInput = (value: string): number => {
    const cleaned = value.replace(/\./g, '').replace(',', '.');
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? 0 : parsed;
  };

  const handleDiscountChange = (value: string) => {
    if (formData.discount_type === 'percent') {
      const cleaned = value.replace(/[^\d]/g, '');
      const num = parseInt(cleaned) || 0;
      setDiscountDisplay(cleaned);
      setFormData(prev => ({ ...prev, discount_value: Math.min(num, 100) }));
    } else {
      const cleaned = value.replace(/[^\d,]/g, '');
      setDiscountDisplay(cleaned);
      setFormData(prev => ({ ...prev, discount_value: parsePriceInput(cleaned) }));
    }
  };

  const handleDiscountBlur = () => {
    if (formData.discount_type === 'fixed' && formData.discount_value > 0) {
      setDiscountDisplay(formatPriceInput(formData.discount_value));
    }
  };

  const handleSubmit = async () => {
    if (!formData.code.trim()) {
      return;
    }
    if (formData.discount_value <= 0) {
      return;
    }

    await createCoupon.mutateAsync({
      ...formData,
      code: formData.code.toUpperCase().trim(),
    });

    setFormData({
      code: '',
      product_id: productId,
      discount_type: 'percent',
      discount_value: 0,
      max_uses: null,
      is_active: true,
    });
    setDiscountDisplay('');
    setShowForm(false);
  };

  const handleDelete = async (couponId: string) => {
    await deleteCoupon.mutateAsync(couponId);
  };

  const formatDiscount = (coupon: Coupon) => {
    if (coupon.discount_type === 'percent') {
      return `${coupon.discount_value}%`;
    }
    return `R$ ${Number(coupon.discount_value).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  };

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Tag className="h-5 w-5" />
          Cupons de Desconto
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Crie cupons de desconto para este produto
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Existing Coupons */}
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Carregando...</div>
        ) : coupons && coupons.length > 0 ? (
          <div className="space-y-2">
            {coupons.map((coupon) => (
              <div
                key={coupon.id}
                className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded ${coupon.is_active ? 'bg-primary/20' : 'bg-muted'}`}>
                    {coupon.discount_type === 'percent' ? (
                      <Percent className={`h-4 w-4 ${coupon.is_active ? 'text-primary' : 'text-muted-foreground'}`} />
                    ) : (
                      <DollarSign className={`h-4 w-4 ${coupon.is_active ? 'text-primary' : 'text-muted-foreground'}`} />
                    )}
                  </div>
                  <div>
                    <div className="font-mono font-semibold">{coupon.code}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatDiscount(coupon)}
                      {coupon.max_uses && ` • ${coupon.uses_count}/${coupon.max_uses} usos`}
                      {!coupon.is_active && ' • Inativo'}
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  onClick={() => handleDelete(coupon.id)}
                  disabled={deleteCoupon.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground text-center py-4">
            Nenhum cupom criado para este produto
          </div>
        )}

        {/* Add Coupon Form */}
        {showForm ? (
          <div className="p-4 bg-secondary/50 rounded-lg space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Código do Cupom *</Label>
                <Input
                  value={formData.code}
                  onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                  placeholder="EX: PROMO10"
                  className="bg-background mt-1 font-mono"
                />
              </div>
              <div>
                <Label>Tipo de Desconto</Label>
                <Select
                  value={formData.discount_type}
                  onValueChange={(value: 'percent' | 'fixed') => {
                    setFormData(prev => ({ ...prev, discount_type: value, discount_value: 0 }));
                    setDiscountDisplay('');
                  }}
                >
                  <SelectTrigger className="bg-background mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Porcentagem (%)</SelectItem>
                    <SelectItem value="fixed">Valor Fixo (R$)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>
                  {formData.discount_type === 'percent' ? 'Desconto (%)' : 'Valor do Desconto (R$)'} *
                </Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={discountDisplay}
                  onChange={(e) => handleDiscountChange(e.target.value)}
                  onBlur={handleDiscountBlur}
                  placeholder={formData.discount_type === 'percent' ? 'Ex: 10' : '0,00'}
                  className="bg-background mt-1"
                />
              </div>
              <div>
                <Label>Limite de Usos (opcional)</Label>
                <Input
                  type="number"
                  min="1"
                  value={formData.max_uses || ''}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    max_uses: e.target.value ? parseInt(e.target.value) : null 
                  }))}
                  placeholder="Ilimitado"
                  className="bg-background mt-1"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
              />
              <Label>Cupom ativo</Label>
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowForm(false)}
                className="flex-1"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={createCoupon.isPending || !formData.code.trim() || formData.discount_value <= 0}
                className="flex-1"
              >
                {createCoupon.isPending ? 'Salvando...' : 'Criar Cupom'}
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setShowForm(true)}
          >
            <Plus className="h-4 w-4 mr-2" />
            Adicionar Cupom
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

export default CouponsSection;
