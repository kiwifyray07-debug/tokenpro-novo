import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { toast } from 'sonner';

// Public review interface (without user_id for security)
export interface PublicReview {
  id: string;
  product_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  user_full_name: string | null;
  user_avatar_url: string | null;
}

// Admin review interface (with full data)
export interface Review {
  id: string;
  user_id: string;
  product_id: string;
  rating: number;
  comment: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
  profile?: {
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
  } | null;
  product?: {
    name: string;
    image_url: string | null;
  };
}

// Fetch approved reviews for a product (public) - uses edge function for anonymous access
export const useProductReviews = (productId: string | undefined) => {
  return useQuery({
    queryKey: ['reviews', 'product', productId],
    queryFn: async () => {
      if (!productId) return [];
      
      // Use edge function that works for anonymous users
      const { data, error } = await supabase.functions.invoke('get-reviews', {
        body: { product_id: productId }
      });
      
      if (error) throw error;
      return (data?.reviews || []) as PublicReview[];
    },
    enabled: !!productId,
  });
};

// Check if user can review a product (has purchased and not reviewed yet)
export const useCanReview = (productId: string | undefined) => {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['canReview', productId, user?.id],
    queryFn: async () => {
      if (!productId || !user) return { canReview: false, hasPurchased: false, hasReviewed: false };
      
      // Check if user has purchased
      const { data: purchase } = await supabase
        .from('purchases')
        .select('id')
        .eq('user_id', user.id)
        .eq('product_id', productId)
        .eq('payment_status', 'approved')
        .limit(1)
        .single();
      
      const hasPurchased = !!purchase;
      
      // Check if user already reviewed
      const { data: review } = await supabase
        .from('reviews')
        .select('id')
        .eq('user_id', user.id)
        .eq('product_id', productId)
        .limit(1)
        .single();
      
      const hasReviewed = !!review;
      
      return {
        canReview: hasPurchased && !hasReviewed,
        hasPurchased,
        hasReviewed
      };
    },
    enabled: !!productId && !!user,
  });
};

// Create a review
export const useCreateReview = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  
  return useMutation({
    mutationFn: async ({ productId, rating, comment }: { productId: string; rating: number; comment: string }) => {
      if (!user) throw new Error('Usuário não autenticado');
      
      // Buscar o owner_id do produto
      const { data: product } = await supabase
        .from('products')
        .select('owner_id')
        .eq('id', productId)
        .single();

      if (!product?.owner_id) throw new Error('Produto não encontrado');
      
      const { data, error } = await supabase
        .from('reviews')
        .insert({
          user_id: user.id,
          product_id: productId,
          owner_id: product.owner_id,
          rating,
          comment: comment || null,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['canReview', variables.productId] });
      toast.success('Avaliação enviada! Aguarde a aprovação.');
    },
    onError: (error: Error) => {
      toast.error('Erro ao enviar avaliação: ' + error.message);
    },
  });
};

// Admin: Fetch all reviews (da própria loja)
export const useAllReviews = () => {
  const { isAdmin, user } = useAuth();
  
  return useQuery({
    queryKey: ['reviews', 'admin', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      // Get reviews only for this owner's products
      const { data: reviewsData, error: reviewsError } = await supabase
        .from('reviews')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });
      
      if (reviewsError) throw reviewsError;
      if (!reviewsData || reviewsData.length === 0) return [];

      // Get all user profiles
      const userIds = [...new Set(reviewsData.map(r => r.user_id))];
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, full_name, email, avatar_url')
        .in('user_id', userIds);

      const profilesMap = new Map(profilesData?.map(p => [p.user_id, p]) || []);

      // Get all products
      const productIds = [...new Set(reviewsData.map(r => r.product_id))];
      const { data: productsData } = await supabase
        .from('products')
        .select('id, name, image_url')
        .in('id', productIds);

      const productsMap = new Map(productsData?.map(p => [p.id, p]) || []);

      return reviewsData.map(review => ({
        ...review,
        status: review.status as 'pending' | 'approved' | 'rejected',
        profile: profilesMap.get(review.user_id) || null,
        product: productsMap.get(review.product_id) || null
      })) as Review[];
    },
    enabled: isAdmin,
  });
};

// Admin: Update review status
export const useUpdateReviewStatus = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ reviewId, status }: { reviewId: string; status: 'approved' | 'rejected' }) => {
      const { data, error } = await supabase
        .from('reviews')
        .update({ status })
        .eq('id', reviewId)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      toast.success('Status da avaliação atualizado!');
    },
    onError: (error: Error) => {
      toast.error('Erro ao atualizar avaliação: ' + error.message);
    },
  });
};

// Admin: Delete review
export const useDeleteReview = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (reviewId: string) => {
      const { error } = await supabase
        .from('reviews')
        .delete()
        .eq('id', reviewId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      toast.success('Avaliação excluída!');
    },
    onError: (error: Error) => {
      toast.error('Erro ao excluir avaliação: ' + error.message);
    },
  });
};
