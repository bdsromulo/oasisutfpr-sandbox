import { useId, useState } from "react";
import { buscarCursos, CAMPI, CAMPUS_PADRAO, campusPorId, cursoDoCatalogo, CURSOS_MAPEADOS, idDoCurso } from "../../domain/catalogo";
import { chaveNoCatalogo, CURSOS_DOS_CAMPUS, type CursoDoCampus } from "../../domain/cursosDosCampus";
import { MATRIZES_ATENDIDAS } from "../../domain/matrizesAtendidas";
import type { SavefileOasis } from "../../domain/savefile";
import { Card, Botao, Badge, CarregadorPontos, Chevron, LinkBotao } from "../componentes";
import { useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { linkDeEnvio } from "../rotaDeEnvio";
import { ModalComoGerarHistorico } from "./ModalComoGerarHistorico";
import {
  IconFolders,
  IconSearch,
  IconShieldLock,
  IconUpload,
  IconWarning,
  LogoUTFPR,
} from "../icons";

export interface DadosCheckin {
  campus: string;
  curso: string;
  matriz: string;
}

export interface OpcaoMatriz {
  numero: string;
  rotulo: string;
  nota: string;
  disponivel: boolean;
}

/** Opções dos cursos do registro. Com duas matrizes no curso, a primeira é a vigente. */
function opcoesDoRegistro(): Record<string, OpcaoMatriz[]> {
  const horas = (n: number) => `${n.toLocaleString("pt-BR")}h`;
  const nota = ({ horas: [obrigatorias, optativas, extensao, eletivas] }: CursoDoCampus) => {
    const partes = [
      `${horas(obrigatorias)} obrigatórias`,
      `${horas(optativas)} de optativas`,
      ...(extensao ? [`${horas(extensao)} de extensão`] : []),
      ...(eletivas ? [`${horas(eletivas)} de eletivas`] : []),
    ];
    return `Implementada com ${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}.`;
  };
  const opcoes: Record<string, OpcaoMatriz[]> = {};
  for (const c of CURSOS_DOS_CAMPUS) {
    if (c.antiga) continue;
    const doCurso = (opcoes[chaveNoCatalogo(c)] ??= []);
    const situacao = doCurso.length === 0 ? "Vigente" : "Anterior";
    doCurso.push({ numero: String(c.matriz), rotulo: `${c.matriz} (${situacao})`, nota: nota(c), disponivel: true });
  }
  return opcoes;
}

/**
 * Matrizes conhecidas, inclusive as já anunciadas mas ainda não implementadas.
 *
 * A primeira opção disponível de cada curso é a que `escolherCurso` adota
 * como padrão, então a ordem aqui é significativa: matriz vigente primeiro.
 */
export const MATRIZES_DO_CURSO: Record<string, OpcaoMatriz[]> = {
  "bsi-981": [
    {
      numero: "981",
      rotulo: "981 (Nova)",
      nota: "Vigente para ingressantes a partir de 2023. Carga total de 3.240h com divisão por estratos.",
      disponivel: true,
    },
    {
      numero: "806",
      rotulo: "806 (Antiga)",
      nota: "Implementada: 2.095h obrigatórias, 765h de optativas e 180h de eletivas, sem extensão curricular. Lê a mesma oferta da 981 pela camada de equivalências.",
      disponivel: true,
    },
  ],
  "eng-comp": [
    {
      numero: "844",
      rotulo: "844 (Antiga)",
      nota: "Implementada: 270h optativas, com 2 trilhas completas, mais 90h de eletivas.",
      disponivel: true,
    },
    {
      numero: "962",
      rotulo: "962 (Nova)",
      nota: "Implementada: matriz vigente de Engenharia de Computação, com trilhas e optativas próprias.",
      disponivel: true,
    },
  ],
  "eng-eletronica-968": [
    {
      numero: "968",
      rotulo: "968 (Vigente)",
      nota: "Implementada: 1.710h de obrigatórias e 2.385h de optativas, distribuídas em 25 grupos de escolha, no Ciclo de Humanidades e nas Trilhas de Aprofundamento.",
      disponivel: true,
    },
  ],
  "eng-controle": [
    {
      numero: "978",
      rotulo: "978 (Vigente)",
      nota: "Implementada: 3.525h obrigatórias, 675h em cinco trilhas de formação, 420h de extensão e estágio curricular de 360h.",
      disponivel: true,
    },
  ],
  "eng-mecatronica": [
    {
      numero: "973",
      rotulo: "973 (Vigente)",
      nota: "Implementada: matriz nova com Ciclo de Humanidades, trilhas formativas de Eletrônica e Mecânica e ofertas próprias de 2025.2 a 2026.2.",
      disponivel: true,
    },
    {
      numero: "823",
      rotulo: "823 (Antiga)",
      nota: "Implementada: 4.066h obrigatórias, 90h em Ciências Humanas, 240h eletivas e estágio curricular de 400h.",
      disponivel: true,
    },
  ],
  "design-grafico": [
    {
      numero: "970",
      rotulo: "970 (Vigente)",
      nota: "Implementada com 1.995h obrigatórias, 45h de optativas, 230h de extensão em atividades e estágio curricular de 360h.",
      disponivel: true,
    },
  ],
  "eng-mecanica": [
    {
      numero: "985",
      rotulo: "985 (Vigente)",
      nota: "Implementada com 3.420h obrigatórias, 240h de Optativas Profissionalizantes, 120h de Humanidades e 420h de extensão. O estágio curricular de 360h está nas obrigatórias.",
      disponivel: true,
    },
  ],
  "campo-mourao-eng-quimica": [
    {
      numero: "89",
      rotulo: "89 (Vigente)",
      nota: "Implementada com 3.480h obrigatórias, 180h de optativas e 405h de extensão, sendo 120h em disciplinas obrigatórias. O estágio curricular tem 360h.",
      disponivel: true,
    },
  ],
  ...opcoesDoRegistro(),
  design: [
    {
      numero: "976",
      rotulo: "976 (Vigente)",
      nota: "Implementada com 2.160h obrigatórias, 120h de Optativas Gerais, 300h de Optativas de Projeto e 300h de extensão em atividades.",
      disponivel: true,
    },
  ],
};

/** O que o check-in guarda para entrar sem histórico num curso do catálogo. Nulo se ele não existe. */
export function dadosParaEntrar(cursoId: string): DadosCheckin | null {
  const achado = cursoDoCatalogo(cursoId);
  if (!achado) return null;
  const chave = CURSOS_MAPEADOS[cursoId];
  const matriz = MATRIZES_DO_CURSO[chave]?.find((opcao) => opcao.disponivel)?.numero ?? "";
  return { campus: achado.campus.id, curso: chave ?? cursoId, matriz };
}

/** Passos da entrada no aplicativo (TASK-122). No site a página mostra tudo de uma vez. */
export type EtapaEntrada = "inicio" | "curso" | "atendidos";

interface Props {
  /** Nulo no site. */
  etapa?: EtapaEntrada | null;
  onMudarEtapa?: (etapa: EtapaEntrada) => void;
  carregando: boolean;
  erro: string | null;
  onProcessarArquivo: (arquivo: File, dados?: DadosCheckin) => void;
  onAnalisarSavefile: (arquivo: File) => Promise<SavefileOasis>;
  onConfirmarSavefile: (savefile: SavefileOasis) => void;
  onContinuarSemRegistro: (dados: DadosCheckin) => void;
  onAbrirGestaoInformacao: () => void;
}

const CAMPO =
  "min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";
const ROTULO = "text-sm font-medium text-zinc-700 dark:text-zinc-300";

export function TelaCheckin(props: Props) {
  const [campusId, setCampusId] = useState(CAMPUS_PADRAO);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [matriz, setMatriz] = useState("");
  const [busca, setBusca] = useState("");
  const [comoGerarAberto, setComoGerarAberto] = useState(false);
  const [savefilePreview, setSavefilePreview] = useState<SavefileOasis | null>(null);
  const [erroSavefile, setErroSavefile] = useState<string | null>(null);
  const [processandoSavefile, setProcessandoSavefile] = useState(false);
  const idCampos = useId();
  useCamadaHistorico(comoGerarAberto, () => setComoGerarAberto(false), "comoGerarHistorico");

  const campus = campusPorId(campusId) ?? CAMPI[0];
  const coletado = campus.semestres.length > 0;
  const cursos = buscarCursos(campus, busca);
  const curso = campus.cursos.find((c) => c.codigo === codigo) ?? null;
  /** chave em MATRIZES_DO_CURSO, só nos cursos que têm a visão completa */
  const mapeado = curso ? CURSOS_MAPEADOS[idDoCurso(campus.id, curso.codigo)] : undefined;

  const escolherCampus = (id: string) => {
    setCampusId(id);
    setCodigo(null);
    setBusca("");
  };
  const escolherCurso = (novo: string) => {
    const chave = CURSOS_MAPEADOS[idDoCurso(campus.id, novo)];
    setCodigo(novo);
    setMatriz(MATRIZES_DO_CURSO[chave]?.find((opcao) => opcao.disponivel)?.numero ?? "");
  };
  const entrar = () => {
    if (!curso) return;
    props.onContinuarSemRegistro({
      campus: campus.id,
      curso: mapeado ?? idDoCurso(campus.id, curso.codigo),
      matriz,
    });
  };

  const etapa = props.etapa ?? null;
  const atendidos = (
            <div className="border-t border-zinc-200 pt-4 app:border-0 app:pt-0 dark:border-zinc-800">
              <h3 className={ROTULO}>Cursos e matrizes disponíveis</h3>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                O histórico funciona para estes cursos. Abra o seu câmpus para ver a lista. Se o seu curso não
                está nela,{" "}
                <a href={linkDeEnvio()} className="underline underline-offset-2">envie o seu curso</a>.
              </p>
              <div className="mt-2 divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                {MATRIZES_ATENDIDAS.map((c) => (
                  <details key={c.id} className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-3 py-2 text-sm text-zinc-800 transition-colors hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800/50 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1">{c.campus}</span>
                      <span className="shrink-0 text-xs text-zinc-600 dark:text-zinc-400">
                        {c.cursos.length === 1 ? "1 curso" : `${c.cursos.length} cursos`}
                      </span>
                      <span className="group-open:hidden"><Chevron aberto={false} classe="text-zinc-500 dark:text-zinc-400" /></span>
                      <span className="hidden group-open:inline"><Chevron aberto classe="text-zinc-500 dark:text-zinc-400" /></span>
                    </summary>
                    <ul className="space-y-1 px-3 pb-3 pt-1">
                      {c.cursos.map((item) => (
                        <li key={item.nome} className="flex items-baseline justify-between gap-3 text-sm text-zinc-700 dark:text-zinc-300">
                          <span className="min-w-0">{item.nome}</span>
                          <span className="flex shrink-0 gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                            {item.matrizes.map((numero) => (
                              <span key={numero}>{numero}</span>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </div>
  );

  // Opção A (dono, 21/12/2026): histórico e curso lado a lado, com o histórico à
  // esquerda e no amarelo. Quando a maioria dos cursos da UTFPR tiver matriz no
  // Oásis, a página passa para a opção B, com o histórico ocupando o topo e o
  // curso numa faixa compacta abaixo. Ver TASK-96 em Tasks.md.
  return (
    <div className="mx-auto max-w-5xl space-y-6 pt-4">
      {etapa === "inicio" && (
        <div className="pt-6 text-center">
          <LogoUTFPR className="mx-auto h-20 w-20" />
          <h2 className="mt-5 font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">Monte sua grade</h2>
          <p className="mx-auto mt-1 max-w-xs text-sm text-zinc-600 dark:text-zinc-400">
            Com o histórico, o Oásis mostra o que falta cursar. Feito por estudantes, sem vínculo com a UTFPR.
          </p>
        </div>
      )}
      {!etapa && (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Monte sua grade
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Com o histórico, o Oásis mostra o que falta cursar. Sem ele, você monta a grade com as turmas
            abertas do seu curso. Feito por estudantes, sem vínculo com a UTFPR.
          </p>
        </div>
        {/* A modelagem de GI é sobre o projeto, não sobre o aluno: fica acessível
            aqui, antes de escolher entre importar o histórico ou entrar sem ele. */}
        <Botao variante="sutil" onClick={props.onAbrirGestaoInformacao} classe="!text-xs">
          <IconFolders className="h-4 w-4 shrink-0" />
          <span>Gestão da Informação</span>
        </Botao>
      </div>

      )}

      {etapa === "atendidos" && <Card>{atendidos}</Card>}

      <div className="grid items-start gap-6 lg:grid-cols-[6fr_5fr]">
        {(!etapa || etapa === "inicio") && <Card titulo="Com o seu histórico">
          <div className="space-y-4">
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              O Oásis lê o histórico em PDF do Portal do Aluno, reconhece seu curso e mostra as horas
              cumpridas, os pré-requisitos e o que falta para se formar.
            </p>
            <label className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-utfpr-500 px-3.5 py-2.5 font-display text-sm font-semibold text-zinc-950 transition-colors focus-within:ring-2 focus-within:ring-zinc-900 focus-within:ring-offset-2 hover:bg-utfpr-400 dark:focus-within:ring-zinc-100 dark:focus-within:ring-offset-zinc-900">
              {props.carregando ? <CarregadorPontos rotulo="Lendo o histórico" /> : <IconUpload className="h-5 w-5 shrink-0" />}
              <span>{props.carregando ? "Lendo o histórico" : "Selecionar arquivo PDF"}</span>
              <input
                type="file"
                accept="application/pdf"
                className="sr-only"
                onChange={(e) => {
                  const arquivo = e.target.files?.[0];
                  e.currentTarget.value = "";
                  if (arquivo) props.onProcessarArquivo(arquivo);
                }}
              />
            </label>
            {props.erro && (
              <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-200">
                <IconWarning className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{props.erro}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <button
                type="button"
                onClick={() => setComoGerarAberto(true)}
                className="min-h-11 cursor-pointer text-left text-sm text-zinc-700 underline underline-offset-2 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
              >
                Não sei gerar meu histórico
              </button>
              <p className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <IconShieldLock className="h-4 w-4 shrink-0" />
                <span>{etapa ? "O arquivo é lido neste aparelho e não sai dele." : "O arquivo é lido no seu navegador e não sai dele."}</span>
              </p>
            </div>

            {!props.etapa && atendidos}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="min-w-0">
                <h3 className={ROTULO}>Já tenho um savefile</h3>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                  Traz o perfil e as grades salvos em outro navegador.
                </p>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors focus-within:ring-2 focus-within:ring-utfpr-500 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800">
                <IconUpload className="h-4 w-4 shrink-0" />
                <span>{processandoSavefile ? "Verificando o arquivo" : "Importar savefile"}</span>
                <input
                  type="file"
                  accept="application/json,.json,.oasis"
                  className="sr-only"
                  onChange={async (e) => {
                    const arquivo = e.target.files?.[0];
                    e.currentTarget.value = "";
                    if (!arquivo) return;
                    setErroSavefile(null);
                    setProcessandoSavefile(true);
                    try {
                      setSavefilePreview(await props.onAnalisarSavefile(arquivo));
                    } catch (erro) {
                      setErroSavefile(
                        erro instanceof Error
                          ? erro.message
                          : "Não foi possível ler o savefile.",
                      );
                    } finally {
                      setProcessandoSavefile(false);
                    }
                  }}
                />
              </label>
            </div>

            {erroSavefile && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400">
                <IconWarning className="mr-1 inline h-4 w-4 align-[-0.2em]" /> {erroSavefile}
              </div>
            )}

            {savefilePreview && (
              <div className="rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-sm dark:border-zinc-700 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200">
                <p className="font-display font-bold text-zinc-900 dark:text-white">
                  Confirmar importação
                </p>
                <p className="mt-1 leading-relaxed">
                  {savefilePreview.dados.perfil
                    ? `Perfil de ${savefilePreview.dados.perfil.nome} e `
                    : "Sem perfil de histórico e "}
                  {Object.values(savefilePreview.dados.cestasPorSemestre).reduce(
                    (total, cestas) => total + Object.keys(cestas).length,
                    0,
                  )} grade(s) serão carregados neste navegador.
                </p>
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <Botao variante="sutil" onClick={() => setSavefilePreview(null)}>
                    Cancelar
                  </Botao>
                  <Botao
                    variante="escuro"
                    onClick={() => {
                      props.onConfirmarSavefile(savefilePreview);
                      setSavefilePreview(null);
                    }}
                  >
                    Importar dados
                  </Botao>
                </div>
              </div>
            )}
          </div>
        </Card>}

        {etapa === "inicio" && (
          <div className="space-y-2">
            <Botao variante="escuro" classe="w-full min-h-12" onClick={() => props.onMudarEtapa?.("curso")}>
              Entrar sem histórico
            </Botao>
            <Botao variante="sutil" classe="w-full min-h-12" onClick={() => props.onMudarEtapa?.("atendidos")}>
              Ver cursos com visão completa
            </Botao>
          </div>
        )}

        {(!etapa || etapa === "curso") && <Card titulo="Sem histórico">
          <div className="space-y-4">
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              Escolha o curso e monte a grade com as turmas abertas do Portal.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor={`${idCampos}-campus`} className={ROTULO}>Câmpus</label>
                <select
                  id={`${idCampos}-campus`}
                  value={campus.id}
                  onChange={(e) => escolherCampus(e.target.value)}
                  className={`${CAMPO} cursor-pointer`}
                >
                  {CAMPI.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.semestres.length > 0 ? c.nome : `${c.nome} (ainda sem turmas)`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${idCampos}-busca`} className={ROTULO}>Curso</label>
                <div className="relative">
                  <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id={`${idCampos}-busca`}
                    type="search"
                    placeholder="Nome ou código"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    className={`${CAMPO} pl-9`}
                  />
                </div>
              </div>
            </div>

            {!coletado && (
              <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                As turmas do câmpus {campus.nome} ainda não chegaram ao Oásis. Estes são os cursos que vão
                abrir quando elas chegarem.
              </p>
            )}

            <ul
              aria-label={`Cursos do câmpus ${campus.nome}`}
              className="max-h-72 divide-y divide-zinc-200 overflow-y-auto rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800"
            >
              {cursos.map((c) => {
                const conteudo = (
                  <>
                    {/* No celular a etiqueta desce, porque ao lado ela invadia o nome do curso. */}
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                      <span className="min-w-0 text-sm text-zinc-800 dark:text-zinc-200">{c.nome}</span>
                      {CURSOS_MAPEADOS[idDoCurso(campus.id, c.codigo)] && <Badge>Visão completa</Badge>}
                    </span>
                    <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">{c.codigo}</span>
                  </>
                );
                return (
                  <li key={c.codigo}>
                    {coletado ? (
                      <label
                        className={`flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 transition-colors ${
                          c.codigo === codigo
                            ? "bg-zinc-100 dark:bg-zinc-800"
                            : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`${idCampos}-curso`}
                          checked={c.codigo === codigo}
                          onChange={() => escolherCurso(c.codigo)}
                          className="h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
                        />
                        {conteudo}
                      </label>
                    ) : (
                      <div className="flex min-h-11 items-center gap-3 px-3 py-2">{conteudo}</div>
                    )}
                  </li>
                );
              })}
              {cursos.length === 0 && (
                <li className="px-3 py-4 text-sm text-zinc-600 dark:text-zinc-400">
                  Nenhum curso de {campus.nome} com esse nome ou código.
                </li>
              )}
            </ul>

            {curso && mapeado && (
              <fieldset className="space-y-1">
                <legend className={ROTULO}>Matriz curricular</legend>
                {MATRIZES_DO_CURSO[mapeado].filter((o) => o.disponivel).map((opcao) => (
                  <label key={opcao.numero} className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
                    <input
                      type="radio"
                      name={`${idCampos}-matriz`}
                      checked={opcao.numero === matriz}
                      onChange={() => setMatriz(opcao.numero)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
                    />
                    <span className="text-sm text-zinc-800 dark:text-zinc-200">
                      {opcao.rotulo}
                      <span className="block text-xs text-zinc-600 dark:text-zinc-400">{opcao.nota}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}

            {coletado && (
              <div className="space-y-2">
                <Botao variante="escuro" classe="w-full min-h-11" desabilitado={!curso} onClick={entrar}>
                  Entrar sem histórico
                </Botao>
                <p className="text-xs text-zinc-600 dark:text-zinc-400" aria-live="polite">
                  {!curso
                    ? "Marque um curso para entrar."
                    : mapeado
                      ? `${curso.nome} tem a visão completa. Com o histórico, o Oásis mostra também o que falta cursar.`
                      : `${curso.nome} abre o planejamento com as turmas do Portal.`}
                </p>
              </div>
            )}
          </div>
        </Card>}
      </div>

      {etapa !== "inicio" && <section
        aria-label="Enviar um curso"
        className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">Seu curso ainda não tem a visão completa?</h3>
          <p className="mt-0.5 text-sm text-zinc-700 dark:text-zinc-300">
            Envie a matriz e o histórico para ele ganhar o Simulador de Formatura e a Sugestão de Grade.
          </p>
        </div>
        <LinkBotao href={linkDeEnvio()}>Enviar meu curso</LinkBotao>
      </section>}

      <ModalComoGerarHistorico aberto={comoGerarAberto} onFechar={() => setComoGerarAberto(false)} />
    </div>
  );
}
