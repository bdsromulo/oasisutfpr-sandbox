import { useEffect, useRef, useState } from "react";

/**
 * Menu de navegação entre as seções de uma página longa (Como Usar, Sobre).
 *
 * Fica fixo no topo enquanto a pessoa rola e marca em qual seção ela está, para
 * o menu servir de mapa e não só de atalho. A âncora é rolada com um respiro no
 * topo, senão o título encosta na barra e some atrás dela.
 */

export interface ItemSecao {
  id: string;
  numero: string;
  titulo: string;
}

/**
 * Quanto deixar acima do título para a barra fixa não cobri-lo. Em tela estreita
 * ela quebra em várias linhas, então a altura é medida na hora.
 */
export function respiroDoMenu(topoFixo: number, altura: number): number {
  return Math.max(88, topoFixo + altura + 12);
}

/**
 * A seção marcada é a primeira da página entre as que estão à vista. O observador
 * só avisa o que mudou, então `aVista` guarda as demais de um aviso para o outro.
 */
export function secaoAVista(
  ids: string[],
  aVista: Set<string>,
  mudancas: { target: { id: string }; isIntersecting: boolean }[],
): string | undefined {
  for (const m of mudancas) {
    if (m.isIntersecting) aVista.add(m.target.id);
    else aVista.delete(m.target.id);
  }
  return ids.find((id) => aVista.has(id));
}

/** O respiro pedido pela barra como ela está agora. */
function respiroDaBarra(barra: HTMLElement): number {
  return respiroDoMenu(parseFloat(getComputedStyle(barra).top) || 0, barra.offsetHeight);
}

/** `respiro` é o espaço deixado acima do título, para não sumir atrás da barra. */
export function irParaSecao(id: string, respiro = 88) {
  const alvo = document.getElementById(id);
  if (!alvo) return;
  const y = alvo.getBoundingClientRect().top + window.scrollY - respiro;
  // quem pediu menos animação no sistema recebe o salto direto
  const menosMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: y, behavior: menosMovimento ? "auto" : "smooth" });
}

export function MenuSecoes(props: {
  secoes: ItemSecao[];
  rotulo?: string;
  /** ação fixa à direita da barra (contato, por exemplo) */
  acao?: React.ReactNode;
  /** classes extras na barra, como esconder em tela larga */
  classe?: string;
}) {
  const { secoes } = props;
  const [ativa, setAtiva] = useState<string | null>(secoes[0]?.id ?? null);
  const barra = useRef<HTMLElement>(null);

  useEffect(() => {
    const alvos = secoes
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (alvos.length === 0) return;

    let observador: IntersectionObserver | undefined;
    const observar = () => {
      observador?.disconnect();
      const aVista = new Set<string>();
      // a faixa começa abaixo da barra e termina no meio da tela: assim a seção
      // só vira "ativa" quando de fato ocupa a leitura
      const topo = Math.max(96, respiroDaBarra(barra.current!) - 8);
      observador = new IntersectionObserver(
        (entradas) => {
          const atual = secaoAVista(secoes.map((s) => s.id), aVista, entradas);
          if (atual) setAtiva(atual);
        },
        { rootMargin: `-${topo}px 0px -55% 0px`, threshold: 0 },
      );
      alvos.forEach((el) => observador!.observe(el));
    };
    observar();
    // a barra muda de altura quando a janela muda de largura
    window.addEventListener("resize", observar);
    return () => {
      window.removeEventListener("resize", observar);
      observador?.disconnect();
    };
  }, [secoes]);

  return (
    <nav
      ref={barra}
      aria-label={props.rotulo ?? "Seções desta página"}
      className={`sticky top-2 app:top-[calc(4rem+env(safe-area-inset-top))] z-20 rounded-2xl border border-zinc-200/90 bg-white/85 p-2 shadow-xs dark:border-zinc-800/90 dark:bg-zinc-900/85 ${props.classe ?? ""}`}
    >
      <ul className="flex flex-wrap items-center gap-1.5">
        <li className="hidden px-2 font-display text-xs font-medium text-zinc-400 sm:block">
          Ir para
        </li>
        {props.acao && <li className="order-last ml-auto">{props.acao}</li>}
        {secoes.map((s) => {
          const atual = ativa === s.id;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => irParaSecao(s.id, respiroDaBarra(barra.current!))}
                aria-current={atual ? "true" : undefined}
                className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-display text-xs font-bold transition-colors ${
                  atual
                    ? "bg-zinc-900 text-utfpr-400 dark:bg-zinc-800"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/70"
                }`}
              >
                <span className={`font-mono ${atual ? "text-utfpr-400" : "text-zinc-400"}`}>
                  {s.numero}
                </span>
                <span>{s.titulo}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
