import { useEffect, useState, useRef } from 'react';
import { useAuth } from './useAuth';
import { supabase } from '@/integrations/supabase/client';

declare global {
  interface Window {
    OneSignalDeferred?: ((OneSignal: any) => void)[];
    OneSignal?: any;
    __tokenProOneSignalInitQueued?: boolean;
    __tokenProOneSignalInitDone?: boolean;
    __tokenProOneSignalAppId?: string;
  }
}

const isAlreadyInitializedError = (err: unknown) => {
  const msg = String((err as any)?.message ?? err ?? '');
  return msg.toLowerCase().includes('already initialized');
};

const getBrowserNotificationPermission = () => {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
};

const isGranted = (permission: unknown) => permission === true || permission === 'granted';

const withOneSignal = async <T,>(fn: (OneSignal: any) => Promise<T>): Promise<T> => {
  return new Promise<T>((resolve, reject) => {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async (OneSignal: any) => {
      try {
        resolve(await fn(OneSignal));
      } catch (e) {
        reject(e);
      }
    });
  });
};

// Fetch OneSignal App ID from edge function
const fetchAppId = async (): Promise<string | null> => {
  // Return cached value if available
  if (window.__tokenProOneSignalAppId) {
    return window.__tokenProOneSignalAppId;
  }

  try {
    const { data, error } = await supabase.functions.invoke('get-onesignal-config');
    
    if (error) {
      console.error('Error fetching OneSignal config:', error);
      return null;
    }

    if (data?.appId) {
      window.__tokenProOneSignalAppId = data.appId;
      return data.appId;
    }

    return null;
  } catch (err) {
    console.error('Error fetching OneSignal config:', err);
    return null;
  }
};

