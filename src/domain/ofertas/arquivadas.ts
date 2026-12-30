// Turmas dos semestres arquivados, só para consulta (TASK-115).
//
// Os arquivos saem de `tools/gerar_turmas_arquivadas.py` e ficam em
// `public/turmas-arquivadas/`. Nada disso passa pelo Vite. Cada curso e semestre é um
// `fetch` de até 16 KB comprimido, feito quando a pessoa abre aquele semestre.
//
// Nada aqui entra em `curso.ofertas`. O Planejamento, a Sugestão e o Simulador leem as
// ofertas do curso, e um semestre de 2019 ali mudaria a projeção sem ninguém pedir.
import { CAMPUS_PADRAO, CURSOS_MAPEADOS, cursoDoCatalogo } from "../catalogo";
import { rotuloDoConjunto } from "../cursos";
import type { DadosCurso } from "../dadosCurso";
import { ajustarForaDeCuritiba, unirSalasDoMesmoHorario } from "../cursosSoOferta";
import { cargaPelasAulas, corrigirOferta } from "../motor/aulasOferta";
import { criarMapaIdentidade } from "../motor/identidade";
import { SALA_ONLINE } from "../motor/modalidade";
import { PRIMEIRO_SEMESTRE_DO_SELETOR } from "../semestres";
import type { DisciplinaMatriz, DisciplinaOfertada, Horario, Matriz, OfertaSemestre } from "../tipos";
import { campusDoCurso } from "./turmasDoCampus";

// ---------- arquivos ----------

type TurmaCompacta = [
  codigo: string,
  vagas: number | null,
  calouros: number | null,
  reserva: number,
  enquadramento: number,
  prioridade: number,
  professores: number[],
  horarios: [sala: number, slots: string][],
  optativas: string[],
];

type DisciplinaCompacta = [
  codigo: string,
  nome: string,
  presenciais: number | null,
  assincronas: number | null,
  extensao: number | null,
  turmas: TurmaCompacta[],
];

export interface OfertaCompacta {
  curso: string;
  semestre: string;
  fonte: string;
  professores: string[];
  salas: [sala: string | null, sede: Horario["sede"]][];
  prioridades: [ordem: number, curso: string][][];
  enquadramentos: string[];
  reservas: string[];
  disciplinas: DisciplinaCompacta[];
}

export interface CursoArquivado {
  codigo: string;
  /** só no curso que não está no catálogo de hoje */
  nome?: string;
  /** semestres em que o curso abriu turma, do mais antigo para o mais novo */
  semestres: string[];
}

export interface IndiceArquivado {
  /** do mais antigo para o mais novo */
  semestres: string[];
  /** cursos por id de câmpus */
  campi: Record<string, CursoArquivado[]>;
}

/** O inverso de `compactar`, em `tools/gerar_turmas_arquivadas.py`. */
export function expandirOferta(c: OfertaCompacta): OfertaSemestre {
  return {
    curso: c.curso,
    semestre: c.semestre,
    fonte: c.fonte,
    disciplinas: c.disciplinas.map(([codigo, nome, presenciais, assincronas, extensao, turmas]) => ({
      codigo,
      nome,
      aulas_semanais_presenciais: presenciais,
      aulas_semanais_assincronas: assincronas,
      horas_semestrais_extensionistas: extensao,
      turmas: turmas.map(([cod, vagas, calouros, reserva, enquadramento, prioridade, profs, horarios, optativas]) => {
        const professores = profs.map((i) => c.professores[i]);
        return {
          codigo: cod,
          enquadramento: c.enquadramentos[enquadramento],
          vagas_total: vagas,
          vagas_calouros: calouros,
          reserva: c.reservas[reserva],
          prioridade_cursos: c.prioridades[prioridade].map(([ordem, curso]) => ({ ordem, curso })),
          horarios: horarios
            .flatMap(([sala, slots]) =>
              slots.split(" ").map((s) => ({
                dia: Number(s[0]),
                turno: s[1] as Horario["turno"],
                aula: Number(s[2]),
                sala: c.salas[sala][0],
                sede: c.salas[sala][1],
              })),
            )
            .sort((a, b) => a.dia - b.dia || "MTN".indexOf(a.turno) - "MTN".indexOf(b.turno) || a.aula - b.aula),
          professores,
          professores_raw: professores.join(", "),
          optativa_matrizes: optativas,
          optativa: optativas.length > 0,
        };
      }),
    })),
  };
}

