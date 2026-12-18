import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

const Terms = () => {
  return (
    <main className="container max-w-3xl py-10 px-4 animate-fade-in">
      <div className="mb-8 flex items-center gap-3">
        <Button asChild variant="outline" size="icon" className="rounded-xl border-white/10">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold">Termos de Serviço</h1>
          <p className="text-sm text-muted-foreground">Última atualização: {new Date().getFullYear()}</p>
        </div>
      </div>

      <div className="vault-card p-6 md:p-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div className="flex items-center gap-2 text-primary font-medium">
          <ShieldCheck className="h-5 w-5" />
          <span>Transparência e segurança em cada pedido</span>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold text-foreground">1. Entrega dos Produtos Digitais</h2>
          <p>
            Os produtos marcados com <strong>Entrega Automática</strong> são liberados automaticamente no chat da sua
            compra logo após a confirmação do pagamento via PIX. Para produtos com entrega manual, o envio é realizado
            pelo suporte no menor prazo possível.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold text-foreground">2. Uso Adequado e Regras</h2>
          <p>
            Cada produto possui instruções específicas na página de detalhes e no chat pós-compra. O descumprimento das
            regras de uso (como alteração de senha ou dados em contas compartilhadas) pode implicar na perda da garantia.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold text-foreground">3. Garantia e Suporte</h2>
          <p>
            Oferecemos suporte dedicado através do chat interno do pedido e da nossa comunidade oficial no Discord. Caso
            ocorra qualquer imprevisto técnico dentro do prazo de garantia, nossa equipe realizará a reposição ou
            assistência necessária.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold text-foreground">4. Reembolsos</h2>
          <p>
            Por se tratar de bens digitais com entrega imediata de credenciais, reembolsos são analisados mediante
            verificação técnica pelo suporte caso o produto entregue apresente defeito que não possa ser solucionado ou
            substituído.
          </p>
        </section>
      </div>
    </main>
  );
};

export default Terms;
