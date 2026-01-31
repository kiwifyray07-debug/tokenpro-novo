import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from './useAuth';

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

// Interface pública da loja (sem owner_id)
export interface StorePublic {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

// Hook para buscar a loja do admin atual
export const useMyStore = () => {
  const { user, isAdmin } = useAuth();

  return useQuery({
    queryKey: ['my-store', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('owner_id', user.id)
        .single();

      if (error) {
        // Se não encontrou loja, retorna null (admin pode não ter loja ainda)
        if (error.code === 'PGRST116') return null;
        throw error;
      }

      return data as Store;
    },
    enabled: !!user?.id && isAdmin,
  });
};

// Hook para buscar loja por slug (para a loja pública) - usa função RPC segura
export const useStoreBySlug = (slug: string) => {
  return useQuery({
    queryKey: ['store', 'slug', slug],
    queryFn: async () => {
      // Usar função RPC que não expõe owner_id
      const { data, error } = await supabase
        .rpc('get_store_by_slug', { p_slug: slug })
        .single();

      if (error) throw error;
      return data as StorePublic;
    },
    enabled: !!slug,
  });
};

// Hook para atualizar a loja
export const useUpdateStore = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Store> & { id: string }) => {
      const { data, error } = await supabase
        .from('stores')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['my-store'] });
      queryClient.invalidateQueries({ queryKey: ['store', 'slug', data.slug] });
      toast.success('Loja atualizada com sucesso!');
    },
    onError: (error: Error) => {
      toast.error('Erro ao atualizar loja: ' + error.message);
    },
  });
};

// Hook para listar todas as lojas (para admin principal ver outras lojas)
export const useAllStores = () => {
  return useQuery({
    queryKey: ['stores', 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data as Store[];
    },
  });
};
