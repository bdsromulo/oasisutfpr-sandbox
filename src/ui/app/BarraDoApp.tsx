import type { ReactNode } from "react";
import { IconBell, IconMenu, IconSearch, IconWarning } from "../icons";
import { Chevron } from "../componentes";
import { useSemInternet } from "./modoApp";

export const BOTAO_DA_BARRA =
  "relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-700 transition-colors active:bg-zinc-200 dark:text-zinc-200 dark:active:bg-zinc-800";

/** Barra de título do aplicativo (TASK-122). Fica no lugar do cabeçalho do site. */
export function BarraDoApp(props: {
  titulo: string;
  subtitulo?: string;
  /** Presente nas telas internas. */
  onVoltar?: () => void;
  onBuscar: () => void;
  /** Envelope do reporte, à vista em todas as telas. Vem pronto porque guarda o próprio formulário. */
  reporte: ReactNode;
  /** Só aparece com novidade por ler. Depois ela fica na tela Mais. */
  onNovidades?: () => void;
  /** Só na página inicial, que ainda não tem as abas. */
  onMais?: () => void;
  /** Marca o ambiente de testes, porque a faixa grande do site não cabe aqui. Some nas telas internas, que têm título longo. */
  teste: boolean;
}) {
  const semInternet = useSemInternet();
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-4 border-b border-zinc-200 bg-zinc-50 pt-[env(safe-area-inset-top)] dark:border-zinc-800 dark:bg-zinc-950">
      <div className={`flex h-14 items-center gap-1 pr-2 ${props.onVoltar ? "pl-1" : "pl-4"}`}>
        {props.onVoltar && (
          <button type="button" onClick={props.onVoltar} aria-label="Voltar" className={BOTAO_DA_BARRA}>
            <Chevron aberto={false} classe="!h-5 !w-5 rotate-90" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate !whitespace-nowrap font-display text-lg font-semibold leading-tight text-zinc-950 dark:text-white">
            {props.titulo}
          </h1>
          {props.subtitulo && (
            <p className="truncate !whitespace-nowrap text-xs text-zinc-500 dark:text-zinc-400">{props.subtitulo}</p>
          )}
        </div>
        {props.teste && !props.onVoltar && (
          <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Teste
          </span>
        )}
        {props.onNovidades && (
          <button type="button" onClick={props.onNovidades} aria-label="Novidades (há algo novo)" className={BOTAO_DA_BARRA}>
            <IconBell className="h-5 w-5" />
            <span aria-hidden="true" className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-utfpr-500 ring-2 ring-zinc-50 dark:ring-zinc-950" />
          </button>
        )}
        {props.reporte}
        <button type="button" onClick={props.onBuscar} aria-label="Buscar tela ou disciplina" className={BOTAO_DA_BARRA}>
          <IconSearch className="h-5 w-5" />
        </button>
        {props.onMais && (
          <button type="button" onClick={props.onMais} aria-label="Mais opções" className={BOTAO_DA_BARRA}>
            <IconMenu className="h-5 w-5" />
          </button>
        )}
      </div>
      {semInternet && (
        <p role="status" className="flex items-center gap-2 border-t border-zinc-200 bg-zinc-100 px-4 py-1.5 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <IconWarning className="h-3.5 w-3.5 shrink-0" />
          Sem internet. Você vê o que está guardado neste aparelho.
        </p>
      )}
    </header>
  );
}
