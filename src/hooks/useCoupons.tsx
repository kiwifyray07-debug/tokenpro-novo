import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from './useAuth';

export interface Coupon {
  id: string;
  code: string;
  product_id: string | null;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  max_uses: number | null;
  uses_count: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CouponInput {
  code: string;
  product_id?: string | null;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  max_uses?: number | null;
  is_active?: boolean;
  expires_at?: string | null;
}

// Fetch ALL coupons for current admin
export const useAdminCoupons = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['coupons', 'admin', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as Coupon[];
    },
    enabled: !!user?.id,
  });
};

// Fetch coupons for a specific product (admin)
export const useProductCoupons = (productId: string) => {
  return useQuery({
    queryKey: ['coupons', productId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Coupon[];
    },
    enabled: !!productId,
  });
};

// Create coupon
export const useCreateCoupon = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (coupon: CouponInput) => {
      if (!user?.id) throw new Error('Usuário não autenticado');

      const { data, error } = await supabase
        .from('coupons')
        .insert([{ ...coupon, owner_id: user.id }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['coupons'] });
      toast.success('Cupom criado com sucesso!');
    },
    onError: (error: any) => {
      if (error.message?.includes('unique')) {
        toast.error('Este código de cupom já existe!');
      } else {
        toast.error('Erro ao criar cupom: ' + error.message);
      }
    },
  });
};

// Update coupon (toggle active or edit fields)
export const useUpdateCoupon = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CouponInput> & { id: string }) => {
      const { data, error } = await supabase
        .from('coupons')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as Coupon;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coupons'] });
      toast.success('Cupom atualizado!');
    },
    onError: (error: any) => {
      if (error.message?.includes('unique')) {
        toast.error('Este código de cupom já existe!');
      } else {
        toast.error('Erro ao atualizar cupom: ' + error.message);
      }
    },
  });
};

// Delete coupon
export const useDeleteCoupon = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (couponId: string) => {
      const { error } = await supabase
        .from('coupons')
        .delete()
        .eq('id', couponId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coupons'] });
      toast.success('Cupom removido!');
    },
    onError: (error: any) => {
      toast.error('Erro ao remover cupom: ' + error.message);
    },
  });
};

// Validate and apply coupon (for cart) - uses secure function
export const useValidateCoupon = () => {
  return useMutation({
    mutationFn: async ({ code, productIds }: { code: string; productIds: string[] }) => {
      // Use secure RPC function that validates without exposing all coupons
      const { data, error } = await supabase
        .rpc('validate_coupon', { 
          p_code: code,
          p_product_ids: productIds 
        });

      if (error) throw error;
      
      const result = data?.[0];
      if (!result) throw new Error('Erro ao validar cupom');
      
      if (!result.is_valid) {
        throw new Error(result.error_message || 'Cupom inválido');
      }

      // Return coupon-like object for compatibility
      return {
        id: result.id,
        code: result.code,
        product_id: result.product_id,
        discount_type: result.discount_type as 'percent' | 'fixed',
        discount_value: result.discount_value,
        is_active: true,
        uses_count: 0,
        max_uses: null,
        expires_at: null,
        created_at: '',
        updated_at: '',
      } as Coupon;
    },
  });
};
