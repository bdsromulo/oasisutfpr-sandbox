// Gera data/indice-global.json (TASK-103): unidades docentes, nome de cada código e
// códigos com professor, de todos os cursos com avaliações. Rode depois de mudar uma
// oferta ou uma matriz. O teste tests/indice-global.test.ts falha enquanto o índice
// versionado estiver diferente do que os dados geram.
//
//   npm run indice-global
import { writeFileSync } from "node:fs";
import { carregarTodasMatrizes, carregarTodasOfertas } from "../src/domain/dadosCurso";
import { construirIndiceGlobal, CURSOS_COM_AVALIACAO } from "../src/domain/reviews/indiceGlobal";

export const CAMINHO_INDICE = "data/indice-global.json";

/** Uma unidade por linha: o diff de uma coleta nova fica legível. */
export function serializarIndice(indice: ReturnType<typeof construirIndiceGlobal>): string {
  const linhas = (itens: string[]) => itens.map((l) => `    ${l}`).join(",\n");
  return [
    "{",
    `  "unidades": [\n${linhas(indice.unidades.map((u) => JSON.stringify(u)))}\n  ],`,
    `  "nomes": {\n${linhas(Object.entries(indice.nomes).map(([c, n]) => `${JSON.stringify(c)}: ${JSON.stringify(n)}`))}\n  },`,
    `  "comDocente": ${JSON.stringify(indice.comDocente)}`,
    "}",
    "",
  ].join("\n");
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/gerar-indice-global.ts")) {
  await Promise.all([carregarTodasMatrizes(), carregarTodasOfertas()]);
  const indice = construirIndiceGlobal(CURSOS_COM_AVALIACAO);
  writeFileSync(CAMINHO_INDICE, serializarIndice(indice));
  console.log(`${CAMINHO_INDICE}: ${indice.unidades.length} unidades, ${Object.keys(indice.nomes).length} nomes, ${indice.comDocente.length} códigos com professor.`);
}
