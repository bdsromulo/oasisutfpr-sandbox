// Painel de situação do aluno: combina o PerfilAluno (histórico) com a matriz.
// Os números por conjunto vêm do próprio histórico (fonte oficial consolidada);
// a matriz entra para nomear, ordenar e detectar inconsistências.
import type { Matriz, PerfilAluno, ResumoConjunto } from "../tipos";
import {
  cargaAprovadaBlocoOptativo,
  descricaoDoCurso,
  trilhasDaMatriz,
} from "../cursos";

export interface ProgressoConjunto {
  conjunto: string;
  nome: string;
  exigido: number;
  cumprido: number;
  validado: boolean;
  ehTrilha: boolean;
}

export interface Painel {
  obrigatorias: { total: number; aprovada: number; faltante: number } | null;
  segundoEstrato: ProgressoConjunto | null;
  humanidades: ProgressoConjunto | null;
  trilhas: ProgressoConjunto[];
  trilhasValidadas: number;
  /**
   * Grupos de escolha obrigatória, quando o curso os tem (matriz 968).
   *
   * Não é um bloco com carga própria declarada: a exigência é a soma das cargas
   * dos grupos, e um grupo fechado não paga o que falta noutro. Por isso o
   * painel guarda os dois — o total e a lista, grupo a grupo.
   */
  opcoes: {
    exigido: number;
    cumprido: number;
    gruposCumpridos: number;
    grupos: ProgressoConjunto[];
  } | null;
  blocoOptativo: { exigido: number; cumprido: number; validado?: number } | null;
  eletivas: { exigido: number; cumprido: number } | null;
  extensao: { exigido: number; cumprido: number } | null;
  inconsistencias: string[];
}

export interface ProgressoGlobal {
  /** horas já integralizadas, pela consolidação oficial */
  cumprido: number;
  /** carga total do PPC */
  total: number;
  /** `cumprido / total`, já arredondado para exibição */
  percentual: number;
}

/**
 * Horas optativas que contam para o progresso global.
 *
 * O Quadro Resumo só credita um conjunto na coluna "validada" quando ele fecha.
 * Em Design, 180h cursadas de 300h em Projeto apareciam como 0h, e na BSI as
 * horas de 2º estrato, humanidades e trilhas em andamento sumiam da mesma forma.
 * Aqui cada conjunto conta o que foi cursado e aprovado, até a própria carga,
 * que é a conta do cartão "Progresso por categoria". O valor validado do Portal
 * fica como piso, e a carga optativa total da matriz como teto.
 */
function optativasIntegralizadas(perfil: PerfilAluno, matriz: Matriz): number {
  const resumo = perfil.resumoGeral!;
  const curso = descricaoDoCurso(matriz);
  const por = new Map(perfil.resumoConjuntos.map((r) => [r.conjunto, r]));
  const limitado = (cod: number) => {
    const r = por.get(String(cod));
    if (!r) return 0;
    const teto = r.chObrigatoria || matriz.conjuntos[String(cod)]?.ch || r.chCursadaAprovada;
    return Math.min(r.chCursadaAprovada, teto);
  };

  let soma = 0;
  // A pool de eletivas da 981 é declarada como conjunto, mas conta em eletivas.
  for (const c of curso.categorias) if (c.id !== "eletivas") soma += limitado(c.conjunto);
  for (const g of curso.gruposOpcao ?? []) soma += limitado(g);
  if (curso.agregadorTrilhas !== null) {
    const cod = String(curso.agregadorTrilhas);
    const exigido = por.get(cod)?.chObrigatoria || matriz.conjuntos[cod]?.ch || 0;
    soma += Math.min(cargaAprovadaBlocoOptativo(perfil, curso), exigido);
  }

  const teto = resumo.optativas.total || matriz.cargas.optativas;
  return Math.min(teto, Math.max(resumo.optativas.aprovada, soma));
}

