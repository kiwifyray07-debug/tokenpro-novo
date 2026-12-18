import {
  Search,
  ShoppingCart,
  User,
  Settings,
  LogOut,
  Package,
  X,
  Headphones,
  ExternalLink,
  BadgeCheck,
  Zap,
  FolderKanban,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/hooks/useAuth';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import ProfileSettings from './ProfileSettings';
import tokenProLogo from '@/assets/token-pro-logo.png';

// Discord icon as inline SVG component
const DiscordIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
  </svg>
);

const Header = () => {
  const { totalItems } = useCart();
  const { user, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSearchTerm(searchParams.get('q') || '');
  }, [searchParams]);

  // Design spell: Press '/' anywhere outside inputs to focus search immediately
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        !(document.activeElement as HTMLElement | null)?.isContentEditable
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSearch = (value: string) => {
    setSearchTerm(value);
    if (value.trim()) {
      setSearchParams({ q: value });
    } else {
      setSearchParams({});
    }
    if (window.location.pathname !== '/') {
      navigate(`/?q=${encodeURIComponent(value)}`);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-[#060908]/85 backdrop-blur-xl border-b border-white/[0.06] pt-[env(safe-area-inset-top)]">
      {/* Slim Top Utility Promo Bar */}
      <div className="bg-emerald-950/60 border-b border-emerald-500/15 text-[11px] sm:text-xs">
        <div className="container h-8 flex items-center justify-center sm:justify-between gap-3 px-4">
          <div className="flex items-center gap-2 text-emerald-100/90 truncate">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/20 border border-primary/35 px-2 py-0.5 text-[10px] font-display font-bold uppercase tracking-wider text-emerald-300 shrink-0">
              <Zap className="h-2.5 w-2.5 fill-emerald-300" />
              PIX 24h
            </span>
            <span className="truncate">
              Entrega automática imediata no chat • Garantia e suporte humanizado
            </span>
          </div>
          <a
            href="https://discord.gg/dcfdfnsD"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-medium transition-colors shrink-0"
          >
            <DiscordIcon className="h-3.5 w-3.5" />
            <span>Entrar no Discord</span>
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="container flex h-16 items-center justify-between gap-2 md:gap-4 px-4">
        {/* Logo + Verified Badge */}
        <Link
          to="/"
          className="flex items-center gap-1.5 shrink-0 hover:opacity-90 transition-opacity"
        >
          <img
            src={tokenProLogo}
            alt="TOKEN PRO"
            className="h-9 md:h-11 w-auto object-contain"
          />
          <BadgeCheck
            className="h-4 w-4 text-primary hidden sm:block shrink-0"
            aria-label="Loja verificada"
          />
        </Link>

        {/* Search - Desktop with '/' shortcut hint */}
        <div className="flex-1 max-w-xl hidden md:block">
          <div className="relative group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
            <Input
              ref={searchInputRef}
              type="search"
              placeholder="Buscar streamings, contas, assinaturas..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10 pr-10 h-10 rounded-full bg-white/[0.04] border-white/[0.08] focus:border-primary/50 focus:bg-white/[0.06] transition-all text-sm"
            />
            {!searchTerm && (
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 hidden lg:inline-flex h-5 w-5 items-center justify-center rounded border border-white/10 bg-white/[0.05] font-display text-[11px] text-muted-foreground">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 md:gap-2">
          {/* Search Icon - Mobile */}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden h-9 w-9 rounded-xl hover:bg-white/[0.06]"
            onClick={() => setIsSearchOpen(!isSearchOpen)}
          >
            <Search className="h-4 w-4" />
          </Button>

          {/* Support/Discord Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-2.5 md:px-3 rounded-xl border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/15"
              >
                <Headphones className="h-4 w-4 md:mr-1.5 text-emerald-400" />
                <span className="hidden lg:inline text-xs font-medium">Suporte</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 bg-card border-white/10">
              <DropdownMenuItem asChild>
                <a
                  href="https://discord.gg/dcfdfnsD"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center cursor-pointer"
                >
                  <DiscordIcon className="h-4 w-4 mr-2 text-indigo-400" />
                  <span>Discord Oficial</span>
                  <ExternalLink className="h-3 w-3 ml-auto opacity-50" />
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Cart - Mobile */}
          <Button
            variant="outline"
            size="icon"
            className="relative h-9 w-9 md:hidden rounded-xl border-white/[0.08] bg-white/[0.03]"
            onClick={() => navigate('/cart')}
          >
            <ShoppingCart className="h-4 w-4" />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-1.5 h-5 min-w-5 px-1 rounded-full bg-primary text-primary-foreground text-[11px] flex items-center justify-center font-display font-bold shadow-md">
                {totalItems}
              </span>
            )}
          </Button>

          {/* Cart - Desktop */}
          <Button
            variant="outline"
            size="sm"
            className="relative hidden md:flex h-9 px-3.5 rounded-xl border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] hover:border-primary/30 transition-all"
            onClick={() => navigate('/cart')}
          >
            <ShoppingCart className="h-4 w-4 mr-2 text-emerald-400" />
            <span className="text-xs font-semibold">Carrinho</span>
            {totalItems > 0 && (
              <span className="ml-2 h-5 min-w-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] flex items-center justify-center font-display font-bold">
                {totalItems}
              </span>
            )}
          </Button>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="default"
                  size="sm"
                  className="h-9 px-3.5 rounded-xl btn-glow font-semibold text-xs"
                >
                  <User className="h-4 w-4 md:mr-1.5" />
                  <span className="hidden md:inline max-w-[110px] truncate">
                    {user.email?.split('@')[0]}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 bg-card border-white/10">
                {!isAdmin && (
                  <>
                    <DropdownMenuItem onClick={() => setIsProfileOpen(true)}>
                      <User className="h-4 w-4 mr-2" />
                      Meu Perfil
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/my-purchases')}>
                      <Package className="h-4 w-4 mr-2" />
                      Minhas Compras
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}

                {isAdmin && (
                  <>
                    <DropdownMenuItem onClick={() => navigate('/admin')}>
                      <Settings className="h-4 w-4 mr-2 text-primary" />
                      Painel Admin
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/admin/categories')}>
                      <FolderKanban className="h-4 w-4 mr-2 text-emerald-400" />
                      Gerenciar Categorias
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/my-purchases')}>
                      <Package className="h-4 w-4 mr-2" />
                      Minhas Compras
                    </DropdownMenuItem>
                  </>
                )}

                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut} className="text-red-400 focus:text-red-300">
                  <LogOut className="h-4 w-4 mr-2" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              variant="default"
              size="sm"
              className="h-9 px-4 rounded-xl btn-glow font-semibold text-xs"
              onClick={() => navigate('/login')}
            >
              <User className="h-4 w-4 md:mr-1.5" />
              <span className="hidden md:inline">Entrar</span>
            </Button>
          )}
        </div>
      </div>

      {/* Search Bar - Mobile (expandable) */}
      {isSearchOpen && (
        <div className="md:hidden px-4 pb-3 animate-fade-in">
          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Buscar produto..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10 rounded-full bg-white/[0.05] border-white/10 focus:border-primary/50"
                autoFocus
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0 rounded-xl"
              onClick={() => setIsSearchOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Profile Settings Modal */}
      <ProfileSettings isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </header>
  );
};

export default Header;
