// Matérias abertas da Tier 3 (TASK-96), o modo Grade na Hora dentro do Oásis.
//
// Só o que a oferta de turmas responde. Categoria, pré-requisito, matéria já cursada e
// Sugestão de Grade dependem de matriz ou de histórico e ficam de fora, sem aviso de
// bloqueio. Num semestre projetado cada matéria diz quanto dá para confiar nela.
import { useMemo, useState } from "react";
import { cargaPelasAulas } from "../../domain/motor/aulasOferta";
import { haveriaConflito, verificarChoqueAoAdicionar } from "../../domain/motor/grade";
import {
  ehExtra,
  explicarPrevisao,
  ROTULO_DA_PREVISAO,
  semestresComMesmoHorario,
  type NivelPrevisao,
  type PrevisaoMateria,
} from "../../domain/motor/previsaoOferta";
import { formatarSemestre } from "../../domain/semestres";
import type { DisciplinaOfertada, OfertaSemestre, Turma } from "../../domain/tipos";
import type { SelecaoTurma } from "../App";
import { normalizarBusca } from "../comandos";
import {
  Badge,
  Botao,
  Card,
  Chevron,
  EtiquetaComOrigem,
  ROTULO_COM_DICA,
} from "../componentes";
import { useAbrirFicha } from "../feedback/abrirFicha";
import { itensDaSelecao, type PreviewTurma } from "../MiniGrade";
import { listarSemestres, nomeLegivel } from "../textos";
import { avisarChoque } from "../toasts/avisos";
import { useToasts } from "../toasts/contexto";
import { BarraDaLista, compararPorOrdem } from "./BarraDaLista";
import { FiltroHorario, useFiltroHorario } from "./FiltroHorario";
import { LinhaTurma } from "./LinhaTurma";

const TOM_DA_PREVISAO: Record<NivelPrevisao, "ok" | "neutro" | "aviso"> = {
  "muito-provavel": "ok",
  "so-na-paridade": "ok",
  incerta: "neutro",
  "pode-abrir": "neutro",
  "pouco-provavel": "aviso",
};

/** Busca por nome, código ou professor, sem acento e sem diferença de maiúscula. */
export function ofertaCorrespondeBusca(d: DisciplinaOfertada, busca: string): boolean {
  const termo = normalizarBusca(busca);
  return (
    !termo ||
    normalizarBusca(d.nome).includes(termo) ||
    normalizarBusca(d.codigo).includes(termo) ||
    d.turmas.some((t) => normalizarBusca(t.professores_raw || "").includes(termo))
  );
}

export function vagasDaTurma(t: Turma): string {
  const partes: string[] = [];
  if (t.vagas_total !== null) partes.push(`${t.vagas_total} ${t.vagas_total === 1 ? "vaga" : "vagas"}`);
  if (t.vagas_calouros) partes.push(`${t.vagas_calouros} para calouros`);
  if (t.reserva) partes.push(/^sem/i.test(t.reserva) ? "sem reserva" : `reserva ${t.reserva.toLowerCase()}`);
  return partes.join(", ");
}

