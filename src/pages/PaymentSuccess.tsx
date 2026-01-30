import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CheckCircle, MessageCircle, Loader2, Sparkles, Heart, Star, Gift, PartyPopper } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useCart } from '@/contexts/CartContext';

// Confetti particle component
const ConfettiParticle = ({ delay, duration, left, size, color }: { 
  delay: number; 
  duration: number; 
  left: number; 
  size: number;
  color: string;
}) => (
  <div
    className="absolute top-0 animate-confetti pointer-events-none"
    style={{
      left: `${left}%`,
      animationDelay: `${delay}s`,
      animationDuration: `${duration}s`,
    }}
  >
    <div 
      className="rounded-sm"
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        transform: `rotate(${Math.random() * 360}deg)`,
      }}
    />
  </div>
);

// Floating icon component
const FloatingIcon = ({ Icon, delay, x, y }: { 
  Icon: React.ElementType; 
  delay: number; 
  x: number; 
  y: number;
}) => (
  <div
    className="absolute animate-float-icon pointer-events-none"
    style={{
      left: `${x}%`,
      top: `${y}%`,
      animationDelay: `${delay}s`,
    }}
  >
    <Icon className="h-6 w-6 text-primary/40" />
  </div>
);

const PaymentSuccess = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { clearCart } = useCart();
  const [countdown, setCountdown] = useState(5);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isCreatingChat, setIsCreatingChat] = useState(true);
  const [showContent, setShowContent] = useState(false);

  const { purchaseIds, productId, productName, offerName } = location.state || {};

  // Generate confetti particles
  const confettiParticles = useMemo(() => {
    const colors = ['#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#fbbf24', '#f97316'];
    return Array.from({ length: 50 }, (_, i) => ({
      id: i,
      delay: Math.random() * 2,
      duration: 2 + Math.random() * 2,
      left: Math.random() * 100,
      size: 6 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
  }, []);

  // Generate floating icons
  const floatingIcons = useMemo(() => [
    { Icon: Star, delay: 0, x: 10, y: 20 },
    { Icon: Heart, delay: 0.5, x: 85, y: 30 },
    { Icon: Sparkles, delay: 1, x: 15, y: 70 },
    { Icon: Gift, delay: 1.5, x: 80, y: 65 },
    { Icon: PartyPopper, delay: 2, x: 5, y: 45 },
    { Icon: Star, delay: 0.3, x: 90, y: 50 },
  ], []);

  // Trigger content animation
  useEffect(() => {
    const timer = setTimeout(() => setShowContent(true), 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Clear cart after successful payment
    clearCart();
  }, [clearCart]);

  useEffect(() => {
    const createConversation = async () => {
      if (!user?.id || !purchaseIds?.length) {
        setIsCreatingChat(false);
        return;
      }

      try {
        // Get an admin user ID for auto messages
        const { data: adminRole } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'admin')
          .limit(1)
          .maybeSingle();

        const adminUserId = adminRole?.user_id || user.id;

        // Check if conversation already exists for this product and user
        const { data: existingConv } = await supabase
          .from('chat_conversations')
          .select('id')
          .eq('buyer_user_id', user.id)
          .eq('product_id', productId)
          .maybeSingle();

        if (existingConv) {
          setConversationId(existingConv.id);
          setIsCreatingChat(false);
          return;
        }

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

        // Create new conversation using upsert to handle conflicts gracefully
        const { data: newConv, error: convError } = await supabase
          .from('chat_conversations')
          .upsert({
            buyer_user_id: user.id,
            product_id: productId || null,
            owner_id: ownerId,
            status: 'active',
          }, {
            onConflict: 'buyer_user_id,product_id,owner_id',
            ignoreDuplicates: false,
          })
          .select('id')
          .single();

        if (convError) {
          // If upsert failed, try to fetch existing conversation
          const { data: existingAfterConflict } = await supabase
            .from('chat_conversations')
            .select('id')
            .eq('buyer_user_id', user.id)
            .eq('product_id', productId)
            .eq('owner_id', ownerId)
            .maybeSingle();
          
          if (existingAfterConflict) {
            setConversationId(existingAfterConflict.id);
            setIsCreatingChat(false);
            return;
          }
          throw convError;
        }

        setConversationId(newConv.id);

        // Get auto message for product if exists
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
              // Send auto message
              await supabase
                .from('chat_messages')
                .insert({
                  conversation_id: newConv.id,
                  sender_id: adminUserId,
                  sender_type: 'admin',
                  content: autoMessage,
                  is_auto_message: true,
                });
            }
          }
        }

        setIsCreatingChat(false);
      } catch (error) {
        console.error('Error creating conversation:', error);
        setIsCreatingChat(false);
      }
    };

    createConversation();
  }, [user?.id, purchaseIds, productId, offerName]);

  // Countdown timer
  useEffect(() => {
    if (isCreatingChat) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // Navigate to purchase details with chat
          if (purchaseIds?.[0]) {
            navigate(`/purchase/${purchaseIds[0]}`);
          } else {
            navigate('/my-purchases');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [navigate, purchaseIds, isCreatingChat]);

  const handleGoToChat = () => {
    if (purchaseIds?.[0]) {
      navigate(`/purchase/${purchaseIds[0]}`);
    } else {
      navigate('/my-purchases');
    }
  };

  return (
    <main className="container py-16 flex items-center justify-center min-h-[70vh] relative overflow-hidden">
      {/* Confetti animation */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-10">
        {confettiParticles.map((particle) => (
          <ConfettiParticle key={particle.id} {...particle} />
        ))}
      </div>

      {/* Floating icons */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {floatingIcons.map((icon, index) => (
          <FloatingIcon key={index} {...icon} />
        ))}
      </div>

      {/* Glow effect */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[100px] animate-pulse-slow pointer-events-none" />

      <Card 
        className={`max-w-md w-full bg-card/95 backdrop-blur-sm border-primary/20 shadow-2xl shadow-primary/10 relative z-20 transition-all duration-700 ${
          showContent ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'
        }`}
      >
        <CardContent className="p-8 text-center space-y-6">
          {/* Success Icon with animation */}
          <div className="flex justify-center">
            <div className="relative">
              {/* Outer ring pulse */}
              <div className="absolute inset-0 h-24 w-24 rounded-full bg-primary/30 animate-ping" />
              {/* Middle ring */}
              <div className="absolute inset-2 h-20 w-20 rounded-full bg-primary/20 animate-pulse" />
              {/* Icon container */}
              <div className="relative h-24 w-24 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-lg shadow-primary/30 animate-bounce-gentle">
                <CheckCircle className="h-12 w-12 text-primary-foreground drop-shadow-md" />
              </div>
              {/* Sparkle decorations */}
              <Sparkles className="absolute -top-2 -right-2 h-5 w-5 text-yellow-400 animate-spin-slow" />
              <Sparkles className="absolute -bottom-1 -left-1 h-4 w-4 text-yellow-400 animate-spin-slow" style={{ animationDelay: '0.5s' }} />
            </div>
          </div>

          {/* Thank you message with stagger animation */}
          <div 
            className={`space-y-3 transition-all duration-700 delay-300 ${
              showContent ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary via-emerald-400 to-teal-400 bg-clip-text text-transparent">
              Obrigado pela sua compra!
            </h1>
            <p className="text-muted-foreground">
              Seu pagamento foi processado com sucesso.
            </p>
            {productName && (
              <div className="flex items-center justify-center gap-2">
                <Heart className="h-4 w-4 text-red-400 animate-pulse" />
                <p className="text-sm text-primary font-semibold">
                  {productName}
                </p>
              </div>
            )}
          </div>

          {/* Redirect notice with animation */}
          <div 
            className={`bg-gradient-to-br from-secondary to-secondary/50 rounded-xl p-5 space-y-4 border border-primary/10 transition-all duration-700 delay-500 ${
              showContent ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <MessageCircle className="h-5 w-5 text-primary animate-bounce" />
              <span className="font-medium text-foreground">Redirecionando para o chat...</span>
            </div>
            
            {isCreatingChat ? (
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground">Preparando chat...</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-4">
                <div className="relative">
                  {/* Progress ring */}
                  <svg className="h-16 w-16 -rotate-90">
                    <circle
                      cx="32"
                      cy="32"
                      r="28"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                      className="text-primary/20"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="28"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                      strokeDasharray={176}
                      strokeDashoffset={176 - (176 * (5 - countdown)) / 5}
                      className="text-primary transition-all duration-1000 ease-linear"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl font-bold text-primary">
                      {countdown}
                    </span>
                  </div>
                </div>
                <span className="text-sm text-muted-foreground">segundos</span>
              </div>
            )}
          </div>

          {/* Manual button with animation */}
          <button
            onClick={handleGoToChat}
            className={`group w-full py-4 px-6 bg-gradient-to-r from-primary to-emerald-500 hover:from-primary/90 hover:to-emerald-500/90 text-primary-foreground rounded-xl font-semibold transition-all duration-300 flex items-center justify-center gap-3 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:scale-[1.02] active:scale-[0.98] delay-700 ${
              showContent ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <MessageCircle className="h-5 w-5 group-hover:animate-bounce" />
            Ir para o chat agora
            <Sparkles className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>

          <p 
            className={`text-xs text-muted-foreground transition-all duration-700 delay-[800ms] ${
              showContent ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Você também pode acessar sua compra em "Minhas Compras"
          </p>
        </CardContent>
      </Card>

      {/* Custom styles for animations */}
      <style>{`
        @keyframes confetti {
          0% {
            transform: translateY(-10px) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
          }
        }
        
        @keyframes float-icon {
          0%, 100% {
            transform: translateY(0) rotate(0deg);
            opacity: 0.4;
          }
          50% {
            transform: translateY(-20px) rotate(10deg);
            opacity: 0.7;
          }
        }
        
        @keyframes bounce-gentle {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-8px);
          }
        }
        
        @keyframes spin-slow {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        
        @keyframes pulse-slow {
          0%, 100% {
            opacity: 0.3;
            transform: translate(-50%, -50%) scale(1);
          }
          50% {
            opacity: 0.5;
            transform: translate(-50%, -50%) scale(1.1);
          }
        }
        
        .animate-confetti {
          animation: confetti linear forwards;
        }
        
        .animate-float-icon {
          animation: float-icon 3s ease-in-out infinite;
        }
        
        .animate-bounce-gentle {
          animation: bounce-gentle 2s ease-in-out infinite;
        }
        
        .animate-spin-slow {
          animation: spin-slow 4s linear infinite;
        }
        
        .animate-pulse-slow {
          animation: pulse-slow 3s ease-in-out infinite;
        }
      `}</style>
    </main>
  );
};

export default PaymentSuccess;
