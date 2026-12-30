// Busca, filtros recolhidos, ordenação e contagem das listas de turmas. Vale para as matérias
// abertas da Tier 3 (TurmasDoCurso) e para os semestres arquivados.
import { useState, type ReactNode } from "react";
import { MenuOrdenacao, type OpcaoOrdenacao } from "../componentes";
import { IconFilter } from "../icons";

export const ORDENACOES_DA_OFERTA: OpcaoOrdenacao[] = [
  { id: "az", rotulo: "Ordem alfabética (A a Z)" },
  { id: "za", rotulo: "Ordem alfabética (Z a A)" },
  { id: "ch_desc", rotulo: "Mais horas" },
  { id: "ch_asc", rotulo: "Menos horas" },
];

/** Compara pelo id de `ORDENACOES_DA_OFERTA`. O nome desempata. */
export function compararPorOrdem(
  ordenacao: string,
  a: { nome: string; carga: number },
  b: { nome: string; carga: number },
): number {
  const nome = a.nome.localeCompare(b.nome, "pt-BR");
  if (ordenacao === "za") return -nome;
  if (ordenacao === "ch_desc") return b.carga - a.carga || nome;
  if (ordenacao === "ch_asc") return a.carga - b.carga || nome;
  return nome;
}

export function BarraDaLista(props: {
  busca: string;
  onBuscar: (v: string) => void;
  ordenacao: string;
  onOrdenar: (v: string) => void;
  /** há filtro ligado, mesmo com o painel fechado */
  filtrando: boolean;
  total: number;
  /** conteúdo do painel de filtros */
  children: ReactNode;
}) {
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  return (
    <div className="rounded-xl border border-zinc-200 bg-white text-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center gap-2 p-3">
        <input
          type="search"
          value={props.busca}
          onChange={(e) => props.onBuscar(e.target.value)}
          placeholder="Buscar matéria, código ou professor"
          aria-label="Buscar matéria, código ou professor"
          className="min-h-11 min-w-0 flex-1 basis-60 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
        />
        <button
          type="button"
          onClick={() => setFiltrosAbertos(!filtrosAbertos)}
          aria-expanded={filtrosAbertos}
          className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors ${
            filtrosAbertos || props.filtrando
              ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
              : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          }`}
        >
          <IconFilter className="h-4 w-4" />
          <span>Filtros</span>
        </button>
        <MenuOrdenacao valor={props.ordenacao} onMudar={props.onOrdenar} opcoes={ORDENACOES_DA_OFERTA} />
        <div className="ml-auto whitespace-nowrap px-1 text-xs text-zinc-500 dark:text-zinc-400" aria-live="polite">
          {props.total} {props.total === 1 ? "matéria" : "matérias"}
        </div>
      </div>
      {filtrosAbertos && (
        <div className="space-y-3 border-t border-zinc-200 p-4 dark:border-zinc-800">{props.children}</div>
      )}
    </div>
  );
}
