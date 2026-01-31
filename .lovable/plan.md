
# Plano: Melhorias no Chat Admin

## Funcionalidades a Implementar

### 1. Ordenacao - Conversas novas sobem para o topo
Quando um comprador envia mensagem, o `updated_at` da conversa sera atualizado para que ela suba na lista.

### 2. Indicador Visual de Nao Lido
Bolinha verde pulsante ao lado do nome do comprador quando houver mensagens nao visualizadas.

### 3. Sidebar Redimensionavel (Desktop)
Como no WhatsApp, o usuario podera arrastar a borda da lista de conversas para aumentar ou diminuir sua largura. O cursor mudara para uma setinha dupla indicando que pode redimensionar.

---

## Mudancas Tecnicas

### Arquivo: `src/components/PurchaseChat.tsx`

Adicionar atualizacao do `updated_at` apos envio de mensagem pelo comprador:

```typescript
// Apos inserir a mensagem com sucesso (linha ~261)
const { error } = await supabase.from('chat_messages').insert({...});

if (error) throw error;

// NOVO: Atualizar updated_at para mover conversa para o topo
await supabase
  .from('chat_conversations')
  .update({ updated_at: new Date().toISOString() })
  .eq('id', conversationId);

setNewMessage('');
```

---

### Arquivo: `src/pages/admin/AdminChats.tsx`

#### Mudanca 1: Importar componentes de redimensionamento

```typescript
import { 
  ResizablePanelGroup, 
  ResizablePanel, 
  ResizableHandle 
} from '@/components/ui/resizable';
```

#### Mudanca 2: Adicionar indicador de nao lido ao lado do nome

Na linha ~410, onde mostra o nome do comprador:

```tsx
<div className="flex items-center gap-2">
  <span className={`truncate ${conv.unread_count && conv.unread_count > 0 ? 'font-bold text-foreground' : 'font-medium'}`}>
    {conv.buyer_profile?.full_name || 'Comprador'}
  </span>
  {/* Bolinha verde pulsante para nao lidos */}
  {conv.unread_count && conv.unread_count > 0 && (
    <span className="h-2.5 w-2.5 rounded-full bg-[#25D366] animate-pulse flex-shrink-0" />
  )}
</div>
```

#### Mudanca 3: Layout redimensionavel (desktop)

Estrutura atual:
```text
+------------------+---------------------------+
|  Lista (w-80)    |     Area do Chat          |
|  (fixa)          |                           |
+------------------+---------------------------+
```

Nova estrutura com ResizablePanelGroup:
```text
+------------------+|+---------------------------+
|  Lista           ||     Area do Chat          |
|  (20-40%)        ||     (restante)            |
|                  ||                           |
+------------------+|+---------------------------+
                   ^
                   Barra arrastavel
                   Cursor: col-resize (←→)
```

Codigo para desktop:
```tsx
{/* Desktop: Layout redimensionavel */}
<div className="hidden md:flex flex-1 h-screen">
  <ResizablePanelGroup direction="horizontal">
    <ResizablePanel defaultSize={25} minSize={15} maxSize={40}>
      {/* Lista de conversas */}
    </ResizablePanel>
    
    <ResizableHandle className="hover:bg-primary/20 transition-colors cursor-col-resize" />
    
    <ResizablePanel defaultSize={75}>
      {/* Area do chat */}
    </ResizablePanel>
  </ResizablePanelGroup>
</div>
```

O `ResizableHandle` automaticamente:
- Muda o cursor para "col-resize" (setinha dupla ←→)
- Permite arrastar para redimensionar
- Respeita limites minimo (15%) e maximo (40%)

---

## Arquivos a Modificar

| Arquivo | Mudanca |
|---------|---------|
| `src/components/PurchaseChat.tsx` | Atualizar `updated_at` apos envio de mensagem |
| `src/pages/admin/AdminChats.tsx` | Adicionar bolinha de nao lido + layout redimensionavel |

---

## Comportamento Final

| Funcionalidade | Resultado |
|----------------|-----------|
| Comprador envia mensagem | Conversa sobe para o topo da lista |
| Mensagem nao lida | Bolinha verde pulsante ao lado do nome |
| Desktop | Barra arrastavel entre lista e chat |
| Mobile | Layout normal (sem redimensionamento) |
| Cursor na borda | Muda para setinha dupla (←→) |
