// Um aluno fictício em três pontos de cada curso, até a formatura (TASK-116). A bateria de
// lógica confere regras soltas. Aqui o plano do simulador é seguido semestre a semestre, e
// no fim o painel tem de dar o curso por completo.
import "./comOfertas";
import { afterEach, describe, expect, it } from "vitest";
import { CURSOS, semestresReaisDoCurso } from "../src/domain/dadosCurso";
import { componentesDeRegistro } from "../src/domain/motor/componentesRegistro";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import { perfilComPresuncao, perfilComRegistros } from "../src/domain/motor/presuncao";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import { montarPainel, progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import { comSubareasDoQuadro } from "../src/domain/motor/subareasDoQuadro";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";

// Devolve a vez entre os testes. Preso por 60 s sem pausa, o vitest perde o contato com o
// processo principal e derruba o deploy com todos os testes aprovados.
afterEach(() => new Promise<void>((r) => setTimeout(r, 0)));

const RITMO = 6;

/**
 * Cursos em que o plano reserva horas de Humanidades sem dizer a matéria. Na 173 quase toda
 * turma é da versão presencial, que o Portal põe num conjunto à parte, de 0h, sem dizer se ela
 * vale pela outra (docs/FONTES-CURSOS.md). A 191 tem a mesma separação. A 22 só abriu 165h
 * das 180h, e a 74 ainda não tem optativa cadastrada.
 */
const HUMANIDADES_A_ESCOLHER = new Set([
  "cornelio-procopio-41-m173", "cornelio-procopio-96-m191", "guarapuava-5-m22", "londrina-45-m74",
]);

/** Cursos novos em que as optativas ofertadas até hoje não somam a carga pedida. */
const OPTATIVAS_A_ESCOLHER = new Set(["dois-vizinhos-40-m61", "londrina-17-m70", "londrina-45-m74"]);

/** Primeiro dia de aula, com o Quadro Resumo que o Portal imprimiria. */
function calouro(matriz: Matriz): PerfilAluno {
  const { obrigatorias, optativas, extensao } = matriz.cargas as Matriz["cargas"] & { optativas: number };
  const linha = (total: number) => ({ total, aprovada: 0, faltante: total, cursada: 0, aprovadaTotal: 0 });
  const usado = (k: string) =>
    matriz.disciplinas.some((d) => String(d.conjunto) === k || String(matriz.conjuntos[String(d.conjunto)]?.pai) === k);
  const perfil: PerfilAluno = {
    nome: "ALUNO FICTÍCIO", matricula: "0000000", curso: matriz.curso, matriz: matriz.matriz, periodo: 1,
    coefAbsoluto: 0.8, coefNormalizado: 0.8, ingresso: "2024/1",
    cursadas: [], aprovadas: new Set(), matriculadas: [], dependencias: [], avisos: [],
    obrigatoriasFaltantes: matriz.disciplinas
      .filter((d) => d.conjunto === null)
      .map((d) => ({ periodo: d.periodo, codigo: d.codigo, nome: d.nome })),
    resumoConjuntos: Object.entries(matriz.conjuntos)
      .filter(([k, g]) => (g.ch ?? 0) > 0 && usado(k))
      .map(([k, g]) => ({ conjunto: k, nome: g.nome, chObrigatoria: g.ch ?? 0, chCursadaAprovada: 0, chFaltante: g.ch ?? 0, chValidada: 0 })),
    eletivas: null,
    extensao: extensao ? { chTotal: extensao, chCursada: 0, chFaltante: extensao } : null,
    resumoGeral: { obrigatorias: linha(obrigatorias), optativas: linha(optativas), eletivas: linha(0) },
  };
  return comSubareasDoQuadro(perfil, matriz)!;
}

function aprovar(perfil: PerfilAluno, matriz: Matriz, codigos: string[]): PerfilAluno {
  const matriculadas = codigos.map((codigo) => ({
    codigo, nome: matriz.disciplinas.find((d) => d.codigo === codigo)!.nome, turma: "S1", situacao: "Cursando", semestre: "2026-2",
  }));
  return { ...perfilComPresuncao({ ...perfil, matriculadas }, codigos, matriz)!, matriculadas: [], periodo: (perfil.periodo ?? 0) + 1 };
}

describe("aluno fictício do começo ao fim do curso", () => {
  it.each(CURSOS.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    const { matriz } = c;
    const ofertas = semestresReaisDoCurso(c).map((s) => c.ofertas[s]);
    const daMatriz = new Set(matriz.disciplinas.map((d) => d.codigo));
    const registros = componentesDeRegistro(matriz);
    const deRegistro = new Set(registros.map((r) => r.codigo));

    for (const semestresFeitos of [0, 3, 6]) {
      let aluno = calouro(matriz);
      for (let s = 0; s < semestresFeitos; s++) {
        const livres = listarElegiveis(aluno, matriz, ofertas[s % ofertas.length])
          .filter((e) => !e.motivoBloqueio && daMatriz.has(e.disciplina.codigo) && !deRegistro.has(e.disciplina.codigo))
          .map((e) => e.disciplina.codigo);
        // escolha espalhada e repetível, para não seguir a ordem da matriz
        const escolhidas = livres.filter((_, i) => i % 3 === s % 3).slice(0, RITMO);
        const antes = progressoGlobalDoCurso(aluno, matriz).cumprido;
        aluno = aprovar(aluno, matriz, escolhidas);
        expect(progressoGlobalDoCurso(aluno, matriz).cumprido, "progresso não recua").toBeGreaterThanOrEqual(antes);
        const reofertadas = ofertas.flatMap((o) => listarElegiveis(aluno, matriz, o)).map((e) => e.disciplina.codigo);
        expect(escolhidas.filter((k) => reofertadas.includes(k)), "aprovada não volta à lista").toEqual([]);
      }

      const plano = simularFormatura(aluno, matriz, ofertas, { ritmo: RITMO, semestreInicial: "2027-1", horizonte: 30 });
      expect(plano.semestreFormatura, `fecha a partir do ${semestresFeitos + 1}º`).not.toBeNull();
      const planejadas = plano.semestres.map((s) => s.disciplinas.map((d) => d.codigo).filter((k) => daMatriz.has(k)));
      expect(new Set(planejadas.flat()).size, "sem matéria repetida").toBe(planejadas.flat().length);
      expect(planejadas.flat().filter((k) => aluno.aprovadas.has(k)), "sem matéria já feita").toEqual([]);

      const formado = perfilComRegistros(
        planejadas.reduce((p, codigos) => aprovar(p, matriz, codigos), aluno),
        { componentes: [...deRegistro], extensao: { horas: matriz.cargas.extensao } } as Parameters<typeof perfilComRegistros>[1],
        matriz,
      )!;
      const painel = montarPainel(formado, matriz);
      expect(painel.obrigatorias?.faltante, "obrigatórias").toBe(0);
      const reservadas = plano.semestres.flatMap((s) => s.disciplinas)
        .reduce((t, d) => t + Number(/^PLACEHOLDER_humanidades_(\d+)$/.exec(d.codigo)?.[1] ?? 0), 0);
      if (!HUMANIDADES_A_ESCOLHER.has(c.id)) expect(reservadas, "humanidades sem matéria").toBe(0);
      if (painel.humanidades) {
        expect(painel.humanidades.cumprido + reservadas, "humanidades").toBeGreaterThanOrEqual(painel.humanidades.exigido);
      }
      const aEscolher = plano.semestres.flatMap((s) => s.disciplinas)
        .reduce((t, d) => t + (/^PLACEHOLDER_(?!humanidades)/.test(d.codigo) ? d.horas : 0), 0);
      if (!OPTATIVAS_A_ESCOLHER.has(c.id)) expect(aEscolher, "optativas sem matéria").toBe(0);
      for (const bloco of [painel.segundoEstrato, painel.blocoOptativo, painel.opcoes]) {
        if (bloco) expect(bloco.cumprido + aEscolher, JSON.stringify(bloco).slice(0, 120)).toBeGreaterThanOrEqual(bloco.exigido);
      }
      expect(painel.trilhasValidadas, "trilhas").toBeGreaterThanOrEqual(plano.trilhasExigidas);
      expect(painel.inconsistencias).toEqual([]);
    }
  }, 20_000);
});
