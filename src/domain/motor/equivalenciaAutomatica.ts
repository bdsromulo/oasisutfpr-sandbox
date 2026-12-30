// Equivalência que vale sozinha.
//
// Algumas equivalências da curadoria a coordenação credita sem pedido do aluno, mas o
// histórico demora a mostrar. Até lá o Portal lista a matéria cursada como eletiva. O
// par marcado com `automatica` na matriz passa a contar na categoria da matéria da
// matriz. Caso de origem: IF69D como ICSV30 (dono, 22/12/2026).
//
// Entre a nota e o crédito, o Portal deixa a matéria sem categoria. Ela aparece aprovada
// só na tabela de matriculadas, ou como eletiva com Validado "Não". Nos dois casos as
// horas entram na matéria da matriz e nada sai das eletivas, onde nunca foram contadas.
//
// Quando o histórico já traz a matéria da matriz, nada muda. O perfil lido do PDF não é
// alterado, e a conta é a primeira camada depois dele, antes da presunção.
import type { DisciplinaCursada, DisciplinaMatriz, Matriz, PerfilAluno } from "../tipos";
import { contaComoCumprida, copiarQuadro, moverHoras, type Bloco } from "./horasDoQuadro";
import { origemDaMatricula } from "./presuncao";

const blocoDe = (d: DisciplinaMatriz): Bloco =>
  d.conjunto === null ? { tipo: "obrigatorias" } : { tipo: "conjunto", conjunto: d.conjunto };

/** Aprovada que o Portal ainda não contou em categoria nenhuma. */
function aprovadaSemCategoria(perfil: PerfilAluno, codigo: string): DisciplinaCursada | null {
  // Já tem linha própria, ou o crédito dela foi para outra matéria.
  if (perfil.cursadas.some((c) => contaComoCumprida(c.situacao) && (c.codigo === codigo || c.codigoOriginal === codigo))) {
    return null;
  }
  const eletiva = perfil.eletivasNaoValidadas?.find((e) => e.codigo === codigo);
  if (!eletiva && !perfil.aprovadas.has(codigo)) return null;
  const [semestre, ano] = [eletiva?.semestre ?? null, eletiva?.ano ?? null];
  return { codigo, nome: "", situacao: "aprovado", origem: "eletiva", media: eletiva?.media ?? null, frequencia: null, cht: eletiva?.cht ?? null, semestre, ano };
}

/** Devolve o próprio perfil quando nada se aplica, para o `useMemo` não invalidar a árvore. */
export function perfilComEquivalenciasAutomaticas(
  perfil: PerfilAluno | null,
  matriz: Matriz,
): PerfilAluno | null {
  if (!perfil) return null;

  let derivado = perfil;
  for (const materia of matriz.disciplinas) {
    for (const { codigo } of materia.equivalentes.filter((e) => e.automatica)) {
      const cumpridas = derivado.cursadas.filter((c) => contaComoCumprida(c.situacao));
      if (cumpridas.some((c) => c.codigo === materia.codigo)) break;
      const eletiva = cumpridas.find((c) => c.codigo === codigo && c.origem === "eletiva");
      const semCategoria = eletiva ? null : aprovadaSemCategoria(derivado, codigo);
      const cursada = eletiva ?? semCategoria;
      if (!cursada) continue;

      const quadro = copiarQuadro(derivado);
      const horas = materia.horas.total;
      // Soma antes de tirar. Com as optativas ainda por validar, tirar primeiro bate no
      // piso zero e a soma seguinte viraria hora a mais.
      moverHoras(quadro, matriz, blocoDe(materia), horas);
      if (eletiva) moverHoras(quadro, matriz, { tipo: "eletivas" }, -(eletiva.cht ?? horas));

      const linha: DisciplinaCursada = {
        ...cursada,
        codigo: materia.codigo,
        codigoOriginal: codigo,
        nome: materia.nome,
        origem: origemDaMatricula(matriz, materia.codigo, materia.nome),
        cht: horas,
      };
      derivado = {
        ...derivado,
        ...quadro,
        aprovadas: new Set([...derivado.aprovadas, materia.codigo]),
        cursadas: eletiva
          ? derivado.cursadas.map((c) => (c === eletiva ? linha : c))
          : [...derivado.cursadas, linha],
        obrigatoriasFaltantes: derivado.obrigatoriasFaltantes.filter((f) => f.codigo !== materia.codigo),
      };
      break;
    }
  }
  return derivado;
}
