import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { PRODUCT_CATEGORIES } from '@/constants/categories';

export interface CategoryDB {
  id: string;
  owner_id?: string;
  name: string;
  slug: string;
  icon: string;
  description?: string | null;
  display_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CategoryInput {
  name: string;
  slug?: string;
  icon: string;
  description?: string;
  is_active?: boolean;
  display_order?: number;
}

export const slugifyCategory = (name: string): string => {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'categoria';
};

const FALLBACK_CATEGORIES: CategoryDB[] = PRODUCT_CATEGORIES.map((c, idx) => ({
  id: c.id,
  name: c.name,
  slug: c.id,
  icon: c.icon,
  display_order: idx,
  is_active: true,
}));

// Public categories for the main storefront
export const useCategories = () => {
  return useQuery({
    queryKey: ['categories', 'active'],
    queryFn: async (): Promise<CategoryDB[]> => {
      const { data: store } = await supabase
        .from('stores')
        .select('owner_id')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      let query = (supabase as any)
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (store?.owner_id) {
        query = query.eq('owner_id', store.owner_id);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Error loading categories:', error);
        return FALLBACK_CATEGORIES;
      }

      return data && data.length > 0 ? (data as CategoryDB[]) : FALLBACK_CATEGORIES;
    },
  });
};

// Public categories for a specific store by slug
export const useCategoriesByStoreSlug = (slug: string | undefined) => {
  return useQuery({
    queryKey: ['categories', 'store-slug', slug],
    queryFn: async (): Promise<CategoryDB[]> => {
      if (!slug) return FALLBACK_CATEGORIES;

      const { data, error } = await (supabase as any).rpc('get_categories_by_store_slug', {
        p_slug: slug,
      });

      if (error) {
        console.error('Error loading store categories:', error);
        return FALLBACK_CATEGORIES;
      }

      return data && data.length > 0 ? (data as CategoryDB[]) : FALLBACK_CATEGORIES;
    },
    enabled: !!slug,
  });
};

// Admin categories for current authenticated admin
export const useAdminCategories = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['categories', 'admin', user?.id],
    queryFn: async (): Promise<CategoryDB[]> => {
      if (!user?.id) return [];

      const { data, error } = await (supabase as any)
        .from('categories')
        .select('*')
        .eq('owner_id', user.id)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data || []) as CategoryDB[];
    },
    enabled: !!user?.id,
  });
};

export const useCreateCategory = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (input: CategoryInput) => {
      if (!user?.id) throw new Error('Usuário não autenticado');
      const slug = input.slug?.trim() ? slugifyCategory(input.slug) : slugifyCategory(input.name);

      const { data, error } = await (supabase as any)
        .from('categories')
        .insert({
          owner_id: user.id,
          name: input.name.trim(),
          slug,
          icon: input.icon || '📦',
          description: input.description?.trim() || null,
          is_active: input.is_active ?? true,
          display_order: input.display_order ?? 99,
        })
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('Já existe uma categoria com este nome/slug.');
        }
        throw error;
      }
      return data as CategoryDB;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Categoria criada com sucesso!');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Erro ao criar categoria');
    },
  });
};

export const useUpdateCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      previousSlug,
      ...input
    }: CategoryInput & { id: string; previousSlug?: string }) => {
      const slug = input.slug?.trim() ? slugifyCategory(input.slug) : slugifyCategory(input.name);

      const { data, error } = await (supabase as any)
        .from('categories')
        .update({
          name: input.name.trim(),
          slug,
          icon: input.icon || '📦',
          description: input.description?.trim() || null,
          is_active: input.is_active ?? true,
          ...(input.display_order !== undefined ? { display_order: input.display_order } : {}),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('Já existe uma categoria com este nome/slug.');
        }
        throw error;
      }

      // If slug changed, migrate products pointing to old slug
      if (previousSlug && previousSlug !== slug) {
        await supabase
          .from('products')
          .update({ category: slug })
          .eq('category', previousSlug);
      }

      return data as CategoryDB;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Categoria atualizada!');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Erro ao atualizar categoria');
    },
  });
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, slug }: { id: string; slug: string }) => {
      // Move products in this category to 'outros' before deleting
      if (slug && slug !== 'outros') {
        await supabase
          .from('products')
          .update({ category: 'outros' })
          .eq('category', slug);
      }

      const { error } = await (supabase as any)
        .from('categories')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Categoria removida!');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Erro ao remover categoria');
    },
  });
};

export const useReorderCategories = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderedIds: string[]) => {
      const updates = orderedIds.map((id, index) =>
        (supabase as any)
          .from('categories')
          .update({ display_order: index })
          .eq('id', id)
      );
      const results = await Promise.all(updates);
      const firstErr = results.find((r) => r.error)?.error;
      if (firstErr) throw firstErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Erro ao reordenar categorias');
    },
  });
};

export const useAssignProductsToCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      categorySlug,
      addProductIds,
      removeProductIds,
    }: {
      categorySlug: string;
      addProductIds: string[];
      removeProductIds: string[];
    }) => {
      if (addProductIds.length > 0) {
        const { error: addErr } = await supabase
          .from('products')
          .update({ category: categorySlug })
          .in('id', addProductIds);
        if (addErr) throw addErr;
      }

      if (removeProductIds.length > 0) {
        const { error: remErr } = await supabase
          .from('products')
          .update({ category: 'outros' })
          .in('id', removeProductIds);
        if (remErr) throw remErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Produtos da categoria atualizados!');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Erro ao vincular produtos');
    },
  });
};
