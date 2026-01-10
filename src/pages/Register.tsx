import { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, User, Zap, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

interface LocationState {
  prefillName?: string;
  prefillEmail?: string;
  acceptedTerms?: boolean;
  returnTo?: string;
}

const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signUp, user } = useAuth();
  
  // Get prefilled data from location state
  const locationState = location.state as LocationState | null;
  
  const [name, setName] = useState(locationState?.prefillName || '');
  const [email, setEmail] = useState(locationState?.prefillEmail || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFromCheckout, setIsFromCheckout] = useState(false);

  // Check if coming from checkout
  useEffect(() => {
    if (locationState?.prefillName || locationState?.prefillEmail) {
      setIsFromCheckout(true);
    }
  }, [locationState]);

  // Redirect if already logged in - pass data back to cart
  useEffect(() => {
    if (user) {
      const returnTo = locationState?.returnTo || '/';
      
      // If returning to cart, pass the prefilled data back
      if (returnTo === '/cart' && isFromCheckout) {
        navigate(returnTo, {
          state: {
            prefillName: locationState?.prefillName,
            prefillEmail: locationState?.prefillEmail,
            acceptedTerms: locationState?.acceptedTerms,
          },
        });
      } else {
        navigate(returnTo);
      }
    }
  }, [user, navigate, locationState, isFromCheckout]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (password !== confirmPassword) {
      toast.error('As senhas não coincidem');
      return;
    }

    if (password.length < 6) {
      toast.error('A senha deve ter pelo menos 6 caracteres');
      return;
    }

    setIsLoading(true);
    
    const { error } = await signUp(email, password, name);
    
    if (error) {
      toast.error('Erro ao criar conta: ' + error.message);
    } else {
      toast.success('Conta criada com sucesso!');
      // Navigation is handled by the useEffect watching user state
    }
    
    setIsLoading(false);
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-8 bg-background relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Glass Card */}
        <div className="backdrop-blur-xl bg-card/80 border border-border/50 rounded-2xl p-8 shadow-2xl shadow-black/20 animate-fade-in">
          {/* Logo */}
          <div className="text-center mb-8">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="relative">
                <div className="absolute inset-0 bg-primary/50 blur-xl group-hover:blur-2xl transition-all duration-300" />
                <div className="relative flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 shadow-lg shadow-primary/30">
                  <Zap className="h-7 w-7 text-primary-foreground" />
                </div>
              </div>
              <span className="text-xl font-bold">TOKEN PRO</span>
            </Link>
            <h1 className="text-2xl font-bold mt-6 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
              {isFromCheckout ? 'Crie sua conta para continuar' : 'Criar sua conta'}
            </h1>
            <p className="text-muted-foreground mt-2">
              {isFromCheckout 
                ? 'Finalize seu cadastro para gerar o pagamento PIX'
                : 'Cadastre-se para começar a comprar'}
            </p>
            {isFromCheckout && (
              <div className="mt-3 inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1.5 rounded-full text-xs font-medium">
                <Sparkles className="h-3 w-3" />
                Nome e e-mail já preenchidos
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleRegister} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium text-foreground/90">
                Nome completo
              </label>
              <div className="relative group">
                <div className="absolute inset-0 bg-primary/20 rounded-lg blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="Seu nome"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="pl-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium text-foreground/90">
                E-mail
              </label>
              <div className="relative group">
                <div className="absolute inset-0 bg-primary/20 rounded-lg blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium text-foreground/90">
                Senha
              </label>
              <div className="relative group">
                <div className="absolute inset-0 bg-primary/20 rounded-lg blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-11 pr-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="confirmPassword" className="text-sm font-medium text-foreground/90">
                Confirmar senha
              </label>
              <div className="relative group">
                <div className="absolute inset-0 bg-primary/20 rounded-lg blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                    required
                    minLength={6}
                  />
                </div>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary shadow-lg shadow-primary/30 hover:shadow-primary/40 transition-all duration-300"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Criando conta...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Criar conta
                </span>
              )}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border/50" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-card/80 px-3 text-muted-foreground">ou</span>
            </div>
          </div>

          {/* Login Link */}
          <div className="text-center">
            <span className="text-muted-foreground text-sm">Já tem uma conta? </span>
            <Link 
              to="/login" 
              className="text-primary hover:text-primary/80 font-semibold hover:underline transition-colors"
            >
              Entrar
            </Link>
          </div>
        </div>

        {/* Footer Text */}
        <p className="text-center text-xs text-muted-foreground/60 mt-6">
          Ao criar sua conta, você concorda com nossos Termos de Uso
        </p>
      </div>
    </main>
  );
};

export default Register;