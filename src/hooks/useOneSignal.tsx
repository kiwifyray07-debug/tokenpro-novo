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

// Detect iOS PWA (standalone mode)
const isIOSPWA = (): boolean => {
  try {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/i.test(ua);
    const isStandalone = 
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any)?.standalone === true;
    return isIOS && isStandalone;
  } catch {
    return false;
  }
};

// Detect if running on iOS (any mode)
const isIOSDevice = (): boolean => {
  try {
    const ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/i.test(ua);
  } catch {
    return false;
  }
};

const buildOneSignalInitOptions = (appId: string) => ({
  appId,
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

const waitForPlayerId = async (OneSignal: any, timeoutMs?: number): Promise<string | null> => {
  // iOS needs longer timeout due to known delays in Web Push registration
  const effectiveTimeout = timeoutMs ?? (isIOSDevice() ? 30000 : 15000);
  const pollInterval = isIOSDevice() ? 1000 : 750; // Slower polling on iOS
  
  console.log(`⏳ Aguardando Player ID (timeout: ${effectiveTimeout}ms, iOS: ${isIOSDevice()})...`);
  
  const start = Date.now();
  // Poll until OneSignal assigns the subscription id ("Player ID")
  while (Date.now() - start < effectiveTimeout) {
    const id = OneSignal?.User?.PushSubscription?.id || null;
    if (id) {
      console.log(`✅ Player ID obtido em ${Date.now() - start}ms`);
      return id;
    }
    await new Promise((r) => setTimeout(r, pollInterval));
  }
  
  console.warn(`⚠️ Timeout após ${effectiveTimeout}ms aguardando Player ID`);
  return null;
};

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

// Wait for service worker to be ready
const waitForServiceWorker = async (): Promise<boolean> => {
  if (!('serviceWorker' in navigator)) {
    console.error('❌ Service Worker não suportado neste navegador');
    return false;
  }

  try {
    console.log('🔍 Verificando Service Worker...');
    
    // Wait for the service worker to be ready
    const registration = await navigator.serviceWorker.ready;
    
    if (registration.active) {
      console.log('✅ Service Worker ativo:', registration.active.scriptURL);
      return true;
    }
    
    console.log('⏳ Service Worker ainda não está ativo, aguardando...');
    
    // Wait a bit more for it to activate
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg?.active) {
      console.log('✅ Service Worker ativo após aguardar:', reg.active.scriptURL);
      return true;
    }
    
    console.error('❌ Service Worker não está ativo');
    return false;
  } catch (err) {
    console.error('❌ Erro ao verificar Service Worker:', err);
    return false;
  }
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
    serviceWorkerState: string | null;
    isIOSPWA: boolean;
    isIOSDevice: boolean;
  }>({
    browserPermission: 'unknown',
    oneSignalOptedIn: undefined,
    userId: null,
    playerId: null,
    serviceWorkerState: null,
    isIOSPWA: false,
    isIOSDevice: false,
  });
  const appIdRef = useRef<string | null>(null);

  const ensureInitialized = async (OneSignal: any, appId: string) => {
    if (window.__tokenProOneSignalInitDone) return;

    // CRITICAL: Wait for service worker to be ready before initializing OneSignal
    const swReady = await waitForServiceWorker();
    if (!swReady) {
      console.error('❌ Service Worker não está pronto. OneSignal não pode inicializar.');
      return;
    }

    try {
      await OneSignal.init(buildOneSignalInitOptions(appId));
    } catch (err) {
      if (!isAlreadyInitializedError(err)) throw err;
    }

    window.__tokenProOneSignalInitDone = true;
    setIsInitialized(true);
  };

  const syncStatus = async (OneSignal: any) => {
    try {
      console.log('🔄 Sincronizando status do OneSignal...');
      
      const permission = await OneSignal?.Notifications?.permission;
      const granted = isGranted(permission) || getBrowserNotificationPermission() === 'granted';

      // v16: Device-User model
      const optedIn = OneSignal?.User?.PushSubscription?.optedIn;
      const userId = OneSignal?.User?.onesignalId || null;
      const playerId = OneSignal?.User?.PushSubscription?.id || null;
      // IMPORTANT: Only consider "subscribed" when we have a real device subscription id.
      const subscribed = Boolean(playerId) && (typeof optedIn === 'boolean' ? optedIn : granted);
      setIsSubscribed(subscribed);

      // Collect diagnostic info
      const browserPerm = getBrowserNotificationPermission();
      
      // Check service worker state
      let swState = 'not-supported';
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.active) {
          swState = 'active';
        } else if (reg?.installing) {
          swState = 'installing';
        } else if (reg?.waiting) {
          swState = 'waiting';
        } else {
          swState = 'not-registered';
        }
      }

      const iosDevice = isIOSDevice();
      const iosPwa = isIOSPWA();
      
      console.log('📊 Diagnostic Info:', {
        browserPermission: browserPerm,
        oneSignalOptedIn: optedIn,
        userId,
        playerId,
        isSubscribed: subscribed,
        serviceWorkerState: swState,
        isIOSDevice: iosDevice,
        isIOSPWA: iosPwa,
      });
      
      if (!playerId) {
        console.warn('⚠️ ALERTA: Player ID (ID do Dispositivo) não está registrado!');
        console.log('🔍 Verificando detalhes do PushSubscription...');
        console.log('PushSubscription:', OneSignal?.User?.PushSubscription);
        console.log('Service Worker State:', swState);
        
        if (iosPwa) {
          console.warn('📱 iOS PWA detectado sem Player ID - pode ser necessário limpar cache do Safari');
        }
      }

      setDiagnosticInfo({
        browserPermission: browserPerm,
        oneSignalOptedIn: optedIn,
        userId,
        playerId,
        serviceWorkerState: swState,
        isIOSPWA: iosPwa,
        isIOSDevice: iosDevice,
      });
    } catch {
      console.error('❌ Erro ao sincronizar status');
      // If we fail to read OneSignal state, do NOT assume subscribed; require a device id.
      setIsSubscribed(false);
      setDiagnosticInfo({
        browserPermission: getBrowserNotificationPermission(),
        oneSignalOptedIn: undefined,
        userId: null,
        playerId: null,
        serviceWorkerState: null,
        isIOSPWA: isIOSPWA(),
        isIOSDevice: isIOSDevice(),
      });
    }
  };

  useEffect(() => {
    const init = async () => {
      if (!user || !isAdmin) return;

      // Wait for OneSignal SDK to load
      let attempts = 0;
      while (!window.OneSignalDeferred && attempts < 50) {
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
      }
      
      if (!window.OneSignalDeferred) {
        console.error('❌ OneSignal SDK não foi carregado após 5 segundos');
        return;
      }
      
      console.log('✅ OneSignal SDK carregado');

      // Fetch the App ID from edge function
      const appId = await fetchAppId();
      if (!appId) {
        console.error('OneSignal App ID not available');
        return;
      }
      appIdRef.current = appId;
      console.log('✅ OneSignal App ID obtido:', appId);

      window.OneSignalDeferred = window.OneSignalDeferred || [];

      // Queue init only once (avoids React StrictMode / multiple hook calls)
      if (!window.__tokenProOneSignalInitQueued) {
        window.__tokenProOneSignalInitQueued = true;

        window.OneSignalDeferred.push(async (OneSignal: any) => {
          try {
            await ensureInitialized(OneSignal, appId);
            console.log('✅ OneSignal inicializado (config consistente)');

            // Attach this browser subscription to the logged-in admin
            await OneSignal.login(user.id);
            console.log('✅ Login realizado com user ID:', user.id);

            // Check if we need to opt-in (in case of unsubscribed state)
            const currentOptedIn = await OneSignal?.User?.PushSubscription?.optedIn;
            const currentPlayerId = await OneSignal?.User?.PushSubscription?.id;
            
            console.log('📊 Estado após login:', {
              optedIn: currentOptedIn,
              playerId: currentPlayerId
            });
            
            // If not opted in or no player ID, force opt-in
            if (!currentOptedIn || !currentPlayerId) {
              console.log('⚠️ Usuário não está opt-in ou sem Player ID. Forçando opt-in...');
              try {
                await OneSignal?.User?.PushSubscription?.optIn?.();
                console.log('✅ Opt-in forçado realizado');

                const newPlayerId = await waitForPlayerId(OneSignal, 15000);
                console.log('🆔 Novo Player ID após opt-in:', newPlayerId);
              } catch (e) {
                console.error('❌ Erro ao forçar opt-in:', e);
              }
            }

            await syncStatus(OneSignal);
            console.log('📊 Status sincronizado');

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

    // iOS web push generally requires the app to be installed (standalone / home screen)
    try {
      const ua = window.navigator.userAgent || '';
      const isIOS = /iPad|iPhone|iPod/i.test(ua);
      const isStandalone =
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (window.navigator as any)?.standalone === true;
      if (isIOS && !isStandalone) {
        console.warn('📱 iOS detectado fora do modo instalado (standalone). Push pode não funcionar.');
        return false;
      }
    } catch {
      // ignore
    }

    // Get the App ID
    const appId = appIdRef.current || (await fetchAppId());
    if (!appId) {
      console.error('OneSignal App ID not available');
      return false;
    }

    try {
      // Ensure service worker is ready before requesting permission
      const swReady = await waitForServiceWorker();
      if (!swReady) {
        console.error('❌ Service Worker não está pronto. Não é possível solicitar permissão.');
        return false;
      }

      console.log('🔔 Solicitando permissão de notificação...');
      
      const ok = await withOneSignal(async (OneSignal) => {
        // Ensure init (ALWAYS with the same SW config)
        await ensureInitialized(OneSignal, appId);

        // First request native push permission (before any opt-in)
        // This triggers the iOS/browser permission prompt
        console.log('🔔 Solicitando permissão nativa do navegador...');
        try {
          const permission = await Notification.requestPermission();
          console.log('📋 Resultado da permissão nativa:', permission);
          if (permission !== 'granted') {
            console.error('❌ Usuário não concedeu permissão');
            return false;
          }
        } catch (e) {
          console.log('⚠️ Erro ao solicitar permissão nativa:', e);
        }

        await OneSignal.login(user.id);

        // Shows the slidedown (may be no-op if permission already granted)
        await OneSignal.Slidedown?.promptPush?.();

        // CRITICAL: Create a fresh opt-in subscription
        console.log('✅ Criando nova subscrição opt-in...');
        await OneSignal?.User?.PushSubscription?.optIn?.();

        let playerId = await waitForPlayerId(OneSignal);
        console.log('🆔 Player ID após opt-in:', playerId);

        // iOS Retry: If no Player ID on first attempt, wait and retry
        if (!playerId && isIOSPWA()) {
          console.log('🔄 iOS PWA: Player ID não obtido. Tentando novamente em 3 segundos...');
          await new Promise(r => setTimeout(r, 3000));
          
          // Force a new opt-in attempt
          try {
            await OneSignal?.User?.PushSubscription?.optIn?.();
            console.log('✅ iOS: Segundo opt-in realizado');
          } catch (e) {
            console.log('⚠️ iOS: Erro no segundo opt-in:', e);
          }
          
          playerId = await waitForPlayerId(OneSignal, 20000);
          console.log('🆔 iOS: Player ID após segunda tentativa:', playerId);
        }

        await syncStatus(OneSignal);
        return Boolean(playerId);
      });

      if (!ok) return false;

      // Final authority: browser permission
      const finalPermission = getBrowserNotificationPermission() === 'granted';
      console.log('✅ Permissão final:', finalPermission);
      return finalPermission;
    } catch (error) {
      console.error('Error requesting permission:', error);
      return false;
    }
  };

  const forceResubscribe = async () => {
    if (!user || !isAdmin) return false;

    // iOS web push generally requires the app to be installed (standalone / home screen)
    try {
      const ua = window.navigator.userAgent || '';
      const isIOS = /iPad|iPhone|iPod/i.test(ua);
      const isStandalone =
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (window.navigator as any)?.standalone === true;
      if (isIOS && !isStandalone) {
        console.warn('📱 iOS detectado fora do modo instalado (standalone). Push pode não funcionar.');
        return false;
      }
    } catch {
      // ignore
    }

    const appId = appIdRef.current || (await fetchAppId());
    if (!appId) {
      console.error('OneSignal App ID not available');
      return false;
    }

    try {
      console.log('🔄 Iniciando limpeza completa do OneSignal...');
      
      // Ensure service worker is ready
      const swReady = await waitForServiceWorker();
      if (!swReady) {
        console.error('❌ Service Worker não está pronto.');
        return false;
      }
      
      const ok = await withOneSignal(async (OneSignal) => {
        // Ensure init (ALWAYS with the same SW config)
        await ensureInitialized(OneSignal, appId);

        // Step 1: Complete logout to detach external_user_id
        try {
          await OneSignal.logout();
          console.log('✅ Logout do external user ID realizado');
        } catch (e) {
          console.log('⚠️ Erro no logout (pode ser normal):', e);
        }
        
        // Step 2: Wait a bit to avoid race conditions
        console.log('⏳ Aguardando (1s)...');
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Step 3: First request native push permission (before any opt-in)
        // This triggers the iOS/browser permission prompt
        console.log('🔔 Solicitando permissão nativa do navegador...');
        try {
          const permission = await Notification.requestPermission();
          console.log('📋 Resultado da permissão nativa:', permission);
          if (permission !== 'granted') {
            console.error('❌ Usuário não concedeu permissão');
            return false;
          }
        } catch (e) {
          console.log('⚠️ Erro ao solicitar permissão nativa:', e);
        }

        // Step 4: Re-login with user ID (creates fresh association)
        try {
          await OneSignal.login(user.id);
          console.log('✅ Re-login realizado com user ID:', user.id);
        } catch (e) {
          console.log('❌ Erro no re-login:', e);
          throw e;
        }
        
        // Step 5: Use OneSignal's slidedown (may be no-op if permission already granted)
        try {
          await OneSignal.Slidedown?.promptPush?.();
        } catch (e) {
          console.log('⚠️ Slidedown não disponível (pode ser normal)');
        }
        
        // Step 6: Create fresh opt-in subscription
        console.log('✅ Criando nova subscrição opt-in...');
        try {
          await OneSignal?.User?.PushSubscription?.optIn?.();
          console.log('✅ Opt-in realizado');
        } catch (e) {
          console.log('❌ Erro no opt-in:', e);
          throw e;
        }

        // Step 7: Verify final status (poll for iOS with extended timeout)
        let playerId = await waitForPlayerId(OneSignal);
        console.log('🆔 Player ID após opt-in:', playerId);
        
        // iOS Retry: If no Player ID on first attempt, wait and retry
        if (!playerId && isIOSPWA()) {
          console.log('🔄 iOS PWA: Player ID não obtido. Tentando novamente em 3 segundos...');
          await new Promise(r => setTimeout(r, 3000));
          
          // Force a new opt-in attempt
          try {
            await OneSignal?.User?.PushSubscription?.optIn?.();
            console.log('✅ iOS: Segundo opt-in realizado');
          } catch (e) {
            console.log('⚠️ iOS: Erro no segundo opt-in:', e);
          }
          
          playerId = await waitForPlayerId(OneSignal, 20000);
          console.log('🆔 iOS: Player ID após segunda tentativa:', playerId);
        }
        
        await syncStatus(OneSignal);

        const isOptedIn = await OneSignal?.User?.PushSubscription?.optedIn;
        
        console.log('🎯 Status final:', { isOptedIn, playerId, isIOSPWA: isIOSPWA() });
        
        if (!playerId) {
          console.error('❌ Player ID ainda não registrado após aguardar');
          if (isIOSPWA()) {
            console.warn('📱 iOS PWA: Recomendado limpar cache do Safari e reinstalar o PWA');
          }
          return false;
        }
        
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
