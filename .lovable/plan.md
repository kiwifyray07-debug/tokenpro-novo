
# Plano: Edição de Estoque + Correções do Chat

## Resumo das Mudanças

Este plano implementa a funcionalidade de edição de contas do estoque e corrige os problemas de mensagens duplicadas no chat.

---

## 1. Funcionalidade de Edição de Estoque

### Novo Componente: EditAccountDialog

Criar um modal para editar o conteúdo de uma conta:

```
┌──────────────────────────────────────────────────────────────┐
│           Editar Conta do Estoque                            │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ 🎁 Obrigado pela compra!                               │  │
│  │                                                        │  │
│  │ Email: usuario@email.com                               │  │
│  │ Senha: novaSenha123                                    │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│              [Cancelar]        [Salvar]                      │
└──────────────────────────────────────────────────────────────┘
```

### Novo Hook: useUpdateAccount

Adicionar mutation para atualizar conta no banco:

```typescript
export function useUpdateAccount() {
  return useMutation({
    mutationFn: async ({ accountId, content, productId }) => {
      await supabase
        .from('product_accounts')
        .update({ content })
        .eq('id', accountId);
    },
  });
}
```

### Atualização: AccountsStockSection

Adicionar ícone de lápis ao lado de cada conta:

```
┌───────────────────────────────────────────────────────────┐
│ #1 (próxima)                                    ✏️   🗑️  │
│ 🎁 Obrigado pela compra!                                  │
│ Email: usuario@email.com                                  │
│ Senha: abc123                                             │
└───────────────────────────────────────────────────────────┘
```

---

## 2. Correção de Mensagens Duplicadas no Chat

### Problema Atual

O frontend (`PurchaseChat.tsx`) envia mensagens automáticas quando:
- A conversa existe mas não tem mensagens (linhas 189-227)
- Uma nova conversa é criada (linhas 278-314)

Isso **duplica** o que o webhook já faz, gerando mensagens repetidas.

### Solução

Remover completamente a lógica de envio automático do frontend. O webhook é a única fonte de verdade para entregas.

**Código a ser removido:**
```typescript
// Linhas 189-227: Verificação de mensagens existentes + envio
if (!existingMessages || existingMessages.length === 0) {
  // ... envia auto_chat_message (REMOVER)
}

// Linhas 278-314: Envio para nova conversa
if (productId) {
  // ... envia auto_chat_message (REMOVER)
}
```

---

## 3. Limpeza do Banco de Dados

### Produtos com auto_chat_message

7 produtos ainda têm mensagens automáticas antigas que precisam ser limpas:

| Produto | ID |
|---------|-----|
| CONTAS CRUNCHYROLL BARATAS | 4bb30fe5... |
| CANVA PRO - VITALÍCIO | dc4bf5d6... |
| CONTAS NETFLIX PREMIUM | c8e365da... |
| CAP CUT PRO | 97e667d9... |
| YOUTUBE PREMIUM | d50bc7d7... |
| SPOTIFY PREMIUM 3M | 5795cfc2... |
| PARAMOUNT PLUS | e8e53551... |

**SQL para limpar:**
```sql
UPDATE products SET auto_chat_message = NULL;
```

---

## 4. Verificação do Fluxo de Múltiplas Quantidades

### Status Atual: Funcionando ✅

As Edge Functions já suportam:
- Buscar N contas do estoque baseado em `purchase.quantity`
- Enviar N mensagens no chat (uma por conta)
- Prefixo visual: `📦 Conta 1/2`, `📦 Conta 2/2`
- Deletar cada conta após entrega

### Fluxo para Múltiplas Ofertas

```
Compra: 2x "Mensal - 30D"
         │
         ▼
    Webhook busca 2 contas com offer_name = "Mensal - 30D"
         │
         ▼
    Envia 2 mensagens no chat:
    - 📦 Conta 1/2: [dados da conta 1]
    - 📦 Conta 2/2: [dados da conta 2]
         │
         ▼
    Remove 2 contas do estoque
```

### Fluxo para Oferta Única

```
Compra: 2x "Netflix Premium"
         │
         ▼
    Webhook busca 2 contas com offer_name = NULL
         │
         ▼
    Envia 2 mensagens no chat
         │
         ▼
    Remove 2 contas do estoque
```

---

## Arquivos a Criar/Modificar

| Arquivo | Ação |
|---------|------|
| `src/components/EditAccountDialog.tsx` | **CRIAR** - Modal de edição |
| `src/hooks/useProductAccounts.tsx` | **MODIFICAR** - Adicionar `useUpdateAccount` |
| `src/components/admin/AccountsStockSection.tsx` | **MODIFICAR** - Adicionar botão de edição |
| `src/components/PurchaseChat.tsx` | **MODIFICAR** - Remover envio duplicado |
| SQL Migration | **EXECUTAR** - Limpar `auto_chat_message` |

---

## Resultado Esperado

| Funcionalidade | Status |
|----------------|--------|
| Botão ✏️ para editar cada conta | Novo |
| Modal de edição com textarea | Novo |
| Salvar alterações no banco | Novo |
| Comprador recebe conteúdo atualizado | Garantido |
| Sem mensagens duplicadas | Corrigido |
| 2+ quantidades = 2+ entregas | Já funciona ✅ |
| Múltiplas ofertas | Já funciona ✅ |
| Oferta única | Já funciona ✅ |
| Offline (admin não precisa estar online) | Já funciona ✅ |
