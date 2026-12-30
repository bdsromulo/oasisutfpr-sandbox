/**
 * Baixa a matriz de um curso do registro `cursosDosCampus.ts`, um chunk por arquivo.
 *
 * Módulo à parte e sob demanda, porque a lista de arquivos cresce com os cursos. O caminho
 * variável funciona no Vite e no Node, onde rodam os scripts que varrem todos os cursos.
 */
export function baixarMatriz(campus: string, numero: number): Promise<unknown> {
  return import(`../../data/matrizes/${campus}/matriz-${numero}.json`);
}
