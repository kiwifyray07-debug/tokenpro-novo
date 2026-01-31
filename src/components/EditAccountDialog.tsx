import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface EditAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: string;
  initialContent: string;
  onSave: (accountId: string, newContent: string) => Promise<void>;
  isPending?: boolean;
}

export default function EditAccountDialog({
  open,
  onOpenChange,
  accountId,
  initialContent,
  onSave,
  isPending = false,
}: EditAccountDialogProps) {
  const [content, setContent] = useState(initialContent);

  // Sync state when dialog opens with new content
  useEffect(() => {
    if (open) {
      setContent(initialContent);
    }
  }, [open, initialContent]);

  const handleSave = async () => {
    if (!content.trim()) return;
    await onSave(accountId, content.trim());
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar Conta do Estoque</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="account-content">Conteúdo da Conta</Label>
            <Textarea
              id="account-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Digite os dados da conta..."
              className="min-h-[150px] whitespace-pre-wrap"
              rows={6}
            />
            <p className="text-xs text-muted-foreground">
              Este conteúdo será enviado ao comprador quando a conta for entregue.
            </p>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={!content.trim() || isPending}
          >
            {isPending ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
