import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export interface Purchase {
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
  owner_id: string;
  offer_name: string | null;
  created_at: string;
  updated_at: string;
}

// Hook para admin - busca compras da própria loja
export const usePurchases = () => {
  const { user, isAdmin } = useAuth();

  return useQuery({
    queryKey: ['purchases', 'admin', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from('purchases')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Purchase[];
    },
    enabled: !!user?.id && isAdmin,
  });
};

// Hook para usuário comum - busca suas próprias compras
export const useMyPurchases = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['purchases', 'my', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from('purchases')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Purchase[];
    },
    enabled: !!user?.id,
  });
};

export const usePurchase = (purchaseId: string) => {
  return useQuery({
    queryKey: ['purchase', purchaseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('purchases')
        .select('*')
        .eq('id', purchaseId)
        .maybeSingle();

      if (error) throw error;
      return data as Purchase | null;
    },
    enabled: !!purchaseId,
  });
};
