import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface ProductAccount {
  id: string;
  product_id: string;
  offer_name: string | null;
  content: string;
  position: number;
  status: 'available' | 'delivered';
  delivered_to_user_id: string | null;
  delivered_to_purchase_id: string | null;
  delivered_at: string | null;
  owner_id: string;
  created_at: string;
}

export interface CreateAccountInput {
  product_id: string;
  offer_name?: string | null;
  content: string;
  owner_id: string;
}

// Fetch available accounts for a product (optionally filtered by offer)
export function useProductAccounts(productId: string | undefined, offerName?: string | null) {
  return useQuery({
    queryKey: ['product-accounts', productId, offerName],
    queryFn: async (): Promise<ProductAccount[]> => {
      if (!productId) return [];

      let query = supabase
        .from('product_accounts')
        .select('*')
        .eq('product_id', productId)
        .eq('status', 'available')
        .order('position', { ascending: true });

      // Filter by offer_name if provided
      if (offerName !== undefined) {
        if (offerName === null) {
          query = query.is('offer_name', null);
        } else {
          query = query.eq('offer_name', offerName);
        }
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching product accounts:', error);
        throw error;
      }

      return (data || []) as ProductAccount[];
    },
    enabled: !!productId,
  });
}

// Fetch all accounts for a product (for admin view)
export function useAllProductAccounts(productId: string | undefined) {
  return useQuery({
    queryKey: ['all-product-accounts', productId],
    queryFn: async (): Promise<ProductAccount[]> => {
      if (!productId) return [];

      const { data, error } = await supabase
        .from('product_accounts')
        .select('*')
        .eq('product_id', productId)
        .order('offer_name', { ascending: true, nullsFirst: true })
        .order('position', { ascending: true });

      if (error) {
        console.error('Error fetching all product accounts:', error);
        throw error;
      }

      return (data || []) as ProductAccount[];
    },
    enabled: !!productId,
  });
}

// Create a new account in the stock
export function useCreateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateAccountInput) => {
      // Get the max position for this product/offer to add at the end
      let positionQuery = supabase
        .from('product_accounts')
        .select('position')
        .eq('product_id', input.product_id)
        .eq('status', 'available')
        .order('position', { ascending: false })
        .limit(1);

      if (input.offer_name) {
        positionQuery = positionQuery.eq('offer_name', input.offer_name);
      } else {
        positionQuery = positionQuery.is('offer_name', null);
      }

      const { data: lastAccount } = await positionQuery;
      const nextPosition = lastAccount && lastAccount.length > 0 ? lastAccount[0].position + 1 : 0;

      const { data, error } = await supabase
        .from('product_accounts')
        .insert({
          product_id: input.product_id,
          offer_name: input.offer_name || null,
          content: input.content,
          position: nextPosition,
          owner_id: input.owner_id,
          status: 'available',
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating account:', error);
        throw error;
      }

      return data;
    },
    onSuccess: (_, variables) => {
      toast.success('Conta adicionada ao estoque');
      queryClient.invalidateQueries({ queryKey: ['product-accounts', variables.product_id] });
      queryClient.invalidateQueries({ queryKey: ['all-product-accounts', variables.product_id] });
    },
    onError: (error) => {
      console.error('Error creating account:', error);
      toast.error('Erro ao adicionar conta');
    },
  });
}

// Delete an account from stock
export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ accountId, productId }: { accountId: string; productId: string }) => {
      const { error } = await supabase
        .from('product_accounts')
        .delete()
        .eq('id', accountId);

      if (error) {
        console.error('Error deleting account:', error);
        throw error;
      }

      return { accountId, productId };
    },
    onSuccess: (result) => {
      toast.success('Conta removida do estoque');
      queryClient.invalidateQueries({ queryKey: ['product-accounts', result.productId] });
      queryClient.invalidateQueries({ queryKey: ['all-product-accounts', result.productId] });
    },
    onError: (error) => {
      console.error('Error deleting account:', error);
      toast.error('Erro ao remover conta');
    },
  });
}

// Update an existing account's content
export function useUpdateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ accountId, content, productId }: { 
      accountId: string; 
      content: string; 
      productId: string;
    }) => {
      const { error } = await supabase
        .from('product_accounts')
        .update({ content })
        .eq('id', accountId);

      if (error) {
        console.error('Error updating account:', error);
        throw error;
      }

      return { accountId, productId };
    },
    onSuccess: (result) => {
      toast.success('Conta atualizada');
      queryClient.invalidateQueries({ queryKey: ['product-accounts', result.productId] });
      queryClient.invalidateQueries({ queryKey: ['all-product-accounts', result.productId] });
    },
    onError: (error) => {
      console.error('Error updating account:', error);
      toast.error('Erro ao atualizar conta');
    },
  });
}

// Bulk create accounts (for importing multiple at once)
export function useBulkCreateAccounts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ accounts, productId, offerName, ownerId }: {
      accounts: string[];
      productId: string;
      offerName?: string | null;
      ownerId: string;
    }) => {
      // Get the max position for this product/offer
      let positionQuery = supabase
        .from('product_accounts')
        .select('position')
        .eq('product_id', productId)
        .eq('status', 'available')
        .order('position', { ascending: false })
        .limit(1);

      if (offerName) {
        positionQuery = positionQuery.eq('offer_name', offerName);
      } else {
        positionQuery = positionQuery.is('offer_name', null);
      }

      const { data: lastAccount } = await positionQuery;
      let nextPosition = lastAccount && lastAccount.length > 0 ? lastAccount[0].position + 1 : 0;

      const accountsToInsert = accounts.map((content, index) => ({
        product_id: productId,
        offer_name: offerName || null,
        content: content.trim(),
        position: nextPosition + index,
        owner_id: ownerId,
        status: 'available' as const,
      }));

      const { data, error } = await supabase
        .from('product_accounts')
        .insert(accountsToInsert)
        .select();

      if (error) {
        console.error('Error bulk creating accounts:', error);
        throw error;
      }

      return { data, productId };
    },
    onSuccess: (result) => {
      toast.success(`${result.data?.length || 0} contas adicionadas ao estoque`);
      queryClient.invalidateQueries({ queryKey: ['product-accounts', result.productId] });
      queryClient.invalidateQueries({ queryKey: ['all-product-accounts', result.productId] });
    },
    onError: (error) => {
      console.error('Error bulk creating accounts:', error);
      toast.error('Erro ao adicionar contas');
    },
  });
}
