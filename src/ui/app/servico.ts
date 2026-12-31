// Liga o service worker do aplicativo instalado e avisa quando há versão nova (TASK-122).
import { appInstalado } from "./modoApp";

const BASE = import.meta.env.BASE_URL;
const INTERVALO_MS = 10 * 60 * 1000;

function arquivosBaixados(): string[] {
  return performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.includes("/assets/"));
}

/**
 * Só com o Oásis instalado, ou logo depois de instalar. No navegador comum, inclusive nos
 * computadores do laboratório, nada muda.
 */
export function ligarServico(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const registrar = async () => {
    try {
      await navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE });
      const { active } = await navigator.serviceWorker.ready;
      const mandar = () => active?.postMessage({ tipo: "guardar", enderecos: arquivosBaixados() });
      mandar();
      // As turmas do curso chegam depois da primeira tela.
      setTimeout(mandar, 8000);
      // Pede ao navegador para não apagar histórico e grades quando faltar espaço.
      await navigator.storage?.persist?.();
    } catch {
      // Sem service worker o aplicativo funciona igual, só não abre sem internet.
    }
  };
  if (appInstalado()) void registrar();
  else window.addEventListener("appinstalled", () => void registrar(), { once: true });
}

/** Endereço do JavaScript de entrada num HTML do Oásis. Muda a cada publicação que mexe no código. */
export function entradaDoHtml(html: string): string | null {
  return html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/)?.[1] ?? null;
}

/**
 * Um aplicativo fica dias aberto em segundo plano. Quando a pessoa volta, confere se o site
 * publicado ainda é o que está na tela. Devolve a função que desliga.
 */
export function vigiarVersao(aoMudar: () => void): () => void {
  const atual = import.meta.env.PROD ? entradaDoHtml(document.documentElement.outerHTML) : null;
  if (!atual) return () => {};
  let ultima = Date.now();
  const conferir = async () => {
    if (document.visibilityState !== "visible" || !navigator.onLine || Date.now() - ultima < INTERVALO_MS) return;
    ultima = Date.now();
    try {
      const publicado = entradaDoHtml(await (await fetch(BASE, { cache: "no-store" })).text());
      if (publicado && publicado !== atual) aoMudar();
    } catch {
      // Rede instável. Confere de novo na próxima volta.
    }
  };
  document.addEventListener("visibilitychange", conferir);
  return () => document.removeEventListener("visibilitychange", conferir);
}
