import { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Mail, Lock, User as UserIcon, Sparkles, LogIn } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface CheckoutRegisterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  email: string;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  title?: string;
  paymentMethodLabel?: string;
  onAuthSuccess?: (userId: string) => void;
}

export default function CheckoutRegisterDialog({
  open,
  onOpenChange,
  name,
  email,
  onNameChange,
  onEmailChange,
  title = "Crie sua conta para continuar",
  paymentMethodLabel = "PIX",
  onAuthSuccess,
}: CheckoutRegisterDialogProps) {
  const { signIn } = useAuth();

  const [mode, setMode] = useState<"register" | "login">("register");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const isValidEmail = useMemo(() => email.trim().includes("@"), [email]);

  useEffect(() => {
    if (!open) {
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setIsLoading(false);
      setMode("register");
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim() || !isValidEmail) {
      toast.error("Por favor, informe um e-mail válido");
      return;
    }

    if (password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres");
      return;
    }

    setIsLoading(true);

    try {
      if (mode === "login") {
        const { error: loginErr } = await signIn(email.trim(), password);
        if (loginErr) {
          toast.error("E-mail ou senha incorretos.");
          setIsLoading(false);
          return;
        }
        toast.success("Login realizado! Gerando seu pagamento...");
        const { data: sessionData } = await supabase.auth.getUser();
        onOpenChange(false);
        if (sessionData.user?.id && onAuthSuccess) {
          onAuthSuccess(sessionData.user.id);
        }
        setIsLoading(false);
        return;
      }

      if (!name.trim()) {
        toast.error("Por favor, informe seu nome");
        setIsLoading(false);
        return;
      }

      if (password !== confirmPassword) {
        toast.error("As senhas não coincidem");
        setIsLoading(false);
        return;
      }

      // 1. Create already-confirmed user via Edge Function so session starts immediately
      const { data, error: fnError } = await supabase.functions.invoke("checkout-signup", {
        body: {
          email: email.trim(),
          password,
          fullName: name.trim(),
        },
      });

      if (fnError || !data?.success) {
        const errMsg = data?.error || fnError?.message || "Erro ao criar conta";
        if (data?.code === "EMAIL_EXISTS") {
          toast.info("Este e-mail já tem conta! Digite sua senha para entrar.");
          setMode("login");
          setIsLoading(false);
          return;
        }
        toast.error(errMsg);
        setIsLoading(false);
        return;
      }

      // 2. Immediately sign in so `user` becomes active and Cart auto-starts PIX / Card payment
      const { error: signInErr } = await signIn(email.trim(), password);
      if (signInErr) {
        toast.error("Conta criada, mas houve erro ao entrar automaticamente: " + signInErr.message);
        setIsLoading(false);
        return;
      }

      toast.success("Conta criada e conectada! Gerando seu pagamento...");
      const { data: sessionData } = await supabase.auth.getUser();
      onOpenChange(false);
      if (sessionData.user?.id && onAuthSuccess) {
        onAuthSuccess(sessionData.user.id);
      }
    } catch (err: any) {
      toast.error(err?.message || "Erro inesperado ao finalizar cadastro");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-white/10 max-w-md p-0 overflow-hidden">
        <div className="relative">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute -top-24 -right-24 h-48 w-48 bg-primary/15 rounded-full blur-3xl" />
            <div className="absolute -bottom-24 -left-24 h-48 w-48 bg-primary/10 rounded-full blur-3xl" />
          </div>

          <div className="relative p-6 animate-enter">
            <DialogHeader>
              <DialogTitle className="font-display text-xl font-bold">
                {mode === "register" ? title : "Entre na sua conta"}
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {mode === "register"
                  ? `Finalize seu cadastro para gerar o pagamento via ${paymentMethodLabel}.`
                  : `Faça login para continuar seu pagamento via ${paymentMethodLabel}.`}
              </p>
              {mode === "register" && (
                <div className="mt-3 inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1.5 rounded-full text-xs font-medium w-fit">
                  <Sparkles className="h-3 w-3" />
                  Dados pré-preenchidos • Login automático
                </div>
              )}
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4 mt-5">
              {mode === "register" && (
                <div className="space-y-2">
                  <label htmlFor="checkout-name" className="text-sm font-medium text-foreground/90">
                    Nome completo
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="checkout-name"
                      type="text"
                      placeholder="Seu nome"
                      value={name}
                      onChange={(e) => onNameChange(e.target.value)}
                      className="pl-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="checkout-email" className="text-sm font-medium text-foreground/90">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="checkout-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => onEmailChange(e.target.value)}
                    className="pl-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="checkout-password" className="text-sm font-medium text-foreground/90">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="checkout-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-11 pr-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === "register" && (
                <div className="space-y-2">
                  <label htmlFor="checkout-confirm" className="text-sm font-medium text-foreground/90">
                    Confirmar senha
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="checkout-confirm"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pl-11 h-12 bg-secondary/50 border-border/50 focus:border-primary/50 focus:bg-secondary transition-all"
                      required
                      minLength={6}
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                className="w-full h-12 text-base font-semibold btn-glow rounded-xl"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    {mode === "register" ? "Criando e conectando..." : "Entrando..."}
                  </span>
                ) : mode === "register" ? (
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    Criar conta e gerar pagamento
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <LogIn className="h-4 w-4" />
                    Entrar e gerar pagamento
                  </span>
                )}
              </Button>
            </form>

            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              {mode === "register" ? (
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-primary hover:underline font-medium"
                >
                  Já tenho conta • Entrar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="text-primary hover:underline font-medium"
                >
                  Não tenho conta • Criar agora
                </button>
              )}
              <span>Pagamento seguro</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