/**
 * Extensão cumprida que o PPC soma por fora das disciplinas.
 *
 * O rodapé de cada matriz declara a fórmula do `ch_total_ppc`. Em 962, 968, 973
 * e 976 ela é "SomaCHSemExt + CHEXTENSAO", e na 981 é "SomaCHSemExt + (CHEXTENSAO
 * − CHEXT das obrigatórias)". A parcela por fora é, portanto, `ch_total_ppc −
 * soma_sem_ext`: 270h na 981, 300h em Design, zero na 978 e nas matrizes sem
 * extensão. O que a matriz embute nas obrigatórias (60h na 981) já está nas horas
 * de disciplina e é descontado do cumprido antes de creditar a parcela.
 */
function extensaoForaDasDisciplinas(perfil: PerfilAluno, matriz: Matriz): number {
  const { ch_total_ppc: ppc, soma_sem_ext: semExt, extensao } = matriz.cargas;
  const parcela = Math.max(0, (ppc ?? 0) - (semExt ?? ppc ?? 0));
  if (parcela === 0 || !perfil.extensao) return 0;
  const exigida = perfil.extensao.chTotal || extensao;
  const embutida = Math.max(0, exigida - parcela);
  const cumprida = Math.min(perfil.extensao.chCursada, exigida);
  return Math.min(parcela, Math.max(0, cumprida - embutida));
}

/**
 * Quanto do curso já foi concluído. Régua única de toda a plataforma.
 *
 * Mora aqui, e não na tela, porque duas telas respondiam a esta pergunta com
 * contas próprias e chegavam a números diferentes para o mesmo histórico (48%
 * na Situação contra 54% no Simulador).
 *
 * O denominador é o `ch_total_ppc`, e não o `cargas.soma`, que na 981 repete as
 * 60h de extensão das obrigatórias. O numerador tem quatro parcelas, cada uma
 * limitada à sua carga, e com o curso inteiro cumprido elas fecham exatamente o
 * `ch_total_ppc` em todas as matrizes cobertas.
 *
 * 1. Obrigatórias aprovadas, do Quadro Resumo.
 * 2. Optativas por conjunto, até a carga de cada um (`optativasIntegralizadas`).
 * 3. Eletivas aprovadas, do Quadro Resumo, que já aplica o teto.
 * 4. A extensão que o PPC soma por fora das disciplinas
 *    (`extensaoForaDasDisciplinas`). Até 12/2026 ela ficava de fora, sob a
 *    premissa de que vinha embutida no CHEXT das disciplinas. O rodapé das
 *    matrizes desmente isso, e 962, 968, 973 e 976 nunca chegavam a 100%.
 */
export function progressoGlobalDoCurso(
  perfil: PerfilAluno | null,
  matriz: Matriz,
): ProgressoGlobal {
  const total = matriz.cargas.ch_total_ppc || 3200;
  const pct = (cumprido: number) => ({
    cumprido,
    total,
    percentual: Math.round((cumprido / Math.max(1, total)) * 100),
  });

  if (!perfil) return pct(0);

  // Com Quadro Resumo, cada parcela sai dele e respeita o teto da categoria.
  // Somar as cursadas devolveria número acima do que o Portal reconhece, e por
  // isso a soma das cursadas só serve de fallback.
  const resumo = perfil.resumoGeral;
  if (resumo) {
    const cumprido =
      resumo.obrigatorias.aprovada +
      optativasIntegralizadas(perfil, matriz) +
      resumo.eletivas.aprovada +
      extensaoForaDasDisciplinas(perfil, matriz);
    return pct(Math.min(cumprido, total));
  }

  let soma = 0;
  for (const c of perfil.cursadas) {
    if (c.situacao === "aprovado" || c.situacao === "consignado" || c.situacao === "dispensado") {
      soma += c.cht || 0;
    }
  }
  return pct(Math.min(soma, total));
}

function prog(r: ResumoConjunto, ehTrilha: boolean): ProgressoConjunto {
  return {
    conjunto: r.conjunto,
    nome: r.nome,
    exigido: r.chObrigatoria,
    cumprido: Math.min(r.chCursadaAprovada, r.chObrigatoria),
    validado: r.chValidada > 0 || (typeof r.chFaltante === "number" && r.chFaltante === 0),
    ehTrilha,
  };
}

