import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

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
  created_at: string;
  updated_at: string;
}

export const usePurchases = () => {
  return useQuery({
    queryKey: ['purchases'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('purchases')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Purchase[];
    },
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
