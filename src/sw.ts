/// <reference lib="webworker" />

// CRITICAL: OneSignal SDK must be loaded FIRST before any other code
// This ensures OneSignal can properly register push subscriptions
console.log('🔧 Service Worker: Carregando OneSignal SDK...');
importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
console.log('✅ Service Worker: OneSignal SDK carregado');

import { clientsClaim } from "workbox-core";
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<unknown>;
};

console.log('🚀 Service Worker: Inicializando...');

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

// Precaches assets injected by vite-plugin-pwa
precacheAndRoute(self.__WB_MANIFEST);

console.log('✅ Service Worker: Pronto e ativo');

// Listen for push events to ensure OneSignal integration is working
self.addEventListener('push', (event) => {
  console.log('📨 Service Worker: Push event recebido', event);
});

// Listen for notification click events
self.addEventListener('notificationclick', (event) => {
  console.log('🔔 Service Worker: Notification click', event);
});

// Confirm service worker is properly handling OneSignal
self.addEventListener('message', (event) => {
  console.log('💬 Service Worker: Message recebido', event.data);
});
