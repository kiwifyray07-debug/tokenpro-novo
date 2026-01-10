import { Zap } from 'lucide-react';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="border-t border-border bg-card mt-16">
      <div className="container py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
                <Zap className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="font-bold text-xl">
                TOKEN PRO <span className="text-primary">™</span>
              </span>
            </Link>
            <p className="text-muted-foreground text-sm">
              Fornecedor de Ferramentas e Materiais Premium
            </p>
          </div>

          {/* Policies */}
          <div className="space-y-4">
            <h4 className="font-semibold">Políticas</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link to="/terms" className="hover:text-primary transition-colors">
                  Termos de serviço
                </Link>
              </li>
              <li>
                <Link to="/cookies" className="hover:text-primary transition-colors">
                  Políticas de Cookies
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-border text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} TOKEN PRO ™. Todos os direitos reservados.
        </div>
      </div>
    </footer>
  );
};

export default Footer;
