// Service worker do aplicativo instalado (TASK-122). O build troca os marcadores e publica em sw.js.
// Só é registrado com o Oásis instalado (src/ui/app/servico.ts).
//
// A página vem sempre da rede, e a cópia só entra sem conexão. É o que impede oferta velha de
// semestre: página nova aponta para arquivos de turma novos, porque o nome deles tem hash.
const VERSAO = "__VERSAO__";
const NUCLEO = __NUCLEO__;
const PREFIXO = "oasis-app:" + self.registration.scope + ":";
const CACHE = PREFIXO + VERSAO;
const RAIZ = self.registration.scope;
const ESPERA_DA_REDE_MS = 5000;
// O servidor pode mandar "Vary: Origin", e o script da página leva Origin mas o pedido da instalação
// não. Os arquivos são iguais para todos, então o cabeçalho não importa.
const SEM_VARY = { ignoreVary: true };

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(NUCLEO.map((u) => new Request(new URL(u, RAIZ), { cache: "no-cache" }))))
      .then(() => self.skipWaiting()),
  );
});

// Fica a versão atual e a anterior, para uma tela aberta antes da troca não perder arquivo.
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nomes) => {
        const antigos = nomes.filter((n) => n.startsWith(PREFIXO) && n !== CACHE);
        return Promise.all(antigos.slice(0, -1).map((n) => caches.delete(n)));
      })
      .then(() => self.clients.claim()),
  );
});

async function guardar(chave, resposta) {
  if (!resposta.ok || resposta.type !== "basic") return;
  const copia = resposta.clone();
  try {
    await (await caches.open(CACHE)).put(chave, copia);
  } catch {
    // Sem espaço no aparelho. A resposta segue para a tela do mesmo jeito.
  }
}

async function pagina(e) {
  const url = new URL(e.request.url);
  const chave = url.origin + url.pathname;
  const rede = fetch(e.request, { cache: "no-cache" });
  e.waitUntil(rede.then((r) => guardar(chave, r)).catch(() => {}));
  const copia = async () => (await caches.open(CACHE).then((c) => c.match(chave, SEM_VARY))) ?? (await caches.match(chave, SEM_VARY));
  const demora = new Promise((ok) => setTimeout(ok, ESPERA_DA_REDE_MS)).then(copia);
  try {
    return (await Promise.race([rede, demora])) ?? (await rede);
  } catch {
    return (await copia()) ?? (await caches.match(RAIZ, SEM_VARY)) ?? Response.error();
  }
}

async function arquivoComHash(e) {
  const cache = await caches.open(CACHE);
  const daVersao = await cache.match(e.request, SEM_VARY);
  if (daVersao) return daVersao;
  const anterior = await caches.match(e.request, SEM_VARY);
  if (anterior) {
    e.waitUntil(guardar(e.request, anterior.clone()));
    return anterior;
  }
  const r = await fetch(e.request);
  e.waitUntil(guardar(e.request, r));
  return r;
}

async function outroArquivo(e) {
  try {
    const r = await fetch(e.request);
    e.waitUntil(guardar(e.request, r));
    return r;
  } catch {
    return (await caches.match(e.request, SEM_VARY)) ?? Response.error();
  }
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  // "no-store" é a conferência de versão, que precisa ver a rede.
  if (request.method !== "GET" || request.cache === "no-store" || request.headers.has("range")) return;
  if (!request.url.startsWith(RAIZ)) return;
  if (request.mode === "navigate") e.respondWith(pagina(e));
  else if (request.url.startsWith(RAIZ + "assets/")) e.respondWith(arquivoComHash(e));
  else e.respondWith(outroArquivo(e));
});

// A primeira abertura acontece antes de o service worker assumir. A página manda o que já baixou.
self.addEventListener("message", (e) => {
  if (e.data?.tipo !== "guardar" || !Array.isArray(e.data.enderecos)) return;
  const enderecos = e.data.enderecos.filter((u) => typeof u === "string" && u.startsWith(RAIZ + "assets/"));
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      for (const u of enderecos) {
        if (await c.match(u, SEM_VARY)) continue;
        await c.add(u).catch(() => {});
      }
    }),
  );
});
