import { IconX } from "../icons";

/**
 * Topo de janela que rola por inteiro: fica preso para o X não sumir com a rolagem.
 * Quem usa completa com a margem negativa que anula o respiro da janela.
 * O respiro também conta na posição presa, então o `top` leva o mesmo valor negativo. Sem isso o
 * texto aparece por cima do topo ao rolar.
 */
export const TOPO_FIXO = "sticky top-0 z-10 flex items-center justify-between gap-3 bg-white dark:bg-zinc-900";

export function BotaoFechar(props: { rotulo: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-label={props.rotulo}
      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-white"
    >
      <IconX className="h-5 w-5" />
    </button>
  );
}
