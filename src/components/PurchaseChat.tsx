import { useState, useEffect, useRef } from 'react';
import { Send, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { useCanReview } from '@/hooks/useReviews';
import ReviewModal from './ReviewModal';
import { useNotificationSound } from '@/hooks/useNotificationSound';

interface Message {
  id: string;
  content: string;
  sender_type: string;
  sender_id: string;
  is_auto_message: boolean | null;
  created_at: string;
}

interface UserProfile {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
}

// Function to render text with clickable links
const renderMessageWithLinks = (text: string, isOwn: boolean) => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, index) => {
    if (urlRegex.test(part)) {
      urlRegex.lastIndex = 0;
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline break-all font-medium ${
            isOwn 
              ? 'text-yellow-300 hover:text-yellow-200' 
              : 'text-emerald-400 hover:text-emerald-300'
          }`}
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

interface PurchaseChatProps {
  purchaseId: string;
  productId: string | null;
  productName?: string;
  offerName?: string | null;
}

const PurchaseChat = ({ purchaseId, productId, productName, offerName }: PurchaseChatProps) => {
  const { user } = useAuth();
  const { playNotificationSound } = useNotificationSound();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [adminProfile, setAdminProfile] = useState<UserProfile | null>(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { data: canReviewData } = useCanReview(productId || undefined);

  // Fetch user profile
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url, email')
        .eq('user_id', user.id)
        .single();

      if (profile) {
        setUserProfile(profile);
      }
    };

    fetchUserProfile();

    // Subscribe to realtime profile updates
    const channel = supabase
      .channel('profile-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `user_id=eq.${user?.id}`,
        },
        (payload) => {
          const updated = payload.new as UserProfile;
          setUserProfile(updated);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Fetch seller (owner) profile based on conversation owner_id
  useEffect(() => {
    const fetchSellerProfile = async () => {
      if (!conversationId) return;

      // Get the owner_id from the conversation
      const { data: conversation } = await supabase
        .from('chat_conversations')
        .select('owner_id')
        .eq('id', conversationId)
        .single();

      if (!conversation?.owner_id) return;

      const { data: ownerProfile } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url, email')
        .eq('user_id', conversation.owner_id)
        .single();

      if (ownerProfile) {
        setAdminProfile(ownerProfile);
      }
    };

    fetchSellerProfile();
  }, [conversationId]);

  // Fetch or create conversation
  useEffect(() => {
    const initConversation = async () => {
      if (!user) return;

      setLoading(true);
      try {
        // Get an admin user ID for auto messages
        const { data: adminRole } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'admin')
          .limit(1)
          .maybeSingle();

        const adminUserId = adminRole?.user_id || user.id;

        // Check if conversation exists for this purchase
        const { data: existingConv, error: fetchError } = await supabase
          .from('chat_conversations')
          .select('id')
          .eq('buyer_user_id', user.id)
          .eq('product_id', productId)
          .maybeSingle();

        if (fetchError) throw fetchError;

        let convId: string;

        if (existingConv) {
          convId = existingConv.id;
          setConversationId(convId);
          
          // Check if conversation has any messages, if not, send auto message
          const { data: existingMessages } = await supabase
            .from('chat_messages')
            .select('id')
            .eq('conversation_id', convId)
            .limit(1);

          if (!existingMessages || existingMessages.length === 0) {
            // No messages yet, send auto message if product has one
            if (productId) {
              const { data: product } = await supabase
                .from('products')
                .select('auto_chat_message, has_multiple_offers, offers')
                .eq('id', productId)
                .maybeSingle();

              if (product) {
                let autoMessage: string | null = null;
                
                // If product has multiple offers and we have an offer name, find the specific message
                if (product.has_multiple_offers && offerName && Array.isArray(product.offers)) {
                  const offers = product.offers as Array<{ name: string; auto_chat_message?: string }>;
                  const matchedOffer = offers.find((o) => o.name === offerName);
                  if (matchedOffer?.auto_chat_message) {
                    autoMessage = matchedOffer.auto_chat_message;
                  }
                }
                
                // Fallback to product-level message
                if (!autoMessage && product.auto_chat_message) {
                  autoMessage = product.auto_chat_message;
                }

                if (autoMessage) {
                  await supabase
                    .from('chat_messages')
                    .insert({
                      conversation_id: convId,
                      content: autoMessage,
                      sender_type: 'admin',
                      sender_id: adminUserId,
                      is_auto_message: true,
                    });
                }
              }
            }
          }
        } else {
          // Buscar o owner_id do produto
          let ownerId = adminUserId;
          if (productId) {
            const { data: product } = await supabase
              .from('products')
              .select('owner_id')
              .eq('id', productId)
              .single();
            if (product?.owner_id) ownerId = product.owner_id;
          }

          // Create new conversation using upsert to avoid duplicates
          const { data: newConv, error: createError } = await supabase
            .from('chat_conversations')
            .upsert({
              buyer_user_id: user.id,
              product_id: productId,
              owner_id: ownerId,
              status: 'active',
            }, {
              onConflict: 'buyer_user_id,product_id,owner_id',
              ignoreDuplicates: false,
            })
            .select('id')
            .single();

          if (createError) {
            // If upsert failed due to conflict, fetch the existing conversation
            const { data: existingAfterConflict } = await supabase
              .from('chat_conversations')
              .select('id')
              .eq('buyer_user_id', user.id)
              .eq('product_id', productId)
              .eq('owner_id', ownerId)
              .maybeSingle();
            
            if (existingAfterConflict) {
              convId = existingAfterConflict.id;
              setConversationId(convId);
            } else {
              throw createError;
            }
          } else {
            convId = newConv.id;
            setConversationId(convId);
          }

          // Send auto message for new conversation
          if (productId) {
            const { data: product } = await supabase
              .from('products')
              .select('auto_chat_message, has_multiple_offers, offers')
              .eq('id', productId)
              .maybeSingle();

            if (product) {
              let autoMessage: string | null = null;
              
              // If product has multiple offers and we have an offer name, find the specific message
              if (product.has_multiple_offers && offerName && Array.isArray(product.offers)) {
                const offers = product.offers as Array<{ name: string; auto_chat_message?: string }>;
                const matchedOffer = offers.find((o) => o.name === offerName);
                if (matchedOffer?.auto_chat_message) {
                  autoMessage = matchedOffer.auto_chat_message;
                }
              }
              
              // Fallback to product-level message
              if (!autoMessage && product.auto_chat_message) {
                autoMessage = product.auto_chat_message;
              }

              if (autoMessage) {
                await supabase
                  .from('chat_messages')
                  .insert({
                    conversation_id: convId,
                    content: autoMessage,
                    sender_type: 'admin',
                    sender_id: adminUserId,
                    is_auto_message: true,
                  });
              }
            }
          }
        }
      } catch (error) {
        console.error('Error initializing conversation:', error);
        toast.error('Erro ao carregar chat');
      } finally {
        setLoading(false);
      }
    };

    initConversation();
  }, [user, productId, purchaseId, offerName]);

  // Fetch messages
  useEffect(() => {
    const fetchMessages = async () => {
      if (!conversationId) return;

      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error fetching messages:', error);
        return;
      }

      setMessages(data || []);
      // Mark initial load as complete after fetching messages
      setTimeout(() => setIsInitialLoad(false), 500);
    };

    fetchMessages();
  }, [conversationId]);

  // Subscribe to realtime messages
  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => [...prev, newMsg]);
          
          // Play sound only for messages from admin (not our own messages)
          // and only after initial load
          if (!isInitialLoad && newMsg.sender_id !== user?.id) {
            playNotificationSound();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, user?.id, isInitialLoad, playNotificationSound]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!newMessage.trim() || !conversationId || !user || sending) return;

    setSending(true);
    try {
      const messageContent = newMessage.trim();
      
      const { error } = await supabase.from('chat_messages').insert({
        conversation_id: conversationId,
        content: messageContent,
        sender_type: 'buyer',
        sender_id: user.id,
        is_auto_message: false,
      });

      if (error) throw error;
      setNewMessage('');

      // Send push notification to owner
      if (adminProfile?.user_id && conversationId) {
        try {
          const senderName = userProfile?.full_name || user.email?.split('@')[0] || 'Cliente';
          const response = await supabase.functions.invoke('send-push-notification', {
            body: {
              type: 'new_message',
              ownerId: adminProfile.user_id,
              data: {
                buyerName: senderName,
                buyerEmail: user.email,
                productName: productName,
                conversationId: conversationId,
              },
            },
          });
          
          if (response.error) {
            console.error('Push notification error:', response.error);
          }
        } catch (pushError) {
          console.error('Error sending push notification:', pushError);
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Erro ao enviar mensagem');
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getInitials = (name: string | null, email: string | null) => {
    if (name) {
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }
    if (email) {
      return email[0].toUpperCase();
    }
    return 'U';
  };

  if (loading) {
    return (
      <div className="h-[400px] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[400px] border border-border rounded-lg overflow-hidden">
      {/* Messages */}
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
            Nenhuma mensagem ainda. Inicie uma conversa!
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => {
              const isOwn = msg.sender_id === user?.id;
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isOwn ? 'justify-end' : 'justify-start'}`}
                >
                  {/* Avatar for admin messages (left side) */}
                  {!isOwn && (
                    <Avatar className="h-8 w-8 flex-shrink-0">
                      <AvatarImage 
                        src={adminProfile?.avatar_url || undefined} 
                        alt="Admin" 
                        className="object-cover"
                      />
                      <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">
                        {getInitials(adminProfile?.full_name || null, adminProfile?.email || null) || 'A'}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  
                  <div
                    className={`max-w-[75%] rounded-lg px-3 py-2 ${
                      isOwn
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground'
                    }`}
                  >
                    <p className="text-sm break-words whitespace-pre-wrap">{renderMessageWithLinks(msg.content, isOwn)}</p>
                    <span
                      className={`text-xs ${
                        isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground'
                      }`}
                    >
                      {formatTime(msg.created_at)}
                    </span>
                  </div>

                  {/* Avatar for buyer messages (right side) */}
                  {isOwn && (
                    <Avatar className="h-8 w-8 flex-shrink-0">
                      <AvatarImage 
                        src={userProfile?.avatar_url || undefined} 
                        alt="Seu avatar" 
                        className="object-cover"
                      />
                      <AvatarFallback className="bg-primary/20 text-primary text-xs">
                        {getInitials(userProfile?.full_name || null, user?.email || null)}
                      </AvatarFallback>
                    </Avatar>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Input */}
      <div className="p-3 border-t border-border bg-card">
        {/* Review Button */}
        {productId && canReviewData?.canReview && (
          <div className="mb-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full text-yellow-500 border-yellow-500/50 hover:bg-yellow-500/10"
              onClick={() => setIsReviewModalOpen(true)}
            >
              <Star className="h-4 w-4 mr-2" />
              Avaliar este produto
            </Button>
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex gap-2"
        >
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Digite sua mensagem..."
            className="flex-1"
            disabled={sending}
          />
          <Button type="submit" size="icon" disabled={sending || !newMessage.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {/* Review Modal */}
      {productId && productName && (
        <ReviewModal
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          productId={productId}
          productName={productName}
        />
      )}
    </div>
  );
};

export default PurchaseChat;
