// Matérias da tabela "Disciplinas Matriculadas", separadas pela situação.
//
// O Portal não tira a matéria cancelada da tabela: ela continua lá, com
// "Cancelado" no lugar de "Cursando". Todo o sistema que pergunta "o que o
// aluno está cursando?" passa por aqui, e não por `perfil.matriculadas`.
//
// O filtro é aplicado na hora de usar o dado, e não na leitura do PDF, porque a
// situação fica guardada no perfil: quem importou o histórico antes desta regra
// recebe a correção sem precisar reimportar.
import type { PerfilAluno } from "../tipos";

type Matricula = PerfilAluno["matriculadas"][number];

const cancelada = (m: Matricula) => /cancelad[oa]/i.test(m.situacao);

export function matriculasAtivas(perfil: PerfilAluno | null | undefined): Matricula[] {
  return perfil?.matriculadas?.filter((m) => !cancelada(m)) ?? [];
}

/** Canceladas sem outra turma ativa do mesmo código: trocar de turma não é desistir. */
export function matriculasCanceladas(perfil: PerfilAluno | null | undefined): Matricula[] {
  const ativas = new Set(matriculasAtivas(perfil).map((m) => m.codigo));
  return perfil?.matriculadas?.filter((m) => cancelada(m) && !ativas.has(m.codigo)) ?? [];
}
