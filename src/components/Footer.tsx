import { Link } from 'react-router-dom';
import { ShieldCheck, Zap, Headphones, ExternalLink, Lock } from 'lucide-react';
import tokenProLogo from '@/assets/token-pro-logo.png';
import PixLogo from '@/components/icons/PixLogo';

const Footer = () => {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.07] bg-[#050807] mt-20">
      {/* Subtle top emerald accent line */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

      <div className="container relative z-10 py-14 px-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Column 1: Brand */}
          <div className="lg:col-span-4 space-y-4">
            <Link
              to="/"
              className="inline-flex items-center overflow-hidden rounded-lg hover:opacity-90 transition-opacity"
            >
              <img
                src={tokenProLogo}
                alt="TOKEN PRO"
                className="h-10 md:h-11 w-auto object-contain"
              />
            </Link>
            <p className="text-muted-foreground text-sm leading-relaxed max-w-xs">
              Sua plataforma confiável de assinaturas, streamings e produtos digitais com liberação automática 24h via PIX.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a
                href="https://discord.gg/dcfdfnsD"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs font-medium text-foreground hover:border-primary/40 hover:bg-primary/10 hover:text-emerald-300 transition-all"
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>Comunidade Discord</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            </div>
          </div>

          {/* Column 2: Loja */}
          <div className="lg:col-span-2 space-y-3.5">
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-foreground">
              Loja
            </h4>
            <ul className="space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link to="/" className="hover:text-primary transition-colors">
                  Início
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-primary transition-colors">
                  Carrinho
                </Link>
              </li>
              <li>
                <Link to="/my-purchases" className="hover:text-primary transition-colors">
                  Minhas Compras
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Políticas */}
          <div className="lg:col-span-2 space-y-3.5">
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-foreground">
              Políticas
            </h4>
            <ul className="space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link to="/terms" className="hover:text-primary transition-colors">
                  Termos de Serviço
                </Link>
              </li>
              <li>
                <Link to="/cookies" className="hover:text-primary transition-colors">
                  Política de Cookies
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Compra Segura Card */}
          <div className="lg:col-span-4">
            <div className="vault-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-semibold flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  Compra 100% Segura
                </span>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#32BCAD]/15 border border-[#32BCAD]/30 text-[11px] font-semibold text-[#5eead4]">
                  <PixLogo size={13} />
                  <span>PIX</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                  <Zap className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Envio na hora</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                  <Lock className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Dados protegidos</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Row */}
        <div className="mt-12 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} TOKEN PRO™. Todos os direitos reservados.</span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            Sistema de entrega automática operacional
          </span>
        </div>
      </div>

      {/* Subtle oversized architectural watermark wordmark (Black Water inspired) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none text-center font-display font-bold tracking-[0.2em] text-[13vw] sm:text-[10vw] leading-none text-white/[0.025] -mb-[2.5vw] overflow-hidden"
      >
        TOKEN PRO
      </div>
    </footer>
  );
};

export default Footer;
