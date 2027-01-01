// Superfície da camada de avaliações na interface.
//
// A coleta é o formulário da ficha da matéria, com login Google da UTFPR. O envio vai
// para o Apps Script do dono (`tools/apps-script/`), e não há segredo deste lado.

import { CURSOS } from "../dadosCurso";

/** Formulário nativo e leitura das avaliações na ficha da matéria (TASK-65, fase 2). */
export function avaliacaoAberta(matriz: number | null | undefined): boolean {
  return reviewsHabilitadasPara(matriz);
}

/**
 * A interface de avaliações aparece para esta matriz?
 *
 * Vale para todo curso com matriz no catálogo, então curso novo já entra aberto. Curso só
 * com oferta de turmas fica de fora, porque não tem matriz. Depois de incluir um curso,
 * rode `npm run indice-global`.
 */
export function reviewsHabilitadasPara(matriz: number | null | undefined): boolean {
  return CURSOS.some((c) => c.matriz.matriz === matriz);
}