/**
 * Primeiro semestre em que a sala D-PTO quer dizer aula online. A regra do dono (TASK-91)
 * fala das ofertas de hoje. Até 2020/2 a sala aparece em poucas turmas, como treino de
 * voleibol e estágio, e marca a sala do departamento.
 */
const PRIMEIRO_SEMESTRE_COM_SALA_ONLINE = "2021-1";

/** Tira a sala do departamento das ofertas antigas, para a tela não chamar a aula de online. */
function semOnlineAntesDaPandemia(oferta: OfertaSemestre): void {
  if (oferta.semestre >= PRIMEIRO_SEMESTRE_COM_SALA_ONLINE) return;
  for (const d of oferta.disciplinas) {
    for (const t of d.turmas) {
      for (const h of t.horarios) {
        if (h.sala !== SALA_ONLINE) continue;
        h.sala = null;
        h.sede = "";
      }
    }
  }
}

/** O que a oferta arquivada precisa antes de ir para a tela, na mesma ordem das ofertas de hoje. */
export function prepararOferta(compacta: OfertaCompacta, campus: string): OfertaSemestre {
  const oferta = corrigirOferta(expandirOferta(compacta));
  semOnlineAntesDaPandemia(oferta);
  // Curitiba também tinha turma em duas salas no mesmo horário nas ofertas antigas.
  if (campus === CAMPUS_PADRAO) unirSalasDoMesmoHorario(oferta);
  else ajustarForaDeCuritiba(oferta);
  return oferta;
}

const baixados = new Map<string, Promise<unknown>>();

async function pedir<T>(caminho: string): Promise<T> {
  const resposta = await fetch(`${import.meta.env.BASE_URL}turmas-arquivadas/${caminho}`);
  if (!resposta.ok) throw new Error(`${caminho} respondeu ${resposta.status}`);
  // O servidor de desenvolvimento devolve a página inicial no lugar de um arquivo que falta.
  // O `json()` recusa, e a tela mostra a falha em vez de uma lista vazia.
  return (await resposta.json()) as T;
}

/** Guarda a promessa por chave. Falha não fica guardada, senão "Tentar de novo" nunca baixa. */
function umaVez<T>(chave: string, baixar: () => Promise<T>): Promise<T> {
  let promessa = baixados.get(chave) as Promise<T> | undefined;
  if (!promessa) {
    promessa = baixar();
    promessa.catch(() => baixados.delete(chave));
    baixados.set(chave, promessa);
  }
  return promessa;
}

export function carregarIndiceArquivado(): Promise<IndiceArquivado> {
  return umaVez("indice", () => pedir<IndiceArquivado>("indice.json"));
}

export function carregarOfertaArquivada(campus: string, codigo: string, semestre: string): Promise<OfertaSemestre> {
  return umaVez(`${campus}/${semestre}/${codigo}`, async () => {
    const compacta = await pedir<OfertaCompacta>(`${campus}/${semestre}/${codigo}.json`);
    if (compacta.semestre !== semestre) throw new Error(`O arquivo de ${semestre} trouxe ${compacta.semestre}`);
    return prepararOferta(compacta, campus);
  });
}

// ---------- curso ----------

export interface CursoNoPortal {
  campus: string;
  codigo: string;
}

/**
 * Câmpus e código do curso no Portal, que é como os arquivos são guardados. Matrizes do mesmo
 * curso dão o mesmo resultado. Nulo quando o curso não diz de onde é.
 */
export function cursoNoPortal(c: DadosCurso): CursoNoPortal | null {
  if (c.soOferta) {
    const achado = cursoDoCatalogo(c.id);
    return achado && { campus: achado.campus.id, codigo: achado.curso.codigo };
  }
  if (c.codigoPortal) {
    const campus = campusDoCurso(c.matriz.campus);
    return campus ? { campus, codigo: c.codigoPortal } : null;
  }
  // `CURSOS_MAPEADOS` usa a chave do check-in, com ou sem o número da matriz no fim.
  const semNumero = (id: string) => id.replace(/-\d+$/, "");
  const id = Object.keys(CURSOS_MAPEADOS).find((k) => semNumero(CURSOS_MAPEADOS[k]) === semNumero(c.id));
  const achado = cursoDoCatalogo(id);
  return achado && { campus: achado.campus.id, codigo: achado.curso.codigo };
}