export const useOneSignal = () => {
  const { user, isAdmin } = useAuth();
  const [isInitialized, setIsInitialized] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [diagnosticInfo, setDiagnosticInfo] = useState<{
    browserPermission: string;
    oneSignalOptedIn: boolean | undefined;
    userId: string | null;
    playerId: string | null;
  }>({
    browserPermission: 'unknown',
    oneSignalOptedIn: undefined,
    userId: null,
    playerId: null,
  });
  const appIdRef = useRef<string | null>(null);

  const syncStatus = async (OneSignal: any) => {
    try {
      const permission = await OneSignal?.Notifications?.permission;
      const granted = isGranted(permission) || getBrowserNotificationPermission() === 'granted';

      // v16: Device-User model
      const optedIn = OneSignal?.User?.PushSubscription?.optedIn;
      setIsSubscribed(typeof optedIn === 'boolean' ? optedIn : granted);

      // Collect diagnostic info
      const browserPerm = getBrowserNotificationPermission();
      const userId = OneSignal?.User?.onesignalId || null;
      const playerId = OneSignal?.User?.PushSubscription?.id || null;

      setDiagnosticInfo({
        browserPermission: browserPerm,
        oneSignalOptedIn: optedIn,
        userId,
        playerId,
      });
    } catch {
      setIsSubscribed(getBrowserNotificationPermission() === 'granted');
      setDiagnosticInfo({
        browserPermission: getBrowserNotificationPermission(),
        oneSignalOptedIn: undefined,
        userId: null,
        playerId: null,
      });
    }
  };

  useEffect(() => {
    const init = async () => {
      if (!user || !isAdmin) return;

      // Fetch the App ID from edge function
      const appId = await fetchAppId();
      if (!appId) {
        console.error('OneSignal App ID not available');
        return;
      }
      appIdRef.current = appId;

      window.OneSignalDeferred = window.OneSignalDeferred || [];

      // Queue init only once (avoids React StrictMode / multiple hook calls)
      if (!window.__tokenProOneSignalInitQueued) {
        window.__tokenProOneSignalInitQueued = true;

        window.OneSignalDeferred.push(async (OneSignal: any) => {
          try {
            if (!window.__tokenProOneSignalInitDone) {
              try {
                await OneSignal.init({
                  appId: appId,
                  // Ensure OneSignal uses the app's PWA service worker (single SW per scope)
                  serviceWorkerPath: '/sw.js',
                  serviceWorkerUpdaterPath: '/sw.js',
                  serviceWorkerParam: { scope: '/' },
                  notifyButton: {
                    enable: true,
                    size: 'medium',
                    position: 'bottom-right',
                    showCredit: false,
                    text: {
                      'tip.state.unsubscribed': 'Receber notificações',
                      'tip.state.subscribed': 'Notificações ativadas',
                      'tip.state.blocked': 'Notificações bloqueadas',
                      'message.prenotify': 'Clique para receber notificações',
                      'message.action.subscribed': 'Obrigado por se inscrever!',
                      'message.action.resubscribed': 'Você está inscrito para notificações',
                      'message.action.unsubscribed': 'Você não receberá mais notificações',
                      'dialog.main.title': 'Gerenciar notificações',
                      'dialog.main.button.subscribe': 'ATIVAR',
                      'dialog.main.button.unsubscribe': 'DESATIVAR',
                      'dialog.blocked.title': 'Desbloquear notificações',
                      'dialog.blocked.message': 'Siga estas instruções para permitir notificações:',
                    },
                  },
                  welcomeNotification: {
                    title: 'Token Pro',
                    message: 'Obrigado por ativar as notificações!',
                  },
                  promptOptions: {
                    slidedown: {
                      prompts: [
                        {
                          type: 'push',
                          autoPrompt: false,
                          text: {
                            actionMessage: 'Deseja receber notificações de vendas e mensagens?',
                            acceptButton: 'Permitir',
                            cancelButton: 'Agora não',
                          },
                        },
                      ],
                    },
                  },
                });
              } catch (err) {
                if (!isAlreadyInitializedError(err)) throw err;
              }

              window.__tokenProOneSignalInitDone = true;
            }

            setIsInitialized(true);

            // Attach this browser subscription to the logged-in admin
            await OneSignal.login(user.id);

            await syncStatus(OneSignal);

            // Keep state in sync
            try {
              OneSignal?.Notifications?.addEventListener?.('permissionChange', async () => {
                await syncStatus(OneSignal);
              });
            } catch {
              // ignore
            }

            try {
              OneSignal?.User?.PushSubscription?.addEventListener?.('change', async () => {
                await syncStatus(OneSignal);
              });
            } catch {
              // ignore
            }
          } catch (error) {
            console.error('Error initializing OneSignal:', error);
          }
        });
      } else {
        // If init was already queued, just make sure we bind external id + refresh status.
        void withOneSignal(async (OneSignal) => {
          setIsInitialized(Boolean(window.__tokenProOneSignalInitDone));
          try {
            await OneSignal.login(user.id);
          } catch {
            // ignore
          }
          await syncStatus(OneSignal);
          return null;
        });
      }
    };

    init();
  }, [user?.id, isAdmin]);

  const requestPermission = async () => {
    if (!user || !isAdmin) return false;

    // Browser-level blocked (can't show prompt again)
    if (getBrowserNotificationPermission() === 'denied') return false;

    // Get the App ID
    const appId = appIdRef.current || (await fetchAppId());
    if (!appId) {
      console.error('OneSignal App ID not available');
      return false;
    }

    try {
      const ok = await withOneSignal(async (OneSignal) => {
        // Ensure init (safe if already initialized)
        if (!window.__tokenProOneSignalInitDone) {
          try {
            await OneSignal.init({ appId });
          } catch (err) {
            if (!isAlreadyInitializedError(err)) throw err;
          }
          window.__tokenProOneSignalInitDone = true;
          setIsInitialized(true);
        }

        await OneSignal.login(user.id);

        // Shows the slidedown + triggers the native browser prompt when applicable
        await OneSignal.Slidedown?.promptPush?.();

        // Ensure the subscription is opted-in (fixes "unsubscribed" targeting)
        await OneSignal?.User?.PushSubscription?.optIn?.();

        await syncStatus(OneSignal);
        return true;
      });

      if (!ok) return false;

      // Final authority: browser permission
      return getBrowserNotificationPermission() === 'granted';
    } catch (error) {
      console.error('Error requesting permission:', error);
      return false;
    }
  };

  const forceResubscribe = async () => {
    if (!user || !isAdmin) return false;

    const appId = appIdRef.current || (await fetchAppId());
    if (!appId) {
      console.error('OneSignal App ID not available');
      return false;
    }

    try {
      console.log('🔄 Iniciando limpeza completa do OneSignal...');
      
      const ok = await withOneSignal(async (OneSignal) => {
        // Step 1: Logout the external user ID
        try {
          await OneSignal.logout();
          console.log('✅ Logout do external user ID realizado');
        } catch (e) {
          console.log('⚠️ Erro no logout (pode ser normal):', e);
        }
        
        // Step 2: Force opt-out
        try {
          await OneSignal?.User?.PushSubscription?.optOut?.();
          console.log('✅ Opt-out realizado');
        } catch (e) {
          console.log('⚠️ Erro no opt-out:', e);
        }

        // Step 3: Wait for changes to take effect
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Step 4: Force opt-in
        try {
        await OneSignal?.User?.PushSubscription?.optIn?.();
          console.log('✅ Opt-in realizado');
        } catch (e) {
          console.log('❌ Erro no opt-in:', e);
          throw e;
        }
        
        // Step 5: Wait a bit more
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Step 6: Re-login to ensure external_user_id is set
        try {
        await OneSignal.login(user.id);
          console.log('✅ Re-login realizado com user ID:', user.id);
        } catch (e) {
          console.log('❌ Erro no re-login:', e);
          throw e;
        }

        await syncStatus(OneSignal);
        
        // Step 7: Verify final status
        const isOptedIn = await OneSignal?.User?.PushSubscription?.optedIn;
        const playerId = await OneSignal?.User?.PushSubscription?.id;
        
        console.log('🎯 Status final:', { isOptedIn, playerId });
        
        return true;
      });

      return ok;
    } catch (error) {
      console.error('Error forcing resubscribe:', error);
      return false;
    }
  };

  return {
    isInitialized,
    isSubscribed,
    requestPermission,
    forceResubscribe,
    diagnosticInfo,
  };
};
