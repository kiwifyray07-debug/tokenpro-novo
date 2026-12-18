import { useState, useEffect, useCallback, useRef } from 'react';
import { ShieldCheck, Loader2, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AdminMfaGuardProps {
  children: React.ReactNode;
}

/**
 * Enforces AAL2 (Google Authenticator TOTP) on every /admin route whenever
 * the admin account has 2FA enabled.
 */
export default function AdminMfaGuard({ children }: AdminMfaGuardProps) {
  const { user, isLoading: authLoading, signOut } = useAuth();
  const [checking, setChecking] = useState(true);
  const [needsMfa, setNeedsMfa] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  // Once the first check finishes, later re-checks (token refresh on tab focus)
  // run silently so the admin page/form is NEVER unmounted and nothing is lost.
  const hasCheckedOnceRef = useRef(false);
  const userId = user?.id ?? null;

  const checkAal = useCallback(async () => {
    if (!userId) {
      setNeedsMfa(false);
      setChecking(false);
      return;
    }

    if (!hasCheckedOnceRef.current) setChecking(true);
    try {
      const { data: aalData, error: aalError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalError) throw aalError;

      if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verified = (factors?.totp || []).find((f) => f.status === 'verified');
        if (verified) {
          setFactorId(verified.id);
          setNeedsMfa(true);
        } else {
          setNeedsMfa(false);
        }
      } else {
        setNeedsMfa(false);
      }
    } catch (err) {
      console.error('Error checking MFA assurance level:', err);
      setNeedsMfa(false);
    } finally {
      hasCheckedOnceRef.current = true;
      setChecking(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!authLoading) {
      checkAal();
    }
  }, [authLoading, checkAal]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factorId) return;

    const cleanCode = code.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      toast.error('Digite os 6 dígitos do Google Authenticator');
      return;
    }

    setVerifying(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: cleanCode,
      });
      if (error) throw error;

      toast.success('Verificação 2FA concluída!');
      setNeedsMfa(false);
      setCode('');
    } catch {
      toast.error('Código inválido ou expirado. Tente novamente.');
    } finally {
      setVerifying(false);
    }
  };

  if ((authLoading || checking) && !hasCheckedOnceRef.current) {
    return (
      <div className="container py-20 flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="text-sm">Verificando segurança...</span>
      </div>
    );
  }

  if (needsMfa) {
    return (
      <main className="min-h-[75vh] flex items-center justify-center px-4 py-12 animate-fade-in">
        <div className="vault-card max-w-md w-full p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center">
              <ShieldCheck className="h-7 w-7 text-primary" />
            </div>
            <h1 className="font-display text-2xl font-bold">Verificação em 2 Fatores</h1>
            <p className="text-sm text-muted-foreground">
              Abra o <strong>Google Authenticator</strong> no seu celular e digite o código de 6 dígitos para acessar o Painel Admin.
            </p>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <Input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="h-14 text-center font-mono text-2xl tracking-[0.45em] bg-secondary/70 border-white/15 focus:border-primary"
              autoFocus
              required
            />

            <Button
              type="submit"
              className="w-full h-12 btn-glow rounded-xl font-semibold text-base"
              disabled={verifying || code.length !== 6}
            >
              {verifying ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Verificando...
                </>
              ) : (
                'Confirmar Código'
              )}
            </Button>
          </form>

          <Button
            type="button"
            variant="ghost"
            className="w-full text-xs text-muted-foreground hover:text-foreground"
            onClick={() => signOut()}
          >
            <LogOut className="h-3.5 w-3.5 mr-1.5" />
            Sair desta conta
          </Button>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
