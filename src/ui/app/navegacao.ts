// Títulos, atalhos e rolagem do aplicativo (TASK-122).
import { useEffect, useLayoutEffect, useRef } from "react";
import type { AbaPrincipal } from "../SidebarNavegacao";

export const TITULO_DA_ABA: Record<AbaPrincipal, string> = {
  situacao: "Minha situação",
  planejamento: "Planejamento",
  simulador: "Formatura",
  match: "Match",
  arquivados: "Semestres arquivados",
  completar: "Oásis mais completo",
};

export type Atalho = { aba: AbaPrincipal; planejamento?: "cursar" | "grade" };

/** Atalho do ícone instalado (`?ir=` no manifesto). Nulo quando não há ou não existe. */
export function lerAtalho(busca: string): Atalho | null {
  switch (new URLSearchParams(busca).get("ir")) {
    case "grade":
      return { aba: "planejamento", planejamento: "grade" };
    case "turmas":
      return { aba: "planejamento", planejamento: "cursar" };
    case "situacao":
      return { aba: "situacao" };
    default:
      return null;
  }
}

/**
 * Cada tela guarda a própria rolagem, como em aplicativo. `tela` identifica o que está visível, e
 * `lembrar` separa as abas das telas internas, que abrem sempre do topo.
 */
export function useRolagemPorTela(ativo: boolean, tela: string, lembrar: (tela: string) => boolean): void {
  const posicoes = useRef(new Map<string, number>());
  const atual = useRef(tela);

  useEffect(() => {
    if (!ativo) return;
    // Com "auto" o navegador mexe na rolagem a cada volta do histórico.
    const antes = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const anotar = () => posicoes.current.set(atual.current, window.scrollY);
    window.addEventListener("scroll", anotar, { passive: true });
    return () => {
      window.history.scrollRestoration = antes;
      window.removeEventListener("scroll", anotar);
    };
  }, [ativo]);

  useLayoutEffect(() => {
    if (!ativo || atual.current === tela) return;
    atual.current = tela;
    window.scrollTo({ top: lembrar(tela) ? (posicoes.current.get(tela) ?? 0) : 0, behavior: "instant" });
    // `lembrar` é função pura do chamador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativo, tela]);
}

export function rolarAoTopo(): void {
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduzir ? "instant" : "smooth" });
}
