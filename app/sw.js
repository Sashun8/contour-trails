// Only the fixed assets in this app's scope are cached. No user data.
// Raise the version with every change to these files, or returning visitors keep the old ones.
const cacheName='contour-v2-'+self.registration.scope;
const files=['./','index.html','style.css','trail.js','plots.js','app.js','data/routes.js',
  'data/dome.jpg','data/incline.jpg','data/kaibab.jpg','data/barr.jpg'];
const urls=files.map(path=>new URL(path,self.registration.scope).href);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(urls)));
});
self.addEventListener('activate',event=>{
  const old=name=>/^contour-v\d+-/.test(name) && name.endsWith('-'+self.registration.scope) && name!==cacheName;
  event.waitUntil(caches.keys().then(names=>Promise.all(names.filter(old).map(name=>caches.delete(name)))));
});
self.addEventListener('fetch',event=>{
  if(event.request.method==='GET' && urls.includes(event.request.url))
    event.respondWith(caches.open(cacheName).then(cache=>cache.match(event.request)).then(hit=>hit||fetch(event.request)));
});
