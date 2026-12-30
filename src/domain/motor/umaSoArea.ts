import type { DescricaoCurso } from "../cursos";
import type { DisciplinaMatriz } from "../tipos";

/**
 * Escolhe a área que o plano segue nos grupos em que o PPC aceita uma só (`umaSoArea`), e
 * devolve o teste que diz se um conjunto cabe no plano.
 *
 * A área é decidida antes do plano. A que o aluno já começou vem primeiro, depois a das
 * matérias que ele pediu, e por fim a que tem mais horas em oferta. Escolher matéria a matéria
 * espalharia as horas e nenhuma área fecharia. Na 88 de Campo Mourão ainda travaria o 8º
 * período, que pede as duas matérias do 7º da mesma trilha.
 */
export function filtroDeArea(
  curso: DescricaoCurso,
  feitas: DisciplinaMatriz[],
  pedidas: DisciplinaMatriz[],
  disponiveis: DisciplinaMatriz[],
): (conjunto: number | null) => boolean {
  const areas = curso.umaSoArea;
  if (!areas) return () => true;
  const horas = (lista: DisciplinaMatriz[], area: number[]) =>
    lista.reduce((t, d) => (d.conjunto !== null && area.includes(d.conjunto) ? t + d.horas.total : t), 0);
  for (const lista of [feitas, pedidas, disponiveis]) {
    const [melhor] = [...areas].sort((a, b) => horas(lista, b) - horas(lista, a));
    if (horas(lista, melhor) === 0) continue;
    return (conjunto) => conjunto === null || melhor.includes(conjunto) || !areas.flat().includes(conjunto);
  }
  return () => true;
}
