import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from './useAuth';

export interface ProductOffer {
  name: string;
  price: number;
  original_price?: number;
  discount_percent?: number;
  stock: number;
  auto_chat_message?: string;
  use_custom_description?: boolean;
  description?: string;
}

export interface ProductDB {
  id: string;
  name: string;
  description: string | null;
  full_description: string | null;
  price: number;
  original_price: number | null;
  discount_percent: number | null;
  image_url: string | null;
  gallery_images: string[];
  carousel_autoplay: boolean;
  carousel_interval_seconds: number;
  video_url: string | null;
  category: string;
  badge: string | null;
  badge_color: string | null;
  stock: number;
  sold: number;
  instant_delivery: boolean | null;
  features: string[] | null;
  is_active: boolean | null;
  is_sold_out: boolean | null;
  has_multiple_offers: boolean | null;
  offers: ProductOffer[] | null;
  auto_chat_message: string | null;
  display_order: number | null;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface ProductInput {
  name: string;
  description?: string;
  full_description?: string;
  price: number;
  original_price?: number;
  discount_percent?: number;
  image_url?: string;
  gallery_images?: string[];
  carousel_autoplay?: boolean;
  carousel_interval_seconds?: number;
  video_url?: string;
  category: string;
  badge?: string;
  badge_color?: string;
  stock: number;
  instant_delivery?: boolean;
  features?: string[];
  is_active?: boolean;
  is_sold_out?: boolean;
  has_multiple_offers?: boolean;
  offers?: ProductOffer[];
  auto_chat_message?: string;
}

// Helper to transform DB data to our types
const transformProduct = (data: any): ProductDB => {
  const rawGallery: string[] = Array.isArray(data.gallery_images)
    ? data.gallery_images.filter((url: unknown) => typeof url === 'string' && url.trim().length > 0)
    : [];
  const gallery = rawGallery.length > 0
    ? rawGallery
    : data.image_url
      ? [data.image_url]
      : [];

  return {
    ...data,
    offers: Array.isArray(data.offers) ? data.offers : [],
    gallery_images: gallery,
    carousel_autoplay: Boolean(data.carousel_autoplay),
    carousel_interval_seconds: Number(data.carousel_interval_seconds) >= 1 ? Number(data.carousel_interval_seconds) : 5,
  };
};

// Hook para buscar produtos de uma loja específica (por owner_id) - uso interno/admin
export const useProductsByOwner = (ownerId: string | undefined) => {
  return useQuery({
    queryKey: ['products', 'owner', ownerId],
    queryFn: async () => {
      if (!ownerId) return [];
      
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('owner_id', ownerId)
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      
      if (error) throw error;
      return (data || []).map(transformProduct);
    },
    enabled: !!ownerId,
  });
};

// Hook para buscar produtos por slug da loja (para uso público - não expõe owner_id)
export const useProductsByStoreSlug = (slug: string | undefined) => {
  return useQuery({
    queryKey: ['products', 'store-slug', slug],
    queryFn: async () => {
      if (!slug) return [];
      
      // Usar função RPC que não expõe owner_id
      const { data, error } = await supabase
        .rpc('get_products_by_store_slug', { p_slug: slug });
      
      if (error) throw error;
      return (data || []).map(transformProduct);
    },
    enabled: !!slug,
  });
};

// Hook para a loja principal (usa o owner_id da primeira loja)
export const useProducts = () => {
  return useQuery({
    queryKey: ['products', 'active'],
    queryFn: async () => {
      // Buscar a loja principal (primeira criada)
      const { data: store } = await supabase
        .from('stores')
        .select('owner_id')
        .order('created_at', { ascending: true })
        .limit(1)
        .single();

      if (!store) return [];

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('owner_id', store.owner_id)
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      
      if (error) throw error;
      return (data || []).map(transformProduct);
    }
  });
};

// Hook para admin - todos os produtos DO PRÓPRIO ADMIN
export const useAdminProducts = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['products', 'admin', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('owner_id', user.id)
        .order('display_order', { ascending: true });
      
      if (error) throw error;
      return (data || []).map(transformProduct);
    },
    enabled: !!user?.id,
  });
};

export const useProduct = (id: string) => {
  return useQuery({
    queryKey: ['product', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      
      if (error) throw error;
      if (!data) throw new Error('Product not found');
      return transformProduct(data);
    },
    enabled: !!id,
    // Don't refetch when switching browser tabs — avoids overwriting in-progress edits
    refetchOnWindowFocus: false,
  });
};

export const useCreateProduct = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  
  return useMutation({
    mutationFn: async (product: ProductInput) => {
      if (!user?.id) throw new Error('Usuário não autenticado');

      // Convert offers to JSON-compatible format
      const dbProduct = {
        ...product,
        offers: product.offers ? JSON.parse(JSON.stringify(product.offers)) : [],
        owner_id: user.id, // Associa ao owner atual
      };
      
      const { data, error } = await supabase
        .from('products')
        .insert(dbProduct as any)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Produto criado com sucesso!');
    },
    onError: (error: Error) => {
      toast.error('Erro ao criar produto: ' + error.message);
    }
  });
};

export const useUpdateProduct = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...product }: ProductInput & { id: string }) => {
      // Convert offers to JSON-compatible format
      const dbProduct = {
        ...product,
        offers: product.offers ? JSON.parse(JSON.stringify(product.offers)) : [],
      };
      
      const { data, error } = await supabase
        .from('products')
        .update(dbProduct as any)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Produto atualizado com sucesso!');
    },
    onError: (error: Error) => {
      toast.error('Erro ao atualizar produto: ' + error.message);
    }
  });
};

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Produto removido com sucesso!');
    },
    onError: (error: Error) => {
      toast.error('Erro ao remover produto: ' + error.message);
    }
  });
};

// Hook para atualizar a ordem dos produtos
export const useUpdateProductOrder = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (products: { id: string; display_order: number }[]) => {
      // Update each product's display_order
      const updates = products.map(({ id, display_order }) =>
        supabase
          .from('products')
          .update({ display_order })
          .eq('id', id)
      );
      
      const results = await Promise.all(updates);
      const errors = results.filter(r => r.error);
      
      if (errors.length > 0) {
        throw new Error('Erro ao reordenar produtos');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Ordem atualizada!');
    },
    onError: (error: Error) => {
      toast.error('Erro ao reordenar: ' + error.message);
    }
  });
};

export const uploadProductImage = async (file: File): Promise<string> => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
  
  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(fileName, file);
  
  if (uploadError) throw uploadError;
  
  const { data } = supabase.storage
    .from('product-images')
    .getPublicUrl(fileName);
  
  return data.publicUrl;
};
