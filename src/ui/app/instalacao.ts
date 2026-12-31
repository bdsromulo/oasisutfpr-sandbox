// Convite para instalar o Oásis (TASK-122). Descobre o aparelho e guarda o pedido de instalação do
// navegador, que o Android entrega uma vez e só aceita usar depois de um toque.
import { useSyncExternalStore } from "react";
import { appInstalado } from "./modoApp";

export type Aparelho = {
  sistema: "ios" | "android";
  /** "embutido" é o navegador de dentro do Instagram e parecidos, que não instala. */
  navegador: "safari" | "chrome" | "outro" | "embutido";
};

/** Nulo no computador, que não recebe o convite. */
export function aparelho(ua: string, toques: number): Aparelho | null {
  const embutido = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|LinkedInApp|Twitter|Line\/|; wv\)/i.test(ua);
  // O iPad se apresenta como Mac, e só o toque separa os dois.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1)) {
    if (embutido || !/Safari\//.test(ua)) return { sistema: "ios", navegador: "embutido" };
    if (/CriOS/.test(ua)) return { sistema: "ios", navegador: "chrome" };
    return { sistema: "ios", navegador: /FxiOS|EdgiOS|OPiOS|OPT\//.test(ua) ? "outro" : "safari" };
  }
  if (/Android/.test(ua)) {
    if (embutido) return { sistema: "android", navegador: "embutido" };
    return { sistema: "android", navegador: /Chrome\//.test(ua) ? "chrome" : "outro" };
  }
  return null;
}

const CHAVE_DISPENSADO = "oasis.convite_app_dispensado.v1";
const CHAVE_INSTALADO = "oasis.app_instalado.v1";
const DIAS_DISPENSADO = 30;

export function dispensadoAinda(guardado: string | null, agora: number): boolean {
  const quando = Number(guardado);
  return quando > 0 && agora - quando < DIAS_DISPENSADO * 24 * 60 * 60 * 1000;
}

interface PedidoDeInstalacao extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface EstadoInstalacao {
  /** Nulo no computador e dentro do próprio aplicativo. */
  aparelho: Aparelho | null;
  /** O navegador entregou o pedido, e um toque instala. */
  direta: boolean;
  /** Mostra o cartão na página. O menu oferece a instalação mesmo sem ele. */
  convidar: boolean;
}

let pedido: PedidoDeInstalacao | null = null;
let estado: EstadoInstalacao = { aparelho: null, direta: false, convidar: false };
const ouvintes = new Set<() => void>();

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}
function gravar(chave: string, valor: string | null): void {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, valor);
  } catch {
    // Armazenamento bloqueado. O convite volta na próxima visita.
  }
}

function recalcular(): void {
  const alvo = appInstalado() ? null : aparelho(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  const jaInstalou = ler(CHAVE_INSTALADO) === "true" && !pedido;
  estado = {
    aparelho: alvo,
    direta: pedido !== null,
    convidar: alvo !== null && !jaInstalou && !dispensadoAinda(ler(CHAVE_DISPENSADO), Date.now()),
  };
  ouvintes.forEach((avisar) => avisar());
}

/** Roda antes do React, porque o navegador pode entregar o pedido cedo. */
export function acompanharInstalacao(): void {
  if (appInstalado()) gravar(CHAVE_INSTALADO, "true");
  window.addEventListener("beforeinstallprompt", (e) => {
    // No computador o navegador segue com o aviso dele.
    if (!aparelho(navigator.userAgent, navigator.maxTouchPoints ?? 0)) return;
    e.preventDefault();
    pedido = e as PedidoDeInstalacao;
    // Se o navegador oferece, o aplicativo não está mais instalado.
    gravar(CHAVE_INSTALADO, null);
    recalcular();
  });
  window.addEventListener("appinstalled", () => {
    pedido = null;
    gravar(CHAVE_INSTALADO, "true");
    recalcular();
  });
  recalcular();
}

/** Abre a instalação do sistema. Falso quando não há pedido e é preciso mostrar o passo a passo. */
export async function instalarDireto(): Promise<boolean> {
  if (!pedido) return false;
  const atual = pedido;
  // O pedido vale uma vez. O navegador manda outro se a pessoa recusar.
  pedido = null;
  try {
    await atual.prompt();
    await atual.userChoice;
    return true;
  } catch {
    return false;
  } finally {
    recalcular();
  }
}

export function dispensarConvite(): void {
  gravar(CHAVE_DISPENSADO, String(Date.now()));
  recalcular();
}

export function useInstalacao(): EstadoInstalacao {
  return useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar);
      return () => ouvintes.delete(avisar);
    },
    () => estado,
    () => estado,
  );
}