function CartaoMateria(props: {
  disciplina: DisciplinaOfertada;
  turmas: Turma[];
  previsao: PrevisaoMateria | undefined;
  ofertas: Record<string, OfertaSemestre>;
  fonte: string;
  turmaMarcada: string | undefined;
  alternar: (codDisciplina: string, codTurma: string) => void;
  onPreview: (p: PreviewTurma | null) => void;
  onAbrirMobilePreview: (p: PreviewTurma) => void;
}) {
  const { disciplina: d, previsao } = props;
  const [aberta, setAberta] = useState(false);
  const abrirFicha = useAbrirFicha();
  const carga = cargaPelasAulas(d);

  return (
    <Card classe="item-lista-longa overflow-hidden !p-0">
      {/* O botão cobre o cabeçalho inteiro pelo `after`. A etiqueta fica por cima e fora dele,
          porque também é um botão, com a explicação da previsão. */}
      <div className="relative flex min-h-11 items-start gap-3 p-4 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={aberta}
            onClick={() => setAberta(!aberta)}
            className="block w-full cursor-pointer text-left font-display text-base font-semibold text-zinc-900 after:absolute after:inset-0 after:content-[''] dark:text-zinc-100"
          >
            <span className="mr-1.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">{d.codigo}</span>
            {nomeLegivel(d.nome)}
          </button>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {previsao && (
              <EtiquetaComOrigem dica={explicarPrevisao(previsao)} classe="z-10 inline-flex font-sans">
                <Badge tom={TOM_DA_PREVISAO[previsao.nivel]}>
                  <span className={ROTULO_COM_DICA}>{ROTULO_DA_PREVISAO[previsao.nivel]}</span>
                </Badge>
              </EtiquetaComOrigem>
            )}
            <Badge>{d.turmas.length} {d.turmas.length === 1 ? "turma" : "turmas"}</Badge>
            {carga !== null && <Badge>{carga.toLocaleString("pt-BR")}h</Badge>}
            {!!d.horas_semestrais_extensionistas && <Badge>extensionista</Badge>}
            {props.turmaMarcada && <Badge tom="acento">na grade, turma {props.turmaMarcada}</Badge>}
          </div>
        </div>
        <Chevron aberto={aberta} classe="mt-1 text-zinc-500 dark:text-zinc-400" />
      </div>

      {aberta && (
        <div className="space-y-2 border-t border-zinc-100 p-4 pt-3 dark:border-zinc-800">
          {previsao && (
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Abriu em {listarSemestres(previsao.abriuEm)}.
              {ehExtra(previsao) && ` As turmas abaixo são as de ${formatarSemestre(previsao.origem)}.`}
            </p>
          )}
          <ul className="space-y-2">
            {props.turmas.map((t) => {
              const repetido = previsao
                ? semestresComMesmoHorario(props.ofertas, d.codigo, t, previsao.origem)
                : [];
              return (
                <LinhaTurma
                  key={t.codigo}
                  disciplina={d}
                  turma={t}
                  marcada={props.turmaMarcada === t.codigo}
                  fonte={props.fonte}
                  onAlternar={() => props.alternar(d.codigo, t.codigo)}
                  onPreview={props.onPreview}
                  onAbrirMobilePreview={props.onAbrirMobilePreview}
                  detalhe={
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {vagasDaTurma(t)}
                      {repetido.length > 0 && `. Mesmo horário em ${listarSemestres(repetido)}`}
                    </p>
                  }
                />
              );
            })}
          </ul>
          <div className="flex justify-end pt-1">
            <Botao variante="sutil" onClick={() => abrirFicha(d.codigo, "materias-abertas")} classe="min-h-11 text-xs">
              Ver ficha
            </Botao>
          </div>
        </div>
      )}
    </Card>
  );
}

