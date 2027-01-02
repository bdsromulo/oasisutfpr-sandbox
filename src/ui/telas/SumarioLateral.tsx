import { useEffect, useRef, useState, type ReactNode } from "react";
import { irParaSecao } from "./NavegacaoSecoes";

/**
 * Sumário fixo ao lado de uma página longa, para tela larga. Marca o assunto em
 * leitura e lista as partes dos assuntos grandes. Em tela estreita fica o menu
 * do topo (`MenuSecoes`).
 */

export interface ItemDoSumario {
  id: string;
  numero: string;
  titulo: string;
  partes?: { id: string; titulo: string }[];
}

/** A seção vira a atual quando o título chega a esta distância do topo da janela. */
const LIMITE = 120;

/**
 * Qual parte está sendo lida, dadas as posições em relação ao topo da janela, na
 * ordem da página. No fim da página as últimas não alcançam o topo, então vale a
 * escolhida no sumário, se ainda estiver à vista, ou a última.
 */
export function secaoNoTopo(
  posicoes: { id: string; topo: number }[],
  limite: number,
  noFim: boolean,
  escolhida?: string,
): string | undefined {
  if (noFim) {
    const aVista = posicoes.some((p) => p.id === escolhida && p.topo >= 0);
    return aVista ? escolhida : posicoes.at(-1)?.id;
  }
  return (posicoes.filter((p) => p.topo <= limite).at(-1) ?? posicoes[0])?.id;
}

export function SumarioLateral(props: { itens: ItemDoSumario[]; acao?: ReactNode }) {
  const { itens } = props;
  const [ativa, setAtiva] = useState<string | undefined>(itens[0]?.id);
  const escolhida = useRef<string | undefined>(undefined);
  const medir = useRef(() => {});

  useEffect(() => {
    const ids = itens.flatMap((i) => [i.id, ...(i.partes ?? []).map((p) => p.id)]);
    medir.current = () => {
      const posicoes = ids.flatMap((id) => {
        const el = document.getElementById(id);
        return el ? [{ id, topo: el.getBoundingClientRect().top }] : [];
      });
      const noFim = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setAtiva(secaoNoTopo(posicoes, LIMITE, noFim, escolhida.current));
    };
    const ouvir = () => medir.current();
    ouvir();
    window.addEventListener("scroll", ouvir, { passive: true });
    window.addEventListener("resize", ouvir);
    return () => {
      window.removeEventListener("scroll", ouvir);
      window.removeEventListener("resize", ouvir);
    };
  }, [itens]);

  const ir = (id: string) => {
    escolhida.current = id;
    irParaSecao(id, 16);
    // sem rolagem possível não há evento, e a marca precisa mudar mesmo assim
    medir.current();
  };

  return (
    <nav
      aria-label="Sumário do Sobre"
      className="sticky top-4 hidden max-h-[calc(100vh-2rem)] self-start overflow-y-auto lg:block"
    >
      <p className="px-2.5 pb-2 font-display text-xs font-medium text-zinc-500 dark:text-zinc-400">Nesta página</p>
      <ul className="space-y-0.5">
        {itens.map((item) => {
          const atual = ativa === item.id || (item.partes?.some((p) => p.id === ativa) ?? false);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => ir(item.id)}
                aria-current={atual ? "true" : undefined}
                className={`flex w-full cursor-pointer items-baseline gap-2 rounded-xl px-2.5 py-2 text-left font-display text-[13px] font-bold transition-colors ${
                  atual
                    ? "bg-zinc-900 text-utfpr-400 dark:bg-zinc-800"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/70"
                }`}
              >
                <span className={`font-mono text-xs ${atual ? "text-utfpr-400" : "text-zinc-500"}`}>{item.numero}</span>
                <span>{item.titulo}</span>
              </button>
              {item.partes && (
                <ul>
                  {item.partes.map((parte) => (
                    <li key={parte.id}>
                      <button
                        type="button"
                        onClick={() => ir(parte.id)}
                        aria-current={ativa === parte.id ? "location" : undefined}
                        className={`w-full cursor-pointer rounded-lg py-1 pl-9 pr-2 text-left text-xs transition-colors hover:text-zinc-950 dark:hover:text-white ${
                          ativa === parte.id
                            ? "font-bold text-zinc-900 dark:text-white"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {parte.titulo}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {props.acao && <div className="mt-3 border-t border-zinc-200 px-1 pt-3 dark:border-zinc-800">{props.acao}</div>}
    </nav>
  );
}
