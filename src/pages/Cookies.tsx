import { ArrowLeft, Cookie } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

const Cookies = () => {
  return (
    <main className="container max-w-3xl py-10 px-4 animate-fade-in">
      <div className="mb-8 flex items-center gap-3">
        <Button asChild variant="outline" size="icon" className="rounded-xl border-white/10">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold">Política de Cookies</h1>
          <p className="text-sm text-muted-foreground">Última atualização: {new Date().getFullYear()}</p>
        </div>
      </div>

      <div className="vault-card p-6 md:p-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div className="flex items-center gap-2 text-primary font-medium">
          <Cookie className="h-5 w-5" />
          <span>Como utilizamos cookies e armazenamento local</span>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold text-foreground">1. Cookies Essenciais</h2>
          <p>
            Utilizamos cookies e armazenamento local do navegador estritamente necessários para manter sua sessão
            autenticada, preservar os itens do seu carrinho e garantir o funcionamento seguro do checkout.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold text-foreground">2. Preferências e Notificações</h2>
          <p>
            Caso você autorize notificações no navegador, armazenamos apenas o identificador necessário para entregar
            alertas de atualização dos seus pedidos e mensagens do suporte.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold text-foreground">3. Gerenciamento</h2>
          <p>
            Você pode limpar ou bloquear cookies a qualquer momento nas configurações do seu navegador. A desativação de
            cookies essenciais pode impedir o login ou a persistência do carrinho de compras.
          </p>
        </section>
      </div>
    </main>
  );
};

export default Cookies;
