import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { MessageSquare } from 'lucide-react';

interface ChatConfigSectionProps {
  autoChatMessage: string;
  onAutoChatMessageChange: (value: string) => void;
  productName?: string;
}

// Function to render text with clickable links
const renderMessageWithLinks = (text: string) => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  
  return parts.map((part, index) => {
    if (urlRegex.test(part)) {
      // Reset regex lastIndex
      urlRegex.lastIndex = 0;
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline hover:text-primary/80 break-all"
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

const ChatConfigSection = ({ autoChatMessage, onAutoChatMessageChange, productName }: ChatConfigSectionProps) => {
  const formatTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          Configuração do Chat Pós-Compra
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Configure a mensagem automática que será enviada ao comprador após finalizar o pagamento
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <Label htmlFor="auto_chat_message">Mensagem Automática</Label>
          <Textarea
            id="auto_chat_message"
            value={autoChatMessage}
            onChange={(e) => onAutoChatMessageChange(e.target.value)}
            placeholder={`Exemplo:\n\nObrigado pela compra! 😊\nPara iniciarmos, envie seu link de convite do Lovable.\n\nAbra o Lovable, toque no ícone 🎁 no canto inferior esquerdo, copie o link e cole aqui.\n\nNão achou? Veja o print: https://exemplo.com/print`}
            className="bg-secondary mt-1 min-h-[150px] whitespace-pre-wrap"
            rows={6}
          />
          <p className="text-xs text-muted-foreground mt-1">
            Dica: Use emojis 🎁 e quebras de linha para formatar sua mensagem. Esta mensagem será enviada automaticamente quando o cliente finalizar o pagamento.
          </p>
        </div>

        {/* Chat Preview */}
        {autoChatMessage && (
          <div>
            <Label className="mb-2 block">Pré-visualização do Chat</Label>
            <div className="bg-background border border-border rounded-lg overflow-hidden max-w-md">
              {/* Chat Header */}
              <div className="bg-secondary/50 px-4 py-3 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                    <MessageSquare className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{productName || 'Nome do Produto'}</p>
                    <p className="text-xs text-muted-foreground">Chat do Pedido</p>
                  </div>
                </div>
              </div>

              {/* Chat Messages Area */}
              <div className="p-4 space-y-4 min-h-[200px] max-h-[300px] overflow-y-auto bg-secondary/20">
                {/* System Message */}
                <div className="flex justify-center">
                  <div className="bg-primary/10 text-primary text-xs px-3 py-1 rounded-full">
                    Pagamento confirmado
                  </div>
                </div>

                {/* Auto Message */}
                <div className="flex gap-2">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                    <span className="text-sm">🏪</span>
                  </div>
                  <div className="flex-1">
                    <div className="bg-muted rounded-lg rounded-tl-none px-3 py-2 max-w-[85%] inline-block">
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {renderMessageWithLinks(autoChatMessage)}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1 text-right">
                        {formatTime()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Chat Input Preview */}
              <div className="p-3 border-t border-border bg-background">
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-secondary rounded-lg px-3 py-2">
                    <span className="text-sm text-muted-foreground">Digite sua mensagem...</span>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                    <svg className="w-4 h-4 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ChatConfigSection;
