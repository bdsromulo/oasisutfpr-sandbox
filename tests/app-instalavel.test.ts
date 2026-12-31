// Aplicativo instalável (TASK-122). As telas são conferidas no navegador, em 390px.
import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { manifestoDoBeta, nucleoDoApp } from "../scripts/pwa";
import { passosDaInstalacao } from "../src/ui/app/ConviteInstalacao";
import { aparelho, dispensadoAinda } from "../src/ui/app/instalacao";
import { lerAtalho } from "../src/ui/app/navegacao";
import { PilulaFaleConosco } from "../src/ui/telas/Contato";
import { entradaDoHtml } from "../src/ui/app/servico";

const raiz = (c: string) => new URL(`../${c}`, import.meta.url);
const fonte = (c: string) => readFileSync(raiz(c), "utf8");

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko)";

describe("convite de instalação", () => {
  it.each([
    [`${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, 5, "ios", "safari"],
    [`${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`, 5, "ios", "chrome"],
    [`${IPHONE} Mobile/15E148 Instagram 350.0.0`, 5, "ios", "embutido"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15", 5, "ios", "safari"],
    [`${ANDROID} Chrome/143.0.0.0 Mobile Safari/537.36`, 5, "android", "chrome"],
    ["Mozilla/5.0 (Android 14; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0", 5, "android", "outro"],
    [`${ANDROID} Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 350.0.0`, 5, "android", "embutido"],
  ])("reconhece %s", (ua, toques, sistema, navegador) => {
    expect(aparelho(ua, toques)).toEqual({ sistema, navegador });
  });

  it("não aparece no computador, nem em Mac ou notebook com tela de toque", () => {
    expect(aparelho("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36", 10)).toBeNull();
    expect(aparelho("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.5 Safari/605.1.15", 0)).toBeNull();
  });

  it("fica dispensado por 30 dias", () => {
    const dia = 86_400_000;
    expect(dispensadoAinda(null, 100 * dia)).toBe(false);
    expect(dispensadoAinda(String(100 * dia), 129 * dia)).toBe(true);
    expect(dispensadoAinda(String(100 * dia), 131 * dia)).toBe(false);
  });

  it("dá os passos do sistema certo", () => {
    const texto = (a: Parameters<typeof passosDaInstalacao>[0]) =>
      renderToStaticMarkup(createElement("div", null, ...passosDaInstalacao(a)));
    expect(texto({ sistema: "ios", navegador: "safari" })).toContain("Adicionar à Tela de Início");
    expect(texto({ sistema: "android", navegador: "outro" })).toContain("Instalar app");
    expect(texto({ sistema: "android", navegador: "embutido" })).toContain("Abrir no Chrome");
  });
});

describe("manifesto", () => {
  const m = JSON.parse(fonte("public/site.webmanifest"));

  it("aponta só para arquivos que existem e tem ícone recortável", () => {
    for (const { src } of [...m.icons, ...m.screenshots]) {
      expect(existsSync(raiz(`public/${src.split("?")[0]}`)), src).toBe(true);
    }
    expect(m.icons.some((i: { purpose: string; sizes: string }) => i.purpose === "maskable" && i.sizes === "512x512")).toBe(true);
  });

  it("usa endereços relativos, para valer na raiz e na subpasta do sandbox", () => {
    for (const u of [m.start_url, m.scope, ...m.shortcuts.map((s: { url: string }) => s.url)]) expect(u).toMatch(/^\.\//);
  });

  it("todo atalho leva a uma tela", () => {
    for (const s of m.shortcuts) expect(lerAtalho(s.url.slice(2)), s.url).not.toBeNull();
    expect(lerAtalho("?ir=nada")).toBeNull();
  });

  it("o beta instala com outro nome", () => {
    expect(JSON.parse(manifestoDoBeta(fonte("public/site.webmanifest"))).short_name).toBe("Oásis teste");
  });
});

it("guarda na instalação as telas e deixa de fora os dados de curso", () => {
  const p = (fileName: string, moduleIds: string[], extra = {}) => ({ type: "chunk" as const, fileName, isEntry: false, imports: [], moduleIds, ...extra });
  const nucleo = nucleoDoApp({
    "assets/index.js": p("assets/index.js", ["/r/src/main.tsx"], { isEntry: true, imports: ["assets/comum.js"] }),
    "assets/comum.js": p("assets/comum.js", ["/r/node_modules/react/index.js"]),
    b: p("assets/Simulador.js", ["C:\\r\\src\\ui\\telas\\TelaSimuladorFormatura.tsx"]),
    c: p("assets/matriz-981.js", ["/r/data/matriz-981.json"]),
    d: p("assets/bsi.js", ["/r/src/domain/ofertas/bsi.ts"]),
    e: { type: "asset", fileName: "assets/index.css" },
    f: { type: "asset", fileName: "assets/outfit-latin-400-normal-x.woff2" },
    g: { type: "asset", fileName: "assets/outfit-latin-ext-400-normal-x.woff2" },
  });
  for (const n of ["./", "assets/index.js", "assets/comum.js", "assets/Simulador.js", "assets/index.css", "assets/outfit-latin-400-normal-x.woff2"]) expect(nucleo).toContain(n);
  for (const n of ["assets/matriz-981.js", "assets/bsi.js", "assets/outfit-latin-ext-400-normal-x.woff2"]) expect(nucleo).not.toContain(n);
});

it("acha o arquivo de entrada no HTML publicado", () => {
  expect(entradaDoHtml('<script type="module" crossorigin src="/assets/index-A.js"></script>')).toBe("/assets/index-A.js");
  expect(entradaDoHtml("<p>fora do ar</p>")).toBeNull();
});

describe("reportar no aplicativo", () => {
  const props = { contextoDaTela: () => { throw new Error("só ao tocar"); }, gerarSavefile: null, identidade: null };
  it("mostra o reporte na barra com símbolo de aviso, e o envelope só quando abre o e-mail", () => {
    const html = (receptorAtivo: boolean) =>
      renderToStaticMarkup(createElement(PilulaFaleConosco, { ...props, naBarra: true, receptorAtivo }));
    expect(html(true)).toContain('aria-label="Reportar ou sugerir"');
    expect(html(false)).toContain("mailto:");
    const envelope = '<rect x="2.75" y="5"';
    expect(html(true)).not.toContain(envelope);
    expect(html(false)).toContain(envelope);
  });

  it("não depende de histórico nem da tela aberta", () => {
    const barra = fonte("src/ui/App.tsx").split("<BarraDoApp")[1].split("onNovidades")[0];
    expect(barra).toMatch(/reporte=\{\s*<PilulaFaleConosco\s+naBarra/);
  });
});

describe("service worker", () => {
  const RAIZ = "https://x.br/oasis/";
  /** Roda o sw.js com rede e armazenamento de mentira. */
  function montar(rede: (u: string) => Promise<Response>) {
    const caixas = new Map<string, Map<string, Response>>();
    const url = (r: unknown) => String(typeof r === "string" ? r : r instanceof URL ? r.href : (r as Request).url);
    const abrir = (n: string) => {
      const m = caixas.get(n) ?? caixas.set(n, new Map()).get(n)!;
      return { match: async (r: unknown) => m.get(url(r))?.clone(), put: async (r: unknown, v: Response) => void m.set(url(r), v) };
    };
    const caches = {
      open: async (n: string) => abrir(n),
      keys: async () => [...caixas.keys()],
      delete: async (n: string) => caixas.delete(n),
      match: async (r: unknown) => [...caixas.values()].map((m) => m.get(url(r))).find(Boolean)?.clone(),
    };
    const ouvintes: Record<string, (e: unknown) => void> = {};
    const self = { registration: { scope: RAIZ }, clients: { claim: async () => {} }, skipWaiting: async () => {}, addEventListener: (t: string, f: never) => (ouvintes[t] = f) };
    const codigo = fonte("scripts/sw.js").replace("__VERSAO__", "v1").replace("__NUCLEO__", "[]");
    new Function("self", "caches", "fetch", codigo)(self, caches, (r: unknown) => rede(url(r)));
    const pedir = async (u: string, mode = "cors", extra = {}) => {
      let resposta: Promise<Response> | null = null;
      const tarefas: Promise<unknown>[] = [];
      ouvintes.fetch({
        request: { url: u, mode, method: "GET", cache: "default", headers: new Headers(), ...extra },
        respondWith: (r: Promise<Response>) => (resposta = r),
        waitUntil: (p: Promise<unknown>) => tarefas.push(p),
      });
      const r = await (resposta as Promise<Response> | null);
      await Promise.all(tarefas);
      return r && r.type !== "error" ? r.text() : null;
    };
    const ativar = async () => { const t: Promise<unknown>[] = []; ouvintes.activate({ waitUntil: (p: Promise<unknown>) => t.push(p) }); await Promise.all(t); };
    return { pedir, ativar, caches, caixas };
  }
  const basica = (t: string) => Object.defineProperty(new Response(t), "type", { value: "basic" });

  it("traz a página sempre da rede e usa a cópia só sem conexão", async () => {
    let versao = "oferta 1";
    let ligada = true;
    const sw = montar(async () => { if (!ligada) throw new Error("sem rede"); return basica(versao); });
    expect(await sw.pedir(RAIZ, "navigate")).toBe("oferta 1");
    versao = "oferta 2";
    expect(await sw.pedir(`${RAIZ}?ir=grade`, "navigate")).toBe("oferta 2");
    ligada = false;
    expect(await sw.pedir(RAIZ, "navigate")).toBe("oferta 2");
  });

  it("não baixa de novo o arquivo com hash", async () => {
    let vezes = 0;
    const sw = montar(async () => basica(String(++vezes)));
    await sw.pedir(`${RAIZ}assets/a-1.js`);
    expect(await sw.pedir(`${RAIZ}assets/a-1.js`)).toBe("1");
  });

  it("busca na rede as turmas arquivadas, que não têm hash no nome", async () => {
    let vezes = 0;
    const sw = montar(async () => basica(String(++vezes)));
    await sw.pedir(`${RAIZ}turmas-arquivadas/x.json`);
    expect(await sw.pedir(`${RAIZ}turmas-arquivadas/x.json`)).toBe("2");
  });

  it("não toca em outros sites nem na conferência de versão", async () => {
    const sw = montar(async () => basica("x"));
    expect(await sw.pedir("https://script.google.com/a")).toBeNull();
    expect(await sw.pedir(RAIZ, "cors", { cache: "no-store" })).toBeNull();
  });

  it("guarda a versão anterior e apaga as mais velhas, sem mexer em caixa alheia", async () => {
    const sw = montar(async () => basica("x"));
    for (const n of ["de-outro-site", `oasis-app:${RAIZ}:velha`, `oasis-app:${RAIZ}:anterior`, `oasis-app:${RAIZ}:v1`]) await sw.caches.open(n);
    await sw.ativar();
    expect([...sw.caixas.keys()]).toEqual(["de-outro-site", `oasis-app:${RAIZ}:anterior`, `oasis-app:${RAIZ}:v1`]);
  });

  it("procura o que guardou sem olhar o cabeçalho Vary, que escondia o script sem internet", () => {
    const buscas = fonte("scripts/sw.js").match(/\.match\([^)]*\)/g)!;
    expect(buscas.length).toBeGreaterThan(4);
    for (const b of buscas) expect(b).toContain("SEM_VARY");
  });

  it("só é ligado com o aplicativo instalado", () => {
    expect(fonte("src/ui/app/servico.ts")).toMatch(/if \(appInstalado\(\)\) void registrar\(\);\s*else window\.addEventListener\("appinstalled"/);
  });
});
