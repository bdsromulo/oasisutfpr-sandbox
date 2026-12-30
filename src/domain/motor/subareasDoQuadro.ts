import { descricaoDoCurso, linhagem } from "../cursos";
import type { Matriz, PerfilAluno, ResumoConjunto } from "../tipos";
import { criarMapaIdentidade } from "./identidade";

const APROVADAS = new Set(["aprovado", "consignado", "dispensado"]);

/**
 * Completa o Resumo Optativas com as subáreas que o curso cobra uma a uma (TASK-116).
 *
 * Em Humanidades da 178 e da 179, o aluno precisa de 60h em cada uma das duas áreas. O
 * Portal imprime só a linha do conjunto pai, de 120h, e com ela sozinha 120h de uma área
 * pareceriam o conjunto inteiro. As horas de cada área saem das matérias aprovadas.
 *
 * O total do Portal manda. Se ele validou o pai inteiro, todas as áreas estão fechadas. Hora
 * do pai que não casa com nenhuma matéria da matriz completa as áreas ainda abertas, para o
 * aluno não ver menos do que o Portal já reconhece.
 *
 * Linha que o histórico já traz não é tocada, e perfil sem a linha do pai volta igual.
 */
export function comSubareasDoQuadro(perfil: PerfilAluno | null, matriz: Matriz): PerfilAluno | null {
  if (!perfil) return null;
  const curso = descricaoDoCurso(matriz);
  const linhas = new Set(perfil.resumoConjuntos.map((r) => r.conjunto));
  const faltam = (curso.gruposOpcao ?? []).filter((g) => {
    const pai = curso.hierarquia?.[g];
    return pai !== undefined && linhas.has(String(pai)) && !linhas.has(String(g));
  });
  if (faltam.length === 0) return perfil;

  const mapa = criarMapaIdentidade(matriz);
  const porCodigo = new Map(matriz.disciplinas.map((d) => [d.codigo, d]));
  const horas = new Map(faltam.map((g) => [g, 0]));
  for (const c of perfil.cursadas) {
    if (!APROVADAS.has(c.situacao)) continue;
    const d = porCodigo.get(mapa.resolver(c.codigo));
    if (!d || d.conjunto === null) continue;
    const grupo = linhagem(curso, d.conjunto).find((x) => horas.has(x));
    if (grupo !== undefined) horas.set(grupo, horas.get(grupo)! + (c.cht || d.horas.total));
  }
  for (const pai of new Set(faltam.map((g) => curso.hierarquia![g]))) {
    const linha = perfil.resumoConjuntos.find((r) => r.conjunto === String(pai))!;
    const areas = faltam.filter((g) => curso.hierarquia![g] === pai);
    const exigida = (g: number) => matriz.conjuntos[String(g)].ch;
    const validado = linha.chObrigatoria > 0 && linha.chValidada >= linha.chObrigatoria;
    let sobra = linha.chCursadaAprovada - areas.reduce((t, g) => t + horas.get(g)!, 0);
    for (const g of areas) {
      const abertas = Math.max(0, exigida(g) - horas.get(g)!);
      const soma = validado ? abertas : Math.min(abertas, Math.max(0, sobra));
      horas.set(g, horas.get(g)! + soma);
      sobra -= soma;
    }
  }

  const novas = faltam.map((g): ResumoConjunto => {
    const { nome, ch } = matriz.conjuntos[String(g)];
    const cursada = horas.get(g)!;
    return {
      conjunto: String(g),
      nome,
      chObrigatoria: ch,
      chCursadaAprovada: cursada,
      chFaltante: Math.max(0, ch - cursada),
      chValidada: cursada >= ch ? ch : 0,
    };
  });
  return { ...perfil, resumoConjuntos: [...perfil.resumoConjuntos, ...novas] };
}
