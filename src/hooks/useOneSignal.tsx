import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';

declare global {
  interface Window {
    OneSignalDeferred?: ((OneSignal: any) => void)[];
    OneSignal?: any;
  }
}

export const useOneSignal = () => {
  const { user, isAdmin } = useAuth();
  const [isInitialized, setIsInitialized] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    const initOneSignal = async () => {
      // Only initialize for admin users
      if (!user || !isAdmin) return;

      const appId = import.meta.env.VITE_ONESIGNAL_APP_ID;
      if (!appId) {
        console.warn('VITE_ONESIGNAL_APP_ID not configured');
        return;
      }

      window.OneSignalDeferred = window.OneSignalDeferred || [];
      
      window.OneSignalDeferred.push(async (OneSignal: any) => {
        try {
          await OneSignal.init({
            appId: appId,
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
                    autoPrompt: true,
                    text: {
                      actionMessage: 'Deseja receber notificações de vendas e mensagens?',
                      acceptButton: 'Permitir',
                      cancelButton: 'Agora não',
                    },
                    delay: {
                      pageViews: 1,
                      timeDelay: 5,
                    },
                  },
                ],
              },
            },
          });

          setIsInitialized(true);

          // Set external user ID for targeting
          await OneSignal.login(user.id);

          // Check subscription status
          const permission = await OneSignal.Notifications.permission;
          setIsSubscribed(permission);

          // Listen for subscription changes
          OneSignal.Notifications.addEventListener('permissionChange', (permission: boolean) => {
            setIsSubscribed(permission);
          });

          console.log('OneSignal initialized for admin:', user.id);
        } catch (error) {
          console.error('Error initializing OneSignal:', error);
        }
      });
    };

    initOneSignal();
  }, [user, isAdmin]);

  const requestPermission = async () => {
    if (!window.OneSignal) return false;
    
    try {
      await window.OneSignal.Slidedown.promptPush();
      return true;
    } catch (error) {
      console.error('Error requesting permission:', error);
      return false;
    }
  };

  return {
    isInitialized,
    isSubscribed,
    requestPermission,
  };
};
