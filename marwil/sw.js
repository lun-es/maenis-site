// Maison Marwil : le site reste disponible quand la connexion coupe ou rame (réseaux mobiles instables).
// Après une première visite, les pages, les styles, les images et la 3D sont gardés sur le téléphone :
// - pages et scripts : on essaie le réseau (pour avoir les derniers prix), et s'il ne répond pas en 4 secondes
//   ou coupe, on montre la dernière version gardée ;
// - images, police, modèle 3D : on montre tout de suite la version gardée, et on la met à jour en silence.
// Rien n'est gardé pour les autres sites (WhatsApp, tableur des commandes).
const VERSION = "marwil-2026-12-02";
const BASE = new URL("./", self.location).pathname;
const ESSENTIEL = ["", "index.html", "collection.html", "produit.html", "comment.html", "suivi.html", "mentions.html",
  "commun.css", "commun.js", "catalogue.js", "monogramme.js", "reservation.js", "commandes.js", "telephone3d.js",
  "vendor/polices.css", "vendor/polices/outfit-latin.woff2", "vendor/polices/outfit-latin-ext.woff2",
  "images/accueil-orange-683.webp", "images/couverture-pierre-683.webp"].map(f => BASE + f);
const PLUS_TARD = ["vendor/three/three.js", "vendor/three/GLTFLoader.js", "vendor/three/RoomEnvironment.js",
  "vendor/three/meshopt_decoder.js", "modeles/iphone-pro.glb"].map(f => BASE + f);

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ESSENTIEL).then(() => c.addAll(PLUS_TARD).catch(() => {}))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("marwil-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const delai = (ms) => new Promise((_, ko) => setTimeout(() => ko(new Error("trop lent")), ms));
async function reseauDabord(req) {
  const c = await caches.open(VERSION);
  try {
    const r = await Promise.race([fetch(req), delai(4000)]);
    if (r && r.ok) c.put(req, r.clone());
    return r;
  } catch (e) {
    const g = await c.match(req, { ignoreSearch: req.mode === "navigate" }) || (req.mode === "navigate" ? await c.match(BASE + "index.html") : null);
    if (g) return g;
    throw e;
  }
}
async function gardeDabord(req) {
  const c = await caches.open(VERSION), g = await c.match(req);
  const frais = fetch(req).then(r => { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
  return g || (await frais) || fetch(req);
}
self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== self.location.origin || !u.pathname.startsWith(BASE)) return;
  if (req.mode === "navigate" || /\.(html|js|css)$/.test(u.pathname) || u.pathname === BASE) e.respondWith(reseauDabord(req));
  else e.respondWith(gardeDabord(req));
});
