// Ofertas de todos os cursos de todos os câmpus, um arquivo por curso e semestre.
//
// Módulo à parte, importado sob demanda, porque a lista de caminhos do glob cresce com
// os câmpus e não pode pesar no JavaScript inicial.
import type { OfertaSemestre } from "../tipos";

export async function baixarOfertas(
  campus: string,
  codigo: string,
  semestres: string[],
): Promise<Record<string, OfertaSemestre>> {
  const pares = await Promise.all(
    semestres.map(async (semestre) => {
      // Caminho variável, e não `import.meta.glob`, porque os scripts de Node também passam aqui.
      const m = await import(`../../../data/ofertas/${campus}/${semestre}/${codigo}.json`);
      return [semestre, (m as { default: unknown }).default as OfertaSemestre] as const;
    }),
  );
  return Object.fromEntries(pares);
}
