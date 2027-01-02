// The Xatla demo lives at https://demo.xatla.uz/ now. Phones that opened it here still run its old worker; this one takes
// its place, deletes the copy of the app it kept, removes itself, and takes open tabs to the new address. Later visits get
// the page that forwards (movedDemos in src/content/site.mjs).
const HERE = self.registration.scope
const NEW_ADDRESS = 'https://demo.xatla.uz/'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => event.waitUntil(retire()))

async function retire() {
  const kept = (await caches.keys()).filter((name) => name.startsWith(`xatla-app ${HERE} `)) // the demo's own, nothing else
  await Promise.all(kept.map((name) => caches.delete(name)))
  await self.registration.unregister()
  const tabs = await self.clients.matchAll({ type: 'window' })
  for (const tab of tabs) tab.navigate(tab.url.replace(HERE, NEW_ADDRESS)).catch(() => {}) // a closed tab is fine
}
