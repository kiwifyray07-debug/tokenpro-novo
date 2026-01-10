/// <reference lib="webworker" />

// OneSignal must be imported into the SAME service worker used by the PWA
// because browsers allow only one SW per scope.
importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");

import { clientsClaim } from "workbox-core";
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<unknown>;
};

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

// Precaches assets injected by vite-plugin-pwa
precacheAndRoute(self.__WB_MANIFEST);
