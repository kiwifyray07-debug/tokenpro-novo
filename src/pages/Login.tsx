import { useState, useEffect } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowLeft, Sparkles, ShieldCheck, Loader2, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import tokenProLogo from '@/assets/token-pro-logo.png';

const Login = () => {
  const navigate = useNavigate();
  const { signIn, signOut, user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  // MFA (Google Authenticator) step state
  const [mfaStep, setMfaStep] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaVerifying, setMfaVerifying] = useState(false);
  const [checkingMfa, setCheckingMfa] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setCheckingMfa(true);
    supabase.auth.mfa
      .getAuthenticatorAssuranceLevel()
      .then(async ({ data }) => {
        if (cancelled) return;
        if (data?.nextLevel === 'aal2' && data?.currentLevel !== 'aal2') {
          const { data: factors } = await supabase.auth.mfa.listFactors();
          const verified = (factors?.totp || []).find((f) => f.status === 'verified');
          if (verified && !cancelled) {
            setMfaFactorId(verified.id);
            setMfaStep(true);
          }
        } else {
          setMfaStep(false);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingMfa(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId) return;
    const cleanCode = mfaCode.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      toast.error('Digite os 6 dígitos do Google Authenticator');
      return;
    }

    setMfaVerifying(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaFactorId,
        code: cleanCode,
      });
      if (error) throw error;
      toast.success('Autenticação 2FA confirmada!');
      setMfaStep(false);
      navigate('/', { replace: true });
    } catch {
      toast.error('Código inválido ou expirado. Tente o próximo código.');
    } finally {
      setMfaVerifying(false);
    }
  };

  if (mfaStep) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 bg-background relative overflow-hidden">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/20 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl" />
        </div>

        <div className="w-full max-w-md relative z-10">
          <div className="vault-card p-8 shadow-2xl animate-fade-in space-y-6">
            <div className="text-center space-y-2">
              <div className="h-14 w-14 mx-auto rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center">
                <ShieldCheck className="h-7 w-7 text-primary" />
              </div>
              <h1 className="font-display text-2xl font-bold">Autenticação em 2 Fatores</h1>
              <p className="text-sm text-muted-foreground">
                Digite o código de 6 dígitos do <strong>Google Authenticator</strong> para concluir o login.
              </p>
            </div>

            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <Input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="h-14 text-center font-mono text-2xl tracking-[0.45em] bg-secondary/70 border-white/15 focus:border-primary"
                autoFocus
                required
              />

              <Button
                type="submit"
                className="w-full h-12 text-base font-semibold btn-glow rounded-xl"
                disabled={mfaVerifying || mfaCode.length !== 6}
              >
                {mfaVerifying ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verificando...
                  </span>
                ) : (
                  'Confirmar Código'
                )}
              </Button>
            </form>

            <Button
              type="button"
              variant="ghost"
              className="w-full text-xs text-muted-foreground hover:text-foreground"
              onClick={async () => {
                await signOut();
                setMfaStep(false);
                setMfaCode('');
              }}
            >
              <LogOut className="h-3.5 w-3.5 mr-1.5" />
              Usar outra conta
            </Button>
          </div>
        </div>
      </main>
    );
  }

  // Redirect if already logged in and MFA is satisfied
  if (user && !checkingMfa) {
    return <Navigate to="/" replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    const { error } = await signIn(email, password);
    
    if (error) {
      toast.error('Email ou senha inválidos');
    } else {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verified = (factors?.totp || []).find((f) => f.status === 'verified');
        if (verified) {
          setMfaFactorId(verified.id);
          setMfaStep(true);
          toast.info('Digite o código do Google Authenticator para continuar.');
          setIsLoading(false);
          return;
        }
      }
      toast.success('Login realizado com sucesso!');
      navigate('/');
    }
    
    setIsLoading(false);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!resetEmail) {
      toast.error('Digite seu email');
      return;
    }

    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw error;

      toast.success('Email de recuperação enviado! Verifique sua caixa de entrada.');
      setIsForgotPassword(false);
      setResetEmail('');
    } catch (error: any) {
      console.error('Error sending reset email:', error);
      toast.error(error.message || 'Erro ao enviar email de recuperação');
    } finally {
      setSendingReset(false);
    }
  };

  if (isForgotPassword) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 bg-background relative overflow-hidden">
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
              <Link to="/" className="inline-block hover:opacity-90 transition-opacity">
                <img 
                  src={tokenProLogo} 
                  alt="TOKEN PRO" 
                  className="h-14 w-auto mx-auto"
                />
              </Link>
              <h1 className="text-2xl font-bold mt-6 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
                Esqueceu a senha?
              </h1>
              <p className="text-muted-foreground mt-2">
                Digite seu email para receber um link de recuperação
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleForgotPassword} className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="resetEmail" className="text-sm font-medium text-foreground/90">
                  E-mail
                </label>
                <div className="relative group">
                  <div className="absolute inset-0 bg-primary/20 rounded-lg blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="resetEmail"
                      type="email"
                      placeholder="seu@email.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      className="pl-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                      required
                    />
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-12 text-base font-semibold bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary shadow-lg shadow-primary/30 hover:shadow-primary/40 transition-all duration-300"
                disabled={sendingReset}
              >
                {sendingReset ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    Enviando...
                  </span>
                ) : (
                  'Enviar Link de Recuperação'
                )}
              </Button>
            </form>

            {/* Back to Login */}
            <Button
              variant="ghost"
              className="w-full mt-4 text-muted-foreground hover:text-foreground"
              onClick={() => setIsForgotPassword(false)}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar para o login
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-background relative overflow-hidden">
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
            <Link to="/" className="inline-block hover:opacity-90 transition-opacity">
              <img 
                src={tokenProLogo} 
                alt="TOKEN PRO" 
                className="h-14 w-auto mx-auto"
              />
            </Link>
            <h1 className="text-2xl font-bold mt-6 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
              Bem-vindo de volta
            </h1>
            <p className="text-muted-foreground mt-2">
              Acesse sua conta para continuar comprando
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-5">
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
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium text-foreground/90">
                  Senha
                </label>
                <button
                  type="button"
                  onClick={() => setIsForgotPassword(true)}
                  className="text-xs text-primary hover:text-primary/80 hover:underline transition-colors"
                >
                  Esqueceu a senha?
                </button>
              </div>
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

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary shadow-lg shadow-primary/30 hover:shadow-primary/40 transition-all duration-300"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Entrando...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Entrar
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

          {/* Register Link */}
          <div className="text-center">
            <span className="text-muted-foreground text-sm">Não tem uma conta? </span>
            <Link 
              to="/register" 
              className="text-primary hover:text-primary/80 font-semibold hover:underline transition-colors"
            >
              Criar conta
            </Link>
          </div>
        </div>

        {/* Footer Text */}
        <p className="text-center text-xs text-muted-foreground/60 mt-6">
          Ao continuar, você concorda com nossos Termos de Uso
        </p>
      </div>
    </main>
  );
};

export default Login;