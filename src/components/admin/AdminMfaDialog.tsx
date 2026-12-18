import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  Loader2,
  Smartphone,
  Trash2,
  KeyRound,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AdminMfaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStatusChange?: (enabled: boolean) => void;
}

interface TotpFactor {
  id: string;
  friendly_name?: string;
  status: string;
  created_at?: string;
}

export default function AdminMfaDialog({
  open,
  onOpenChange,
  onStatusChange,
}: AdminMfaDialogProps) {
  const [loading, setLoading] = useState(true);
  const [verifiedFactor, setVerifiedFactor] = useState<TotpFactor | null>(null);

  // Enrollment state
  const [enrolling, setEnrolling] = useState(false);
  const [pendingFactorId, setPendingFactorId] = useState<string | null>(null);
  const [qrCodeSvg, setQrCodeSvg] = useState<string>('');
  const [secretKey, setSecretKey] = useState<string>('');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const loadFactors = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;

      const verified = (data?.totp || []).find((f) => f.status === 'verified') || null;
      setVerifiedFactor(verified);
      onStatusChange?.(!!verified);
    } catch (err: any) {
      console.error('Error listing MFA factors:', err);
      toast.error('Erro ao verificar status do 2FA');
    } finally {
      setLoading(false);
    }
  }, [onStatusChange]);

  useEffect(() => {
    if (open) {
      setPendingFactorId(null);
      setQrCodeSvg('');
      setSecretKey('');
      setCode('');
      loadFactors();
    }
  }, [open, loadFactors]);

  const handleStartEnroll = async () => {
    setEnrolling(true);
    try {
      // Remove any leftover unverified factors first so enroll never conflicts
      const { data: existing } = await supabase.auth.mfa.listFactors();
      const unverifiedList = (existing?.all || []).filter(
        (f) => f.factor_type === 'totp' && f.status !== 'verified'
      );
      for (const f of unverifiedList) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Token Pro Admin (Google Authenticator)',
        issuer: 'Token Pro',
      });

      if (error) throw error;

      setPendingFactorId(data.id);
      setQrCodeSvg(data.totp.qr_code);
      setSecretKey(data.totp.secret);
      setCode('');
    } catch (err: any) {
      console.error('Error enrolling MFA:', err);
      toast.error(err?.message || 'Erro ao iniciar configuração do 2FA');
    } finally {
      setEnrolling(false);
    }
  };

  const handleVerifyEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFactorId) return;

    const cleanCode = code.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      toast.error('Digite o código de 6 dígitos do Google Authenticator');
      return;
    }

    setVerifying(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: pendingFactorId,
        code: cleanCode,
      });

      if (error) throw error;

      toast.success('Autenticação de 2 fatores (Google Authenticator) ativada com sucesso!');
      setPendingFactorId(null);
      setQrCodeSvg('');
      setSecretKey('');
      setCode('');
      await loadFactors();
    } catch (err: any) {
      console.error('Error verifying MFA:', err);
      toast.error('Código inválido ou expirado. Tente o próximo código de 6 dígitos.');
    } finally {
      setVerifying(false);
    }
  };

  const handleDisableMfa = async () => {
    if (!verifiedFactor) return;
    setRemoving(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({
        factorId: verifiedFactor.id,
      });
      if (error) throw error;

      toast.success('Autenticação de 2 fatores desativada.');
      setVerifiedFactor(null);
      onStatusChange?.(false);
    } catch (err: any) {
      console.error('Error disabling MFA:', err);
      toast.error(
        err?.message ||
          'Para desativar o 2FA, faça login novamente confirmando o código do Google Authenticator.'
      );
    } finally {
      setRemoving(false);
    }
  };

  const handleCopySecret = async () => {
    if (!secretKey) return;
    await navigator.clipboard.writeText(secretKey);
    setCopiedSecret(true);
    toast.success('Chave secreta copiada!');
    setTimeout(() => setCopiedSecret(false), 2500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card border-white/10">
        <DialogHeader>
          <DialogTitle className="font-display text-xl flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <span>Autenticação em 2 Fatores (2FA)</span>
          </DialogTitle>
          <DialogDescription>
            Proteja sua conta de administrador com códigos de 6 dígitos do Google Authenticator.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="text-sm">Verificando segurança da conta...</span>
          </div>
        ) : verifiedFactor ? (
          /* STATE 1: 2FA ALREADY ACTIVE */
          <div className="space-y-5 pt-2">
            <div className="rounded-xl border border-primary/35 bg-primary/10 p-4 flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5 text-primary" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-display font-semibold text-sm text-emerald-200">
                    2FA Ativo na sua conta
                  </p>
                  <Badge className="bg-primary text-primary-foreground text-[10px]">
                    Protegido
                  </Badge>
                </div>
                <p className="text-xs text-emerald-100/75 leading-relaxed">
                  Todo novo acesso à sua conta admin exigirá a senha + o código de 6 dígitos do{' '}
                  <strong>Google Authenticator</strong>.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 text-xs text-muted-foreground flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-primary" />
                <span>{verifiedFactor.friendly_name || 'Google Authenticator'}</span>
              </div>
              <span className="text-emerald-400 font-medium">Verificado</span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive rounded-xl"
                disabled={removing}
                onClick={handleDisableMfa}
              >
                {removing ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4 mr-2" />
                )}
                Desativar 2FA
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)} className="rounded-xl">
                Fechar
              </Button>
            </div>
          </div>
        ) : pendingFactorId ? (
          /* STATE 2: ENROLLING (QR CODE + 6-DIGIT VERIFICATION) */
          <form onSubmit={handleVerifyEnroll} className="space-y-4 pt-1">
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                <strong>Passo 1:</strong> Abra o app <strong>Google Authenticator</strong> no celular, toque em <strong>+</strong> e escaneie o QR Code abaixo:
              </p>
            </div>

            <div className="flex justify-center">
              <div className="bg-white p-3 rounded-2xl shadow-lg border border-white/20">
                <img
                  src={qrCodeSvg}
                  alt="QR Code Google Authenticator"
                  className="h-44 w-44"
                />
              </div>
            </div>

            {/* Manual secret key fallback */}
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                Ou digite a chave manualmente no app:
              </Label>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono bg-secondary/80 border border-white/10 rounded-lg px-3 py-2 text-emerald-300 select-all truncate">
                  {secretKey}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0 rounded-lg border-white/10"
                  onClick={handleCopySecret}
                >
                  {copiedSecret ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            {/* 6-digit code input */}
            <div className="space-y-1.5">
              <Label htmlFor="mfa-enroll-code" className="text-xs">
                <strong>Passo 2:</strong> Digite o código de 6 dígitos gerado no app:
              </Label>
              <Input
                id="mfa-enroll-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="h-12 text-center font-mono text-2xl tracking-[0.45em] bg-secondary/70 border-white/15 focus:border-primary"
                autoFocus
                required
              />
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                className="flex-1 rounded-xl border-white/10"
                onClick={() => {
                  setPendingFactorId(null);
                  setQrCodeSvg('');
                  setSecretKey('');
                }}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="flex-1 btn-glow rounded-xl font-semibold"
                disabled={verifying || code.length !== 6}
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Verificando...
                  </>
                ) : (
                  'Confirmar e Ativar'
                )}
              </Button>
            </div>
          </form>
        ) : (
          /* STATE 3: NOT ENROLLED YET */
          <div className="space-y-5 pt-2">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-display font-semibold text-sm text-amber-200">
                  2FA ainda não está ativo
                </p>
                <p className="text-xs text-amber-100/75 leading-relaxed">
                  Ative o Google Authenticator para exigir um código de 6 dígitos do seu celular sempre que alguém tentar entrar na sua conta admin.
                </p>
              </div>
            </div>

            <Button
              type="button"
              className="w-full h-11 btn-glow rounded-xl font-semibold gap-2"
              disabled={enrolling}
              onClick={handleStartEnroll}
            >
              {enrolling ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando QR Code...
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Ativar com Google Authenticator
                </>
              )}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
