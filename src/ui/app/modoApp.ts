// Modo aplicativo (TASK-122): o Oásis aberto pelo ícone instalado, em tela de celular ou tablet em pé.
// A classe `modo-app` no <html> liga o variante `app:` do Tailwind (index.css). O index.html aplica a
// mesma regra antes do primeiro quadro.
import { useSyncExternalStore } from "react";

const INSTALADO = "(display-mode: standalone)";
/** Abaixo do `lg` do Tailwind, onde o site também troca a barra lateral pelas abas. */
const TELA_DE_APP = "(max-width: 1023.98px)";

export function appInstalado(): boolean {
  if (typeof window === "undefined") return false;
  // O iPhone antigo só conhece `navigator.standalone`.
  return (
    !!window.matchMedia?.(INSTALADO).matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function emModoApp(): boolean {
  return appInstalado() && window.matchMedia(TELA_DE_APP).matches;
}

/** Mantém a classe em dia quando o tablet gira ou a janela muda de tamanho. */
export function acompanharModoApp(): void {
  const aplicar = () => document.documentElement.classList.toggle("modo-app", emModoApp());
  aplicar();
  window.matchMedia(TELA_DE_APP).addEventListener("change", aplicar);
  window.matchMedia(INSTALADO).addEventListener("change", aplicar);
}

function assinar(avisar: () => void): () => void {
  const consultas = [window.matchMedia(TELA_DE_APP), window.matchMedia(INSTALADO)];
  consultas.forEach((c) => c.addEventListener("change", avisar));
  return () => consultas.forEach((c) => c.removeEventListener("change", avisar));
}

export function useModoApp(): boolean {
  return useSyncExternalStore(assinar, emModoApp, () => false);
}

function assinarRede(avisar: () => void): () => void {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

export function useSemInternet(): boolean {
  return useSyncExternalStore(assinarRede, () => !navigator.onLine, () => false);
}
