import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, MessageSquare, User, Package, Trash2, MoreVertical, Eraser, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/hooks/useAuth';
import { 
  useConversations, 
  useConversationMessages, 
  useSendMessage, 
  useMarkConversationAsRead, 
  useDeleteMessage,
  useClearConversation,
  useDeleteConversation,
  ChatConversation 
} from '@/hooks/useChats';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

// Helper function to get initials
const getInitials = (name: string | null, email: string | null) => {
  if (name) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
  if (email) {
    return email[0].toUpperCase();
  }
  return 'U';
};

// Function to render text with clickable links - accepts isAdminMessage to style appropriately
const renderMessageWithLinks = (text: string, isAdminMessage: boolean = false) => {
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
            isAdminMessage 
              ? 'text-white/90 hover:text-white' 
              : 'text-blue-400 hover:text-blue-300'
          }`}
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

interface AdminProfile {
  avatar_url: string | null;
  full_name: string | null;
}

const AdminChats = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: authLoading, user } = useAuth();
  const { playNotificationSound } = useNotificationSound();
  const { data: conversations, isLoading: conversationsLoading } = useConversations();
  const [selectedConversation, setSelectedConversation] = useState<ChatConversation | null>(null);
  const { data: messages, isLoading: messagesLoading } = useConversationMessages(selectedConversation?.id || null);
  const sendMessage = useSendMessage();
  const markAsRead = useMarkConversationAsRead();
  const deleteMessage = useDeleteMessage();
  const clearConversation = useClearConversation();
  const deleteConversation = useDeleteConversation();
  const [messageInput, setMessageInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const previousMessagesCountRef = useRef<number>(0);
  
  // Delete states
  const [messageToDelete, setMessageToDelete] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showDeleteConversation, setShowDeleteConversation] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Handle selecting a conversation and marking it as read
  const handleSelectConversation = (conv: ChatConversation) => {
    setSelectedConversation(conv);
    // Mark as read when opening
    if (conv.unread_count && conv.unread_count > 0) {
      markAsRead.mutate(conv.id);
    }
  };

  // Fetch admin profile and subscribe to updates
  useEffect(() => {
    if (!user) return;

    const fetchAdminProfile = async () => {
      const { data: profile } = await supabase
        .from('profiles')
        .select('avatar_url, full_name')
        .eq('user_id', user.id)
        .single();
      
      if (profile) {
        setAdminProfile(profile);
      }
    };

    fetchAdminProfile();

    // Subscribe to realtime profile updates for the admin
    const channel = supabase
      .channel('admin-profile-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const updated = payload.new as AdminProfile;
          setAdminProfile(updated);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Scroll to top and redirect if not authorized
  useEffect(() => {
    // Scroll to top when page loads
    window.scrollTo(0, 0);
    
    if (!authLoading && !user) {
      navigate('/login');
    } else if (!authLoading && !isAdmin) {
      navigate('/');
    }
  }, [isAdmin, authLoading, user, navigate]);

  // Scroll to top when selecting a conversation
  useEffect(() => {
    if (selectedConversation) {
      window.scrollTo(0, 0);
    }
  }, [selectedConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    
    // Play notification sound when new messages from buyers arrive
    if (messages && messages.length > previousMessagesCountRef.current) {
      const newMessages = messages.slice(previousMessagesCountRef.current);
      const hasNewBuyerMessage = newMessages.some(
        msg => msg.sender_type === 'buyer'
      );
      
      if (hasNewBuyerMessage && previousMessagesCountRef.current > 0) {
        playNotificationSound();
      }
    }
    
    previousMessagesCountRef.current = messages?.length || 0;
  }, [messages, playNotificationSound]);

  const handleSendMessage = async () => {
    if (!messageInput.trim() || !selectedConversation || !user) return;

    await sendMessage.mutateAsync({
      conversationId: selectedConversation.id,
      content: messageInput.trim(),
      senderId: user.id,
      senderType: 'admin',
    });

    setMessageInput('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Delete handlers
  const handleDeleteMessage = async () => {
    if (!messageToDelete || !selectedConversation) return;
    
    try {
      await deleteMessage.mutateAsync({ 
        messageId: messageToDelete, 
        conversationId: selectedConversation.id 
      });
      toast.success('Mensagem excluída');
    } catch (error) {
      toast.error('Erro ao excluir mensagem');
    }
    setMessageToDelete(null);
  };

  const handleClearConversation = async () => {
    if (!selectedConversation) return;
    
    try {
      await clearConversation.mutateAsync(selectedConversation.id);
      toast.success('Histórico de mensagens limpo');
    } catch (error) {
      toast.error('Erro ao limpar conversa');
    }
    setShowClearConfirm(false);
  };

  const handleDeleteConversation = async () => {
    if (!selectedConversation) return;
    
    const buyerName = selectedConversation.buyer_profile?.full_name || 'Comprador';
    if (deleteConfirmName.trim().toLowerCase() !== buyerName.toLowerCase()) {
      toast.error('Nome incorreto. Digite o nome exatamente como aparece.');
      return;
    }
    
    try {
      await deleteConversation.mutateAsync(selectedConversation.id);
      toast.success('Conversa excluída permanentemente');
      setSelectedConversation(null);
    } catch (error) {
      toast.error('Erro ao excluir conversa');
    }
    setShowDeleteConversation(false);
    setDeleteConfirmName('');
  };

  const formatMessageTime = (dateStr: string) => {
    return format(new Date(dateStr), 'HH:mm', { locale: ptBR });
  };

  const formatConversationDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return format(date, 'HH:mm', { locale: ptBR });
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Ontem';
    } else {
      return format(date, 'dd/MM', { locale: ptBR });
    }
  };

  if (authLoading || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      {/* Header */}
      <div className="bg-card border-b border-border px-4 py-3 flex-shrink-0">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-xl font-bold">Chats</h1>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Conversations List */}
        <div className="w-80 border-r border-border bg-card flex-shrink-0 overflow-hidden flex flex-col" style={{ maxWidth: '320px' }}>
          {/* Search Bar */}
          <div className="p-3 border-b border-border flex-shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar conversa..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-9"
              />
              {searchQuery && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={() => setSearchQuery('')}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          
          <ScrollArea className="flex-1 w-full">
            {conversationsLoading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : conversations?.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground px-4">
                <MessageSquare className="h-12 w-12 mb-2 opacity-50" />
                <p className="text-center">Nenhuma conversa ainda</p>
                <p className="text-sm text-center mt-1">
                  As conversas aparecerão aqui quando os compradores finalizarem um pagamento
                </p>
              </div>
            ) : (() => {
              const filteredConversations = conversations?.filter((conv) => {
                if (!searchQuery.trim()) return true;
                const query = searchQuery.toLowerCase();
                const buyerName = conv.buyer_profile?.full_name?.toLowerCase() || '';
                const buyerEmail = conv.buyer_profile?.email?.toLowerCase() || '';
                const productName = conv.product?.name?.toLowerCase() || '';
                const lastMessage = conv.last_message?.content?.toLowerCase() || '';
                return buyerName.includes(query) || buyerEmail.includes(query) || productName.includes(query) || lastMessage.includes(query);
              });
              
              if (filteredConversations?.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center h-48 text-muted-foreground px-4">
                    <Search className="h-12 w-12 mb-2 opacity-50" />
                    <p className="text-center">Nenhuma conversa encontrada</p>
                    <p className="text-sm text-center mt-1">
                      Tente buscar por outro nome, email ou produto
                    </p>
                  </div>
                );
              }
              
              return (
                <div className="divide-y divide-border w-full overflow-hidden">
                  {filteredConversations?.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => handleSelectConversation(conv)}
                    className={`w-full p-3 text-left hover:bg-secondary/50 transition-colors cursor-pointer overflow-hidden ${
                      selectedConversation?.id === conv.id ? 'bg-secondary' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3 w-full overflow-hidden">
                      <Avatar className="h-12 w-12 flex-shrink-0">
                        <AvatarImage 
                          src={conv.buyer_profile?.avatar_url || undefined} 
                          alt={conv.buyer_profile?.full_name || 'Comprador'} 
                          className="object-cover"
                        />
                        <AvatarFallback className="bg-primary/20 text-primary">
                          {getInitials(conv.buyer_profile?.full_name || null, conv.buyer_profile?.email || null)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 overflow-hidden" style={{ maxWidth: 'calc(320px - 48px - 24px - 24px)' }}>
                        {/* Row 1: Name + Time */}
                        <div className="flex items-center gap-2 overflow-hidden">
                          <span className={`truncate ${conv.unread_count && conv.unread_count > 0 ? 'font-bold text-foreground' : 'font-medium'}`} style={{ maxWidth: '140px' }}>
                            {conv.buyer_profile?.full_name || 'Comprador'}
                          </span>
                          <span className="text-xs text-muted-foreground flex-shrink-0 ml-auto">
                            {formatConversationDate(conv.updated_at)}
                          </span>
                        </div>
                        
                        {/* Row 2: Product */}
                        {conv.product && (
                          <div className="flex items-center gap-1 mt-0.5 overflow-hidden">
                            <Package className="h-3 w-3 text-primary flex-shrink-0" />
                            <span className="text-xs text-primary truncate" style={{ maxWidth: '180px' }}>
                              {conv.product.name}
                            </span>
                          </div>
                        )}
                        
                        {/* Row 3: Last message + Unread badge */}
                        <div className="flex items-center gap-2 mt-1 overflow-hidden">
                          <span className={`text-sm truncate flex-1 ${conv.unread_count && conv.unread_count > 0 ? 'text-foreground' : 'text-muted-foreground'}`} style={{ maxWidth: '160px' }}>
                            {conv.last_message ? (
                              <>
                                {conv.last_message.sender_type === 'admin' && '~ '}
                                {conv.last_message.content}
                              </>
                            ) : (
                              'Nenhuma mensagem'
                            )}
                          </span>
                          {/* WhatsApp-style unread counter */}
                          {conv.unread_count && conv.unread_count > 0 && (
                            <span className="flex-shrink-0 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#25D366] text-white text-xs font-bold px-1.5">
                              {conv.unread_count > 99 ? '99+' : conv.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  ))}
                </div>
              );
            })()}
          </ScrollArea>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
          {selectedConversation ? (
            <>
              {/* Chat Header */}
              <div className="bg-card border-b border-border px-4 py-3">
                <div className="flex items-center gap-3">
                  {/* Back button to deselect conversation */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedConversation(null)}
                    className="flex-shrink-0"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </Button>
                  <Avatar className="h-10 w-10 flex-shrink-0">
                    <AvatarImage 
                      src={selectedConversation.buyer_profile?.avatar_url || undefined} 
                      alt={selectedConversation.buyer_profile?.full_name || 'Comprador'} 
                      className="object-cover"
                    />
                    <AvatarFallback className="bg-primary/20 text-primary">
                      {getInitials(selectedConversation.buyer_profile?.full_name || null, selectedConversation.buyer_profile?.email || null)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="font-semibold">
                      {selectedConversation.buyer_profile?.full_name || 'Comprador'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {selectedConversation.buyer_profile?.email || 'Sem email'}
                    </p>
                    {selectedConversation.product && (
                      <p className="text-xs text-primary mt-0.5">
                        Produto: {selectedConversation.product.name}
                      </p>
                    )}
                  </div>
                  
                  {/* Chat Actions Menu */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreVertical className="h-5 w-5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setShowClearConfirm(true)}>
                        <Eraser className="h-4 w-4 mr-2" />
                        Limpar histórico
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        onClick={() => setShowDeleteConversation(true)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Excluir conversa
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* Messages Area */}
              <ScrollArea className="flex-1 p-4 bg-secondary/20">
                {messagesLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : messages?.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                    <MessageSquare className="h-12 w-12 mb-2 opacity-50" />
                    <p>Nenhuma mensagem ainda</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {messages?.map((message) => {
                      const isAdmin = message.sender_type === 'admin';
                      return (
                        <div
                          key={message.id}
                          className={`group flex items-end gap-2 ${
                            isAdmin ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {/* Buyer avatar (left side) */}
                          {!isAdmin && (
                            <Avatar className="h-8 w-8 flex-shrink-0">
                              <AvatarImage 
                                src={selectedConversation?.buyer_profile?.avatar_url || undefined} 
                                alt={selectedConversation?.buyer_profile?.full_name || 'Comprador'} 
                                className="object-cover"
                              />
                              <AvatarFallback className="bg-muted text-muted-foreground text-xs">
                                {getInitials(selectedConversation?.buyer_profile?.full_name || null, selectedConversation?.buyer_profile?.email || null)}
                              </AvatarFallback>
                            </Avatar>
                          )}

                          {/* Delete button on left for admin messages */}
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => setMessageToDelete(message.id)}
                            >
                              <Trash2 className="h-3 w-3 text-muted-foreground" />
                            </Button>
                          )}

                          <div
                            className={`max-w-[70%] rounded-lg px-4 py-2 ${
                              isAdmin
                                ? 'bg-primary text-primary-foreground rounded-br-none'
                                : 'bg-muted rounded-bl-none'
                            }`}
                          >
                            {message.is_auto_message && (
                              <Badge variant="secondary" className="mb-1 text-xs">
                                Automática
                              </Badge>
                            )}
                            <p className="text-sm whitespace-pre-wrap break-words">
                              {renderMessageWithLinks(message.content, isAdmin)}
                            </p>
                            <p
                              className={`text-[10px] mt-1 text-right ${
                                isAdmin
                                  ? 'text-primary-foreground/70'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              {formatMessageTime(message.created_at)}
                            </p>
                          </div>

                          {/* Delete button on right for buyer messages */}
                          {!isAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => setMessageToDelete(message.id)}
                            >
                              <Trash2 className="h-3 w-3 text-muted-foreground" />
                            </Button>
                          )}

                          {/* Admin avatar (right side) */}
                          {isAdmin && (
                            <Avatar className="h-8 w-8 flex-shrink-0">
                              <AvatarImage 
                                src={adminProfile?.avatar_url || undefined} 
                                alt="Admin" 
                                className="object-cover"
                              />
                              <AvatarFallback className="bg-primary/20 text-primary text-xs">
                                {getInitials(adminProfile?.full_name || null, null) || 'A'}
                              </AvatarFallback>
                            </Avatar>
                          )}
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </ScrollArea>

              {/* Message Input */}
              <div className="bg-card border-t border-border p-4">
                <div className="flex items-center gap-2">
                  <Input
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Digite sua mensagem..."
                    className="flex-1"
                    disabled={sendMessage.isPending}
                  />
                  <Button
                    onClick={handleSendMessage}
                    disabled={!messageInput.trim() || sendMessage.isPending}
                    size="icon"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground bg-secondary/10">
              <MessageSquare className="h-16 w-16 mb-4 opacity-50" />
              <p className="text-lg">Selecione uma conversa</p>
              <p className="text-sm mt-1">Escolha uma conversa à esquerda para começar</p>
            </div>
          )}
        </div>
      </div>

      {/* Delete Message Confirmation */}
      <AlertDialog open={!!messageToDelete} onOpenChange={(open) => !open && setMessageToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir mensagem?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir esta mensagem? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteMessage}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Clear Conversation Confirmation */}
      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Limpar histórico de mensagens?</AlertDialogTitle>
            <AlertDialogDescription>
              Todas as mensagens desta conversa serão excluídas permanentemente. 
              O contato continuará na lista de conversas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleClearConversation}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Limpar histórico
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Conversation Dialog (requires typing name) */}
      <Dialog open={showDeleteConversation} onOpenChange={(open) => {
        if (!open) {
          setShowDeleteConversation(false);
          setDeleteConfirmName('');
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">Excluir conversa permanentemente</DialogTitle>
            <DialogDescription>
              Esta ação irá excluir a conversa e todo o histórico de mensagens com{' '}
              <span className="font-semibold text-foreground">
                {selectedConversation?.buyer_profile?.full_name || 'Comprador'}
              </span>.
              <br /><br />
              Para confirmar, digite o nome do contato abaixo:
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder={selectedConversation?.buyer_profile?.full_name || 'Comprador'}
              value={deleteConfirmName}
              onChange={(e) => setDeleteConfirmName(e.target.value)}
              className="bg-secondary"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowDeleteConversation(false);
              setDeleteConfirmName('');
            }}>
              Cancelar
            </Button>
            <Button 
              variant="destructive"
              onClick={handleDeleteConversation}
              disabled={deleteConfirmName.trim().toLowerCase() !== (selectedConversation?.buyer_profile?.full_name || 'Comprador').toLowerCase()}
            >
              Excluir conversa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminChats;
