import { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Mail, Lock, User as UserIcon, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";

interface CheckoutRegisterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  email: string;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  title?: string;
}

export default function CheckoutRegisterDialog({
  open,
  onOpenChange,
  name,
  email,
  onNameChange,
  onEmailChange,
  title = "Crie sua conta para continuar",
}: CheckoutRegisterDialogProps) {
  const { signUp, user } = useAuth();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const isValidEmail = useMemo(() => email.trim().includes("@"), [email]);

  useEffect(() => {
    // If user became logged-in, close the dialog.
    if (open && user) onOpenChange(false);
  }, [open, user, onOpenChange]);

  useEffect(() => {
    // Reset sensitive fields when closing
    if (!open) {
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setIsLoading(false);
    }
  }, [open]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Por favor, informe seu nome");
      return;
    }

    if (!email.trim() || !isValidEmail) {
      toast.error("Por favor, informe um e-mail válido");
      return;
    }

    if (password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("As senhas não coincidem");
      return;
    }

    setIsLoading(true);
    const { error } = await signUp(email.trim(), password, name.trim());

    if (error) {
      toast.error("Erro ao criar conta: " + error.message);
      setIsLoading(false);
      return;
    }

    toast.success("Conta criada com sucesso!");
    // Close is handled by the effect watching `user`.
    setIsLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-md p-0 overflow-hidden">
        <div className="relative">
          {/* Background effects */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute -top-24 -right-24 h-48 w-48 bg-primary/15 rounded-full blur-3xl" />
            <div className="absolute -bottom-24 -left-24 h-48 w-48 bg-primary/10 rounded-full blur-3xl" />
          </div>

          <div className="relative p-6 animate-enter">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Finalize seu cadastro para gerar o pagamento PIX.
              </p>
              <div className="mt-3 inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1.5 rounded-full text-xs font-medium w-fit">
                <Sparkles className="h-3 w-3" />
                Dados pré-preenchidos
              </div>
            </DialogHeader>

            <form onSubmit={handleRegister} className="space-y-4 mt-5">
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

            <p className="text-xs text-muted-foreground/70 mt-4">
              Ao criar sua conta, você concorda com nossos Termos de Uso.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