export function TelaTurmasDoCurso(props: {
  /** nos semestres projetados já traz as matérias que só abriram em outros */
  oferta: OfertaSemestre;
  previsoes: ReadonlyMap<string, PrevisaoMateria>;
  /** ofertas reais do curso, por semestre */
  ofertas: Record<string, OfertaSemestre>;
  selecao: SelecaoTurma[];
  setSelecao: (s: SelecaoTurma[]) => void;
  onPreview: (p: PreviewTurma | null) => void;
  onAbrirMobilePreview: (p: PreviewTurma) => void;
  filtrarConflitos: boolean;
  onMudarFiltrarConflitos: (v: boolean) => void;
}) {
  const { oferta, previsoes, selecao, setSelecao, filtrarConflitos } = props;
  const [busca, setBusca] = useState("");
  const [ordenacao, setOrdenacao] = useState("az");
  const [mostrarExtras, setMostrarExtras] = useState(false);
  const filtroHorario = useFiltroHorario();
  const { ativo: horarioFiltrado, turmaNoHorario } = filtroHorario;
  const toasts = useToasts();

  const marcadas = useMemo(() => new Map(selecao.map((s) => [s.codDisciplina, s.codTurma])), [selecao]);
  const qtdExtras = useMemo(() => [...previsoes.values()].filter(ehExtra).length, [previsoes]);
  const semestreEspelho = formatarSemestre(oferta.semestre);

  const lista = useMemo(() => {
    const itens = itensDaSelecao(oferta, selecao);
    const visiveis = oferta.disciplinas.flatMap((d) => {
      const marcada = marcadas.get(d.codigo);
      // O que está na grade nunca some da lista. Sem isso o aluno não teria como desmarcar.
      if (!marcada) {
        if (d.turmas.length === 0) return [];
        if (!mostrarExtras && ehExtra(previsoes.get(d.codigo))) return [];
      }
      if (!ofertaCorrespondeBusca(d, busca)) return [];
      const turmas = d.turmas.filter(
        (t) =>
          t.codigo === marcada ||
          (turmaNoHorario(t) && (!filtrarConflitos || !haveriaConflito(itens, d, t))),
      );
      return turmas.length > 0 ? [{ disciplina: d, turmas, carga: cargaPelasAulas(d) ?? 0 }] : [];
    });
    return visiveis.sort((a, b) =>
      compararPorOrdem(ordenacao, { nome: a.disciplina.nome, carga: a.carga }, { nome: b.disciplina.nome, carga: b.carga }),
    );
  }, [oferta, previsoes, selecao, marcadas, mostrarExtras, busca, turmaNoHorario, filtrarConflitos, ordenacao]);

  function alternar(codDisciplina: string, codTurma: string) {
    const semEssa = selecao.filter((s) => s.codDisciplina !== codDisciplina);
    if (marcadas.get(codDisciplina) === codTurma) {
      setSelecao(semEssa);
      return;
    }
    // A turma anterior da mesma matéria sai da conta antes de checar o choque.
    const bloqueio = verificarChoqueAoAdicionar(oferta, semEssa, codDisciplina, codTurma);
    if (bloqueio) {
      avisarChoque(toasts, bloqueio);
      return;
    }
    setSelecao([...semEssa, { codDisciplina, codTurma }]);
  }

  const filtrando = horarioFiltrado || filtrarConflitos || mostrarExtras;

  return (
    <div className="space-y-4">
      <BarraDaLista
        busca={busca}
        onBuscar={setBusca}
        ordenacao={ordenacao}
        onOrdenar={setOrdenacao}
        filtrando={filtrando}
        total={lista.length}
      >
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-zinc-700 sm:min-h-0 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={filtrarConflitos}
            onChange={(e) => props.onMudarFiltrarConflitos(e.target.checked)}
            className="h-4 w-4 shrink-0 accent-utfpr-500"
          />
          <span>Esconder turmas que batem com a minha grade</span>
        </label>
        {qtdExtras > 0 && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-zinc-700 sm:min-h-0 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={mostrarExtras}
              onChange={(e) => setMostrarExtras(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-utfpr-500"
            />
            <span>
              Incluir {qtdExtras} {qtdExtras === 1 ? "matéria que não abriu" : "matérias que não abriram"} em{" "}
              {semestreEspelho}, mas {qtdExtras === 1 ? "abriu" : "abriram"} em outro semestre
            </span>
          </label>
        )}
        <FiltroHorario filtro={filtroHorario} />
      </BarraDaLista>

      {lista.length === 0 && (
        <Card classe="space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
          {busca || horarioFiltrado || filtrarConflitos ? (
            <p>Nenhuma matéria com esta busca e estes filtros.</p>
          ) : (
            <>
              <p>Este curso não abriu turma em {semestreEspelho}.</p>
              {qtdExtras > 0 && (
                <Botao variante="neutro" onClick={() => setMostrarExtras(true)}>
                  Ver matérias de outros semestres
                </Botao>
              )}
            </>
          )}
        </Card>
      )}

      <div className="space-y-3">
        {lista.map(({ disciplina, turmas }) => (
          <CartaoMateria
            key={disciplina.codigo}
            disciplina={disciplina}
            turmas={turmas}
            previsao={previsoes.get(disciplina.codigo)}
            ofertas={props.ofertas}
            fonte={oferta.fonte}
            turmaMarcada={marcadas.get(disciplina.codigo)}
            alternar={alternar}
            onPreview={props.onPreview}
            onAbrirMobilePreview={props.onAbrirMobilePreview}
          />
        ))}
      </div>
    </div>
  );
}
