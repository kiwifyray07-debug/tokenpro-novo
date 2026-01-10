import { Link } from 'react-router-dom';
import tokenProLogo from '@/assets/token-pro-logo.png';

const Footer = () => {
  return (
    <footer className="border-t border-border bg-card mt-16">
      <div className="container py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center h-10 overflow-hidden rounded-lg bg-[hsl(220,20%,4%)] hover:opacity-90 transition-opacity">
              <img 
                src={tokenProLogo} 
                alt="TOKEN PRO" 
                className="h-10 w-auto object-contain object-left"
                style={{ maxWidth: '180px' }}
              />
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