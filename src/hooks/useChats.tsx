import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

export interface ChatConversation {
  id: string;
  buyer_user_id: string;
  admin_user_id: string | null;
  product_id: string | null;
  purchase_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  last_read_by_admin_at: string | null;
  product?: {
    name: string;
    image_url: string | null;
  } | null;
  purchase?: {
    id: string;
    product_name: string;
    offer_name: string | null;
    created_at: string;
  } | null;
  buyer_profile?: {
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
  } | null;
  last_message?: ChatMessage | null;
  unread_count?: number;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_type: string;
  content: string;
  is_auto_message: boolean | null;
  created_at: string;
}

export const useConversations = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const conversationsChannel = supabase
      .channel('admin-conversations')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_conversations',
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }
      )
      .subscribe();

    // Also listen for profile updates to refresh avatar/name
    const profilesChannel = supabase
      .channel('profiles-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(conversationsChannel);
      supabase.removeChannel(profilesChannel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      // Fetch conversations
      const { data: conversations, error } = await supabase
        .from('chat_conversations')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) throw error;

      // Fetch related data for each conversation
      const enrichedConversations = await Promise.all(
        (conversations || []).map(async (conv) => {
          // Get product info
          let product = null;
          if (conv.product_id) {
            const { data: productData } = await supabase
              .from('products')
              .select('name, image_url')
              .eq('id', conv.product_id)
              .maybeSingle();
            product = productData;
          }

          // Get purchase info (for chat separation by purchase)
          let purchase = null;
          if (conv.purchase_id) {
            const { data: purchaseData } = await supabase
              .from('purchases')
              .select('id, product_name, offer_name, created_at')
              .eq('id', conv.purchase_id)
              .maybeSingle();
            purchase = purchaseData;
          }

          // Get buyer profile
          const { data: buyerProfile } = await supabase
            .from('profiles')
            .select('full_name, email, avatar_url')
            .eq('user_id', conv.buyer_user_id)
            .maybeSingle();

          // Get last message
          const { data: lastMessages } = await supabase
            .from('chat_messages')
            .select('*')
            .eq('conversation_id', conv.id)
            .order('created_at', { ascending: false })
            .limit(1);

          // Count unread messages (buyer messages after last_read_by_admin_at)
          let unreadCount = 0;
          if (conv.last_read_by_admin_at) {
            const { count } = await supabase
              .from('chat_messages')
              .select('*', { count: 'exact', head: true })
              .eq('conversation_id', conv.id)
              .eq('sender_type', 'buyer')
              .gt('created_at', conv.last_read_by_admin_at);
            unreadCount = count || 0;
          } else {
            // If never read, count all buyer messages
            const { count } = await supabase
              .from('chat_messages')
              .select('*', { count: 'exact', head: true })
              .eq('conversation_id', conv.id)
              .eq('sender_type', 'buyer');
            unreadCount = count || 0;
          }

          return {
            ...conv,
            product,
            purchase,
            buyer_profile: buyerProfile,
            last_message: lastMessages?.[0] || null,
            unread_count: unreadCount,
          };
        })
      );

      return enrichedConversations as ChatConversation[];
    },
  });
};

// Hook to mark conversation as read by admin
export const useMarkConversationAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      const { error } = await supabase
        .from('chat_conversations')
        .update({ last_read_by_admin_at: new Date().toISOString() })
        .eq('id', conversationId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
};

export const useConversationMessages = (conversationId: string | null) => {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase
      .channel(`messages-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          queryClient.setQueryData(
            ['messages', conversationId],
            (oldData: ChatMessage[] | undefined) => {
              if (!oldData) return [payload.new as ChatMessage];
              const exists = oldData.some((msg) => msg.id === (payload.new as ChatMessage).id);
              if (exists) return oldData;
              return [...oldData, payload.new as ChatMessage];
            }
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, queryClient]);

  return useQuery({
    queryKey: ['messages', conversationId],
    queryFn: async () => {
      if (!conversationId) return [];

      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data as ChatMessage[];
    },
    enabled: !!conversationId,
  });
};

export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      conversationId,
      content,
      senderId,
      senderType,
    }: {
      conversationId: string;
      content: string;
      senderId: string;
      senderType: 'admin' | 'buyer';
    }) => {
      const { data, error } = await supabase
        .from('chat_messages')
        .insert({
          conversation_id: conversationId,
          content,
          sender_id: senderId,
          sender_type: senderType,
          is_auto_message: false,
        })
        .select()
        .single();

      if (error) throw error;

      // Update conversation updated_at
      await supabase
        .from('chat_conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', conversationId);

      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['messages', variables.conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
};

// Hook to delete a single message
export const useDeleteMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ messageId, conversationId }: { messageId: string; conversationId: string }) => {
      const { error } = await supabase
        .from('chat_messages')
        .delete()
        .eq('id', messageId);

      if (error) throw error;
      return { conversationId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['messages', data.conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
};

// Hook to clear all messages from a conversation
export const useClearConversation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      const { error } = await supabase
        .from('chat_messages')
        .delete()
        .eq('conversation_id', conversationId);

      if (error) throw error;
      return conversationId;
    },
    onSuccess: (conversationId) => {
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
};

// Hook to delete entire conversation (including all messages)
export const useDeleteConversation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      // First delete all messages
      await supabase
        .from('chat_messages')
        .delete()
        .eq('conversation_id', conversationId);

      // Then delete the conversation
      const { error } = await supabase
        .from('chat_conversations')
        .delete()
        .eq('id', conversationId);

      if (error) throw error;
      return conversationId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });
};