export interface OpcaoDeCurso {
  codigo: string;
  nome: string;
  /** está no catálogo de hoje */
  atual: boolean;
  semestres: string[];
}

/** Cursos do câmpus com turma arquivada, por nome, os de hoje antes dos que saíram da lista. */
export function cursosArquivados(indice: IndiceArquivado, campus: string): OpcaoDeCurso[] {
  return (indice.campi[campus] ?? [])
    .map(({ codigo, nome, semestres }) => ({
      codigo,
      nome: nome ?? cursoDoCatalogo(`${campus}-${codigo}`)?.curso.nome ?? `Curso ${codigo}`,
      atual: !nome,
      semestres,
    }))
    .sort((a, b) => Number(b.atual) - Number(a.atual) || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Semestre com turma mais perto do pedido. No empate, o mais novo. Nulo quando não há nenhum. */
export function semestreMaisProximo(semestres: string[], pedido: string): string | null {
  const posicao = (s: string) => Number(s.slice(0, 4)) * 2 + Number(s.slice(-1));
  const alvo = posicao(pedido);
  return (
    [...semestres].sort(
      (a, b) => Math.abs(posicao(a) - alvo) - Math.abs(posicao(b) - alvo) || posicao(b) - posicao(a),
    )[0] ?? null
  );
}

/** O semestre está no arquivo, e não no seletor do Planejamento. */
export function ehArquivado(semestre: string): boolean {
  return semestre < PRIMEIRO_SEMESTRE_DO_SELETOR;
}

/**
 * Modalidade da turma num rótulo curto. A fonte escreve frases inteiras nos semestres da
 * pandemia. Nulo quando ela não diz ou diz que é presencial.
 */
export function rotuloDoEnquadramento(enquadramento: string): string | null {
  if (/^EaD/i.test(enquadramento)) return "a distância";
  if (/h[íi]brida/i.test(enquadramento)) return "turma híbrida";
  if (/remota/i.test(enquadramento)) return "aula remota";
  return null;
}

// ---------- leitura pela matriz de hoje ----------

/**
 * Como a matéria antiga chega à matriz de hoje.
 *  - `propria`: o código é o mesmo da matriz.
 *  - `equivalente`: a matriz declara o código antigo como equivalente.
 *  - `grupo`: a equivalência só vale com outras matérias juntas.
 *  - `nome`: a matriz não conhece o código, e só o nome é igual.
 */
export type ViaDaMatriz = "propria" | "equivalente" | "grupo" | "nome";

export interface MateriaArquivada {
  oferta: DisciplinaOfertada;
  /** carga pelas aulas daquele semestre. A da matriz de hoje pode ser outra */
  carga: number | null;
  /** nulo quando a matriz de hoje não tem a matéria, ou quando não há matriz */
  naMatriz: { disciplina: DisciplinaMatriz; via: ViaDaMatriz; categoria: string } | null;
}

/** As matérias com turma do semestre, lidas pela matriz. Sem matriz, só a oferta. */
export function materiasArquivadas(oferta: OfertaSemestre, matriz: Matriz | null): MateriaArquivada[] {
  const mapa = matriz && criarMapaIdentidade(matriz);
  const porCodigo = new Map(matriz?.disciplinas.map((d) => [d.codigo, d]));
  return oferta.disciplinas
    .filter((d) => d.turmas.length > 0)
    .map((d) => {
      const disciplina = mapa ? porCodigo.get(mapa.canonicoDaOferta(d.codigo, d.nome)) : undefined;
      return {
        oferta: d,
        carga: cargaPelasAulas(d),
        naMatriz:
          matriz && disciplina
            ? { disciplina, via: viaDe(disciplina, d.codigo), categoria: rotuloDoConjunto(matriz, disciplina.conjunto) }
            : null,
      };
    });
}

function viaDe(disciplina: DisciplinaMatriz, codigo: string): ViaDaMatriz {
  if (disciplina.codigo === codigo) return "propria";
  const declarada = disciplina.equivalentes.find((e) => e.codigo === codigo);
  if (!declarada) return "nome";
  const doGrupo = declarada.grupo ? disciplina.equivalentes.filter((e) => e.grupo === declarada.grupo) : [];
  return doGrupo.length > 1 ? "grupo" : "equivalente";
}
