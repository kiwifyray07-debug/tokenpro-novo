import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Check, X, Loader2, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import PixLogo from './PixLogo';
import { supabase } from '@/integrations/supabase/client';

interface PixPaymentData {
  payment_id: string;
  status: string;
  qr_code: string;
  qr_code_base64: string;
  ticket_url: string;
  expiration_date: string;
  purchase_ids?: string[];
}

interface PixPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  paymentData: PixPaymentData | null;
  amount: number;
  isLoading?: boolean;
  error?: string | null;
  productId?: string;
  productName?: string;
  offerName?: string | null;
}

const PixPaymentModal = ({ 
  isOpen, 
  onClose, 
  paymentData, 
  amount,
  isLoading = false,
  error = null,
  productId,
  productName,
  offerName,
}: PixPaymentModalProps) => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [isPaymentApproved, setIsPaymentApproved] = useState(false);

  const formatPrice = (price: number) => {
    return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const handleCopyCode = async () => {
    if (!paymentData?.qr_code) return;
    
    try {
      await navigator.clipboard.writeText(paymentData.qr_code);
      setCopied(true);
      toast.success('Código PIX copiado!');
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      toast.error('Erro ao copiar código');
    }
  };

  // Check payment status periodically
  const checkPaymentStatus = useCallback(async () => {
    if (!paymentData?.purchase_ids?.length) return;

    try {
      const { data: purchase } = await supabase
        .from('purchases')
        .select('payment_status')
        .eq('id', paymentData.purchase_ids[0])
        .single();

      if (purchase) {
        setPaymentStatus(purchase.payment_status);
        if (purchase.payment_status === 'approved') {
          setIsPaymentApproved(true);
          // Navigate to success page
          setTimeout(() => {
            navigate('/payment-success', {
              state: {
                purchaseIds: paymentData.purchase_ids,
                productId,
                productName,
                offerName,
              },
            });
          }, 1000);
        }
      }
    } catch (error) {
      console.error('Error checking payment status:', error);
    }
  }, [paymentData?.purchase_ids, navigate, productId, productName, offerName]);

  // Set up polling for payment status
  useEffect(() => {
    if (!isOpen || !paymentData?.purchase_ids?.length || isPaymentApproved) return;

    // Check immediately
    checkPaymentStatus();

    // Then check every 5 seconds
    const interval = setInterval(checkPaymentStatus, 5000);

    return () => clearInterval(interval);
  }, [isOpen, paymentData?.purchase_ids, checkPaymentStatus, isPaymentApproved]);

  // Reset states when modal closes
  useEffect(() => {
    if (!isOpen) {
      setCopied(false);
      setPaymentStatus(null);
      setIsPaymentApproved(false);
    }
  }, [isOpen]);

  // Handle manual confirmation (for testing or if webhook fails)
  const handleManualConfirm = () => {
    navigate('/payment-success', {
      state: {
        purchaseIds: paymentData?.purchase_ids,
        productId,
        productName,
        offerName,
      },
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-card border-border max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PixLogo size={24} />
            Pagamento PIX
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
              <p className="text-muted-foreground">Gerando QR Code...</p>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-center justify-center py-8">
              <div className="h-12 w-12 rounded-full bg-destructive/20 flex items-center justify-center mb-4">
                <X className="h-6 w-6 text-destructive" />
              </div>
              <p className="text-destructive font-medium mb-2">Erro ao gerar pagamento</p>
              <p className="text-muted-foreground text-sm text-center">{error}</p>
              <Button variant="outline" className="mt-4" onClick={onClose}>
                Tentar novamente
              </Button>
            </div>
          )}

          {isPaymentApproved && (
            <div className="flex flex-col items-center justify-center py-8">
              <div className="h-16 w-16 rounded-full bg-green-500/20 flex items-center justify-center mb-4 animate-pulse">
                <CheckCircle className="h-10 w-10 text-green-500" />
              </div>
              <p className="text-green-500 font-bold text-lg mb-2">Pagamento Aprovado!</p>
              <p className="text-muted-foreground text-sm">Redirecionando...</p>
            </div>
          )}

          {!isLoading && !error && paymentData && !isPaymentApproved && (
            <>
              {/* Amount */}
              <div className="text-center">
                <p className="text-sm text-muted-foreground">Valor a pagar</p>
                <p className="text-3xl font-bold text-primary">{formatPrice(amount)}</p>
              </div>

              {/* QR Code */}
              <div className="flex justify-center">
                <div className="bg-white p-4 rounded-lg">
                  {paymentData.qr_code_base64 ? (
                    <img 
                      src={`data:image/png;base64,${paymentData.qr_code_base64}`}
                      alt="QR Code PIX"
                      className="h-48 w-48"
                    />
                  ) : (
                    <div className="h-48 w-48 flex items-center justify-center bg-muted">
                      <p className="text-xs text-muted-foreground">QR Code</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Instructions */}
              <div className="text-center space-y-2">
                <p className="text-sm font-medium">Escaneie o QR Code acima</p>
                <p className="text-xs text-muted-foreground">
                  Ou copie o código PIX abaixo e cole no app do seu banco
                </p>
              </div>

              {/* Copy Button */}
              <Button 
                variant="outline" 
                className="w-full" 
                onClick={handleCopyCode}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 mr-2 text-primary" />
                    Código copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" />
                    Copiar código PIX
                  </>
                )}
              </Button>

              {/* Status */}
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    Aguardando pagamento...
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  ID: {paymentData.payment_id}
                </p>
              </div>

              {/* Manual confirm button (for testing) */}
              <Button 
                variant="ghost" 
                size="sm" 
                className="w-full text-xs"
                onClick={handleManualConfirm}
              >
                Já fiz o pagamento
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PixPaymentModal;