export function montarPainel(perfil: PerfilAluno, matriz: Matriz): Painel {
  const inconsistencias: string[] = [];
  if (perfil.matriz !== null && perfil.matriz !== matriz.matriz) {
    inconsistencias.push(
      `histórico é da matriz ${perfil.matriz}, mas a plataforma cobre a matriz ${matriz.matriz}`,
    );
  }
  const curso = descricaoDoCurso(matriz);
  const por = new Map(perfil.resumoConjuntos.map((r) => [r.conjunto, r]));
  const trilhas: ProgressoConjunto[] = [];
  for (const cod of trilhasDaMatriz(matriz, curso)) {
    const conj = matriz.conjuntos[cod];
    const r = por.get(cod);
    trilhas.push(
      r
        ? prog(r, true)
        : { conjunto: cod, nome: conj.nome, exigido: conj.ch, cumprido: 0, validado: false, ehTrilha: true },
    );
  }
  trilhas.sort((a, b) => b.cumprido - a.cumprido || a.nome.localeCompare(b.nome));

  // categorias de conjunto único variam por curso: a BSI tem 2º estrato e
  // humanidades, Eng. Comp. não tem nenhuma das duas
  const porId = new Map(
    curso.categorias.map((c) => [c.id, por.get(String(c.conjunto))] as const),
  );
  const rSegundo = porId.get("segundoEstrato");
  const rHumanidades = porId.get("humanidades");
  const resumoOptativas = perfil.resumoGeral?.optativas;
  const resumoAgregador = curso.agregadorTrilhas
    ? por.get(String(curso.agregadorTrilhas))
    : undefined;
  const cumpridoBlocoOptativo = cargaAprovadaBlocoOptativo(perfil, curso);

  // Grupos de escolha: cada um tem carga própria e é conferido no Resumo
  // Optativas do histórico. Sem histórico o cumprido é zero, mas a exigência
  // continua vindo da matriz.
  const grupos = (curso.gruposOpcao ?? []).map((g) => {
    const cod = String(g);
    const r = por.get(cod);
    const conj = matriz.conjuntos[cod];
    return r
      ? prog(r, false)
      : {
          conjunto: cod,
          nome: conj?.nome ?? cod,
          exigido: conj?.ch ?? 0,
          cumprido: 0,
          validado: false,
          ehTrilha: false,
        };
  });
  const validadoBlocoOptativo =
    curso.matriz === 844 ? resumoOptativas?.aprovada : undefined;
  return {
    obrigatorias: perfil.resumoGeral?.obrigatorias ?? null,
    segundoEstrato: rSegundo ? prog(rSegundo, false) : null,
    humanidades: rHumanidades ? prog(rHumanidades, false) : null,
    trilhas,
    trilhasValidadas: trilhas.filter((t) => t.validado).length,
    opcoes: grupos.length
      ? {
          exigido: grupos.reduce((a, g) => a + g.exigido, 0),
          cumprido: grupos.reduce((a, g) => a + g.cumprido, 0),
          gruposCumpridos: grupos.filter((g) => g.cumprido >= g.exigido).length,
          grupos: [...grupos].sort(
            (a, b) => b.cumprido / (b.exigido || 1) - a.cumprido / (a.exigido || 1) || a.nome.localeCompare(b.nome),
          ),
        }
      : null,
    blocoOptativo: curso.agregadorTrilhas
      ? {
          exigido:
            (curso.matriz === 844 ? resumoOptativas?.total : undefined) ??
            resumoAgregador?.chObrigatoria ??
            matriz.conjuntos[String(curso.agregadorTrilhas)]?.ch ??
            matriz.cargas.optativas,
          cumprido:
            cumpridoBlocoOptativo,
          ...(validadoBlocoOptativo !== undefined &&
          validadoBlocoOptativo !== cumpridoBlocoOptativo
            ? { validado: validadoBlocoOptativo }
            : {}),
        }
      : null,
    eletivas: perfil.eletivas
      ? {
          exigido: perfil.eletivas.chTotal,
          // o próprio histórico consolida o que falta; cumprido = total - faltante
          cumprido: perfil.eletivas.chTotal - perfil.eletivas.chFaltante,
        }
      : null,
    extensao: matriz.cargas.extensao > 0 && perfil.extensao
      ? { exigido: perfil.extensao.chTotal, cumprido: perfil.extensao.chCursada }
      : null,
    inconsistencias,
  };
}
