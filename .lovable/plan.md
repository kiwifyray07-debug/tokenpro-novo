
# Plano: Corrigir Notificações Push no iPhone (Safari Web ID)

## Diagnóstico

A análise revelou que o sistema atual:
- Permissão do navegador: `granted` (OK)
- Status OneSignal: `Inscrito` (OK)
- **ID do Dispositivo: `Não registrado`** (PROBLEMA CRÍTICO)
- Service Worker: `Ativo` (OK)

O erro retornado pelo OneSignal é: *"All included players are not subscribed"*

### Causa Raiz

No **iOS 16.4+ (Safari PWA)**, o OneSignal Web SDK v16 **requer** o parâmetro `safari_web_id` na inicialização. Sem esse ID, o dispositivo iOS não consegue se registrar corretamente, mesmo que a permissão de notificação seja concedida pelo usuário.

O outro app que você tem (checkout) provavelmente já possui esse certificado configurado no OneSignal.

---

## Solução

### Passo 1: Gerar o Safari Web ID no Painel OneSignal

Você precisa acessar o painel do OneSignal e configurar:

1. Ir em **Settings** > **Platforms** > **Apple Safari**
2. Clicar em **Configure Safari Web Push**
3. Preencher:
   - **Site Name**: Token Pro
   - **Site URL**: https://tokenpro.site
4. Baixar o certificado gerado ou usar o que já existir
5. Copiar o **Safari Web ID** (formato: `web.onesignal.auto.xxxxxxxx`)

### Passo 2: Adicionar o Safari Web ID como Secret

Vou criar um novo secret chamado `ONESIGNAL_SAFARI_WEB_ID` para armazenar o valor.

### Passo 3: Retornar o Safari Web ID na Edge Function

Modificar `get-onesignal-config` para também retornar o `safari_web_id`:

```typescript
// supabase/functions/get-onesignal-config/index.ts
const ONESIGNAL_APP_ID = Deno.env.get("ONESIGNAL_APP_ID");
const ONESIGNAL_SAFARI_WEB_ID = Deno.env.get("ONESIGNAL_SAFARI_WEB_ID");

return new Response(
  JSON.stringify({ 
    appId: ONESIGNAL_APP_ID,
    safariWebId: ONESIGNAL_SAFARI_WEB_ID || null 
  }),
  { ... }
);
```

### Passo 4: Incluir `safari_web_id` na Inicialização do SDK

Modificar `src/hooks/useOneSignal.tsx` para usar o Safari Web ID:

```typescript
const buildOneSignalInitOptions = (appId: string, safariWebId?: string | null) => ({
  appId,
  safari_web_id: safariWebId || undefined, // CRÍTICO para iOS
  serviceWorkerPath: '/sw.js',
  // ... resto das configurações
});
```

### Passo 5: Atualizar o Fluxo de Inicialização

- Buscar `safariWebId` junto com `appId` da edge function
- Passar para `buildOneSignalInitOptions`
- Cache do valor junto com o `appId`

---

## Alternativa: Adicionar Usuário Manualmente (Teste)

Se você quiser testar antes de implementar a solução completa, posso criar uma edge function que:
1. Busca todos os dispositivos registrados no OneSignal
2. Permite adicionar manualmente um **Player ID** ou **Device Token** via API

Porém, isso seria apenas um **workaround** temporário. A solução definitiva é configurar o `safari_web_id`.

---

## Resumo Técnico

| Componente | Mudança |
|------------|---------|
| `get-onesignal-config/index.ts` | Retornar `safariWebId` além de `appId` |
| `useOneSignal.tsx` | Incluir `safari_web_id` na inicialização |
| Secrets | Adicionar `ONESIGNAL_SAFARI_WEB_ID` |

---

## Próximos Passos

1. Você acessa o painel do OneSignal e copia o **Safari Web ID**
2. Eu peço para você adicionar como secret
3. Implemento as mudanças no código
4. Você reinstala o PWA no iPhone e testa novamente
