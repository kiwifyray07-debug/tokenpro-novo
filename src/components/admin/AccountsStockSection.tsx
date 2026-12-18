import { useState, useEffect, useRef } from 'react';
import { Package, Plus, Trash2, ChevronDown, ChevronUp, Pencil, Copy } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useProductAccounts, useCreateAccount, useDeleteAccount, useUpdateAccount, ProductAccount } from '@/hooks/useProductAccounts';
import { useAuth } from '@/hooks/useAuth';
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog';
import EditAccountDialog from '@/components/EditAccountDialog';
import { toast } from 'sonner';

interface AccountsStockSectionProps {
  productId: string;
  offerName?: string | null;
  isNewProduct?: boolean;
  onStockChange?: (count: number) => void;
}

export default function AccountsStockSection({ productId, offerName, isNewProduct = false, onStockChange }: AccountsStockSectionProps) {
  const { user } = useAuth();
  const [newAccountContent, setNewAccountContent] = useState('');
  const [isOpen, setIsOpen] = useState(true);
  const [accountToDelete, setAccountToDelete] = useState<ProductAccount | null>(null);
  const [accountToEdit, setAccountToEdit] = useState<ProductAccount | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  
  const { data: accounts = [], isLoading } = useProductAccounts(productId, offerName);
  const createAccount = useCreateAccount();
  const deleteAccount = useDeleteAccount();
  const updateAccount = useUpdateAccount();

  // Keep latest callback in a ref so inline parent callbacks never cause an infinite render loop
  const onStockChangeRef = useRef(onStockChange);
  onStockChangeRef.current = onStockChange;

  // Notify parent when accounts count actually changes
  useEffect(() => {
    // Important: don't emit while loading.
    // During the initial render, `accounts` is empty (length 0) until the query resolves.
    // Emitting 0 causes parent screens (e.g., ProductForm multi-offers) to think stock hit 0
    // and auto-activate "Estoque Esgotado".
    if (onStockChangeRef.current && !isNewProduct && !isLoading) {
      onStockChangeRef.current(accounts.length);
    }
  }, [accounts.length, isNewProduct, isLoading]);

  const handleAddAccount = async () => {
    if (!newAccountContent.trim() || !user) return;

    await createAccount.mutateAsync({
      product_id: productId,
      offer_name: offerName,
      content: newAccountContent.trim(),
      owner_id: user.id,
    });

    setNewAccountContent('');
  };

  const handleConfirmDelete = async () => {
    if (!accountToDelete) return;
    await deleteAccount.mutateAsync({
      accountId: accountToDelete.id,
      productId: accountToDelete.product_id,
    });
    setAccountToDelete(null);
  };

  const handleSaveEdit = async (accountId: string, newContent: string) => {
    await updateAccount.mutateAsync({
      accountId,
      content: newContent,
      productId,
    });
    setAccountToEdit(null);
  };

  const handleDuplicateAccount = async (account: ProductAccount) => {
    if (!user) return;
    
    setDuplicatingId(account.id);
    try {
      await createAccount.mutateAsync({
        product_id: account.product_id,
        offer_name: account.offer_name,
        content: account.content,
        owner_id: user.id,
      });
      toast.success('Conta duplicada com sucesso');
    } catch (error) {
      console.error('Error duplicating account:', error);
    } finally {
      setDuplicatingId(null);
    }
  };

  if (isNewProduct) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Package className="h-5 w-5" />
            Estoque de Contas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Salve o produto primeiro para adicionar contas ao estoque.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
          <CollapsibleTrigger asChild>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Package className="h-5 w-5" />
                Estoque de Contas
                <span className="text-sm font-normal text-muted-foreground">
                  ({accounts.length} disponíveis)
                </span>
              </CardTitle>
              {isOpen ? (
                <ChevronUp className="h-5 w-5 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
          </CollapsibleTrigger>
          <p className="text-sm text-muted-foreground">
            Cada conta é enviada para um comprador diferente e removida automaticamente após a venda
          </p>
        </CardHeader>

        <CollapsibleContent>
          <CardContent className="space-y-4">
            {/* List of existing accounts */}
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            ) : accounts.length > 0 ? (
              <ScrollArea className="h-[400px] pr-3">
                <div className="space-y-2">
                  {accounts.map((account, index) => (
                    <div
                      key={account.id}
                      className="p-3 bg-secondary/50 rounded-lg"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-semibold text-primary">
                              #{index + 1}
                              {index === 0 && (
                                <span className="ml-1 text-emerald-500">(próxima)</span>
                              )}
                            </span>
                          </div>
                          <pre className="text-sm text-foreground whitespace-pre-wrap break-words font-sans">
                            {account.content}
                          </pre>
                        </div>
                        <TooltipProvider>
                          <div className="flex gap-1 shrink-0">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-primary"
                                  onClick={() => handleDuplicateAccount(account)}
                                  disabled={duplicatingId === account.id}
                                >
                                  <Copy className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Duplicar</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                  onClick={() => setAccountToEdit(account)}
                                  disabled={updateAccount.isPending}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Editar</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  onClick={() => setAccountToDelete(account)}
                                  disabled={deleteAccount.isPending}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Excluir</TooltipContent>
                            </Tooltip>
                          </div>
                        </TooltipProvider>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nenhuma conta no estoque. Adicione contas abaixo.
              </p>
            )}

            {/* Add new account */}
            <div className="border-t border-border pt-4 space-y-3">
              <Label>Adicionar Nova Conta</Label>
              <Textarea
                value={newAccountContent}
                onChange={(e) => setNewAccountContent(e.target.value)}
                placeholder={`Digite os dados da conta que será enviada ao comprador...

Exemplo:
🎁 Obrigado pela compra!

Email: usuario@email.com
Senha: abc123

Aproveite!`}
                className="bg-secondary min-h-[120px] whitespace-pre-wrap"
                rows={5}
              />
              <p className="text-xs text-muted-foreground">
                Dica: Cada conta é uma mensagem completa que será enviada no chat pós-compra
              </p>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleAddAccount}
                disabled={!newAccountContent.trim() || createAccount.isPending}
              >
                <Plus className="h-4 w-4 mr-2" />
                {createAccount.isPending ? 'Adicionando...' : 'Adicionar ao Estoque'}
              </Button>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>

      <ConfirmDeleteDialog
        open={!!accountToDelete}
        onOpenChange={(open) => !open && setAccountToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Excluir conta do estoque?"
        description="Esta conta será removida permanentemente do estoque."
        confirmText="Excluir"
        isPending={deleteAccount.isPending}
      />

      <EditAccountDialog
        open={!!accountToEdit}
        onOpenChange={(open) => !open && setAccountToEdit(null)}
        accountId={accountToEdit?.id || ''}
        initialContent={accountToEdit?.content || ''}
        onSave={handleSaveEdit}
        isPending={updateAccount.isPending}
      />
    </Card>
  );
}
