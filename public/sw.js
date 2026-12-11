// Service Worker for SamadhanPoint PWA
const CACHE_VERSION = 'v9';
const STATIC_CACHE = `samadhanpoint-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `samadhanpoint-dynamic-${CACHE_VERSION}`;
const API_CACHE = `samadhanpoint-api-${CACHE_VERSION}`;

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/logo.svg',
  '/samadhanpoint-logo.svg',
  '/pwa-192.webp',
  '/pwa-512.webp'
];

// Install Event: Pre-cache App Shell Assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('[SW] Pre-caching Application Shell assets');
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activate Event: Delete Outdated Caches & Claim Clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (
            cache !== STATIC_CACHE &&
            cache !== DYNAMIC_CACHE &&
            cache !== API_CACHE
          ) {
            console.log('[SW] Deleting stale cache:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event: Multi-Strategy Caching for Application Shell, Static Assets, and Critical APIs
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Background Sync / Offline Grievance Submission POST Interceptor
  if (request.method === 'POST' && url.pathname.includes('/api/grievances')) {
    event.respondWith(
      fetch(request.clone()).catch(async (error) => {
        console.log('[SW] Network offline. Intercepting grievance submission for local background sync.', error);
        
        await queueFailedRequest(request.clone());
        
        if ('sync' in self.registration) {
          try {
            await self.registration.sync.register('sync-failed-grievances');
          } catch (e) {
            console.warn('[SW] Sync registration note:', e);
          }
        }
        
        return new Response(JSON.stringify({
          success: true,
          queued: true,
          offline: true,
          message: 'Network offline. Your grievance ticket has been queued securely on your device and will be submitted automatically when internet connectivity is restored.'
        }), {
          status: 202, // Accepted for offline processing
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // Skip non-GET requests or chrome-extension schemes
  if (request.method !== 'GET' || url.protocol === 'chrome-extension:') {
    return;
  }

  // NEVER intercept or cache Vite dev server modules, source files, or pre-bundled node_modules
  if (
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    /\.(tsx?|jsx?|mjs|map)$/i.test(url.pathname) ||
    url.searchParams.has('v') ||
    url.searchParams.has('t') ||
    url.searchParams.has('import')
  ) {
    return;
  }

  // Strategy 1: Critical Municipal API Routes (/api/...)
  // Network-First with 3.5-second timeout and cache fallback
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      (async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);

        try {
          const networkResponse = await fetch(request, { signal: controller.signal });
          clearTimeout(timeoutId);
          
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(API_CACHE).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        } catch (fetchErr) {
          clearTimeout(timeoutId);
          console.warn('[SW] API fetch failed or timed out, checking API cache for:', url.pathname);

          const cachedResponse = await caches.match(request);
          if (cachedResponse) {
            const headers = new Headers(cachedResponse.headers);
            headers.set('X-Samadhan-Cache', 'HIT');
            return new Response(cachedResponse.body, {
              status: cachedResponse.status,
              statusText: cachedResponse.statusText,
              headers
            });
          }

          // Safe fallback for un-cached endpoints
          return new Response(
            JSON.stringify({
              success: true,
              offline: true,
              data: [],
              message: 'Operating in offline municipal mode. Data will refresh once reconnected.',
              timestamp: new Date().toISOString()
            }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' }
            }
          );
        }
      })()
    );
    return;
  }

  // Strategy 2: HTML Page Navigation -> Network-First with App Shell Fallback
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put('/', responseClone));
          }
          return response;
        })
        .catch(() => {
          return caches.match(request).then((cached) => {
            return cached || caches.match('/index.html') || caches.match('/');
          });
        })
    );
    return;
  }

  // Strategy 3: Google Fonts & Web Fonts -> Cache-First
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    request.destination === 'font'
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // Strategy 4: Images and SVGs -> Cache-First with Network Revalidation
  if (
    request.destination === 'image' ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.ico') ||
    url.pathname.endsWith('.jpg')
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const responseClone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // Strategy 5: Production Hashed Static Assets (/assets/...) -> Stale-While-Revalidate
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
              const responseClone = networkResponse.clone();
              caches.open(DYNAMIC_CACHE).then((cache) => {
                cache.put(request, responseClone);
              });
            }
            return networkResponse;
          })
          .catch(() => {
            // Network failed, silently return stale cache if present
          });
        return cachedResponse || fetchPromise;
      })
    );
    return;
  }
});

// Push Notifications
self.addEventListener('push', (event) => {
  let data = { title: 'SamadhanPoint Alert', body: 'Update received regarding your municipal complaint.' };
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const title = data.title || data.notification?.title || 'SamadhanPoint Portal';
  const options = {
    body: data.body || data.notification?.body || 'New notification update',
    icon: '/pwa-192.webp',
    badge: '/pwa-192.webp',
    vibrate: [200, 100, 200],
    data: data.data || {},
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});

// Helper to broadcast messages to all connected client windows
async function broadcastToClients(message) {
  try {
    const clientList = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      client.postMessage(message);
    }
  } catch (err) {
    console.warn('[SW] Broadcast to clients error:', err);
  }
}

// Listen for messages from client
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data && event.data.type === 'CLEAR_CACHE') {
    caches.keys().then((keys) => {
      keys.forEach((key) => caches.delete(key));
    });
  } else if (event.data && event.data.type === 'TRIGGER_SYNC') {
    processFailedGrievancesQueue();
  } else if (event.data && (event.data.type === 'PING_SW_NETWORK' || event.data.type === 'CHECK_ACTIVE_CONNECTION')) {
    // Probe network connection actively
    fetch('/api/health', { method: 'HEAD', cache: 'no-store' })
      .then((res) => {
        const isOnline = res && (res.ok || res.status < 500);
        broadcastToClients({
          type: 'SW_NETWORK_STATUS',
          isOnline: !!isOnline,
          status: res.status,
          timestamp: Date.now()
        });
        if (isOnline) {
          broadcastToClients({
            type: 'SW_ONLINE_DETECTED',
            source: 'sw-health-probe',
            timestamp: Date.now()
          });
        }
      })
      .catch((err) => {
        broadcastToClients({
          type: 'SW_NETWORK_STATUS',
          isOnline: false,
          error: err?.message,
          timestamp: Date.now()
        });
      });
  }
});

// Background Sync Event
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-failed-grievances') {
    console.log('[SW] Background sync triggered for failed/offline grievances');
    event.waitUntil(processFailedGrievancesQueue());
  }
});

// IndexedDB for Service Worker Request Queue
const DB_NAME = 'nagrikmitra-sync-db';
const STORE_NAME = 'failed-requests-queue';
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) => reject(event.target.error);
  });
}

async function queueFailedRequest(request) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    
    const headers = {};
    for (const [key, value] of request.headers.entries()) {
      headers[key] = value;
    }
    
    let body;
    try {
      body = await request.clone().text();
    } catch(e) {
      body = null;
    }

    const serializedRequest = {
      url: request.url,
      method: request.method,
      headers: headers,
      body: body,
      timestamp: Date.now()
    };

    store.add(serializedRequest);
    
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[SW] Could not queue request to IndexedDB:', err);
  }
}

async function getQueuedRequests() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    return [];
  }
}

async function deleteQueuedRequest(id) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {}
}

async function processFailedGrievancesQueue() {
  const requests = await getQueuedRequests();
  
  if (!requests || requests.length === 0) return;
  
  console.log(`[SW] Found ${requests.length} queued grievance(s) to synchronize.`);
  let syncedCount = 0;
  
  for (const req of requests) {
    try {
      const response = await fetch(req.url, {
        method: req.method,
        headers: req.headers,
        body: req.body
      });
      
      if (response.ok) {
        console.log('[SW] Successfully synced queued grievance:', req.id);
        await deleteQueuedRequest(req.id);
        syncedCount++;
        
        self.registration.showNotification('Grievance Submitted', {
          body: 'Your offline complaint has been transmitted to municipal servers successfully.',
          icon: '/pwa-192.webp',
          badge: '/pwa-192.webp'
        });
      }
    } catch (error) {
      console.warn('[SW] Still offline during sync attempt:', error);
      break;
    }
  }

  // Notify client windows of sync completion
  if (syncedCount > 0) {
    const clientList = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      client.postMessage({
        type: 'OFFLINE_TICKETS_SYNCED',
        count: syncedCount
      });
    }
  }
}
