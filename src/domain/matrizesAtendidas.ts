// Lista pública das matrizes que o Oásis lê, por câmpus. É dela que o check-in, o Como usar
// e a Gestão da Informação tiram os nomes e as contagens, para nenhum texto ficar para trás
// quando um curso entra. O README traz a mesma lista, e um teste confere.
import { CAMPI, CAMPUS_PADRAO } from "./catalogo";
import { chaveNoCatalogo, CURSOS_DOS_CAMPUS } from "./cursosDosCampus";

export interface CursoAtendido {
  nome: string;
  matrizes: number[];
}

/** Cursos com código próprio em `dadosCurso.ts`, fora do registro. */
const COM_CODIGO_PROPRIO: Record<string, CursoAtendido[]> = {
  [CAMPUS_PADRAO]: [
    { nome: "Sistemas de Informação", matrizes: [981, 806] },
    { nome: "Engenharia de Computação", matrizes: [962, 844] },
    { nome: "Engenharia Eletrônica", matrizes: [968] },
    { nome: "Engenharia de Controle e Automação", matrizes: [978] },
    { nome: "Engenharia Mecatrônica", matrizes: [973, 823] },
    { nome: "Design", matrizes: [976] },
    { nome: "Design Gráfico", matrizes: [970] },
    { nome: "Engenharia Mecânica", matrizes: [985] },
  ],
  "campo-mourao": [
    { nome: "Engenharia Química", matrizes: [89] },
    { nome: "Licenciatura em Química", matrizes: [76] },
  ],
};

function doRegistro(campus: string): CursoAtendido[] {
  const cursos = new Map<string, CursoAtendido>();
  for (const c of CURSOS_DOS_CAMPUS) {
    if (c.campus !== campus) continue;
    const chave = chaveNoCatalogo(c);
    const curso = cursos.get(chave) ?? { nome: c.nome.replace(/^Bacharelado em /, ""), matrizes: [] };
    curso.matrizes.push(c.matriz);
    cursos.set(chave, curso);
  }
  return [...cursos.values()];
}

/** Só os câmpus com alguma matriz, na ordem do catálogo. */
export const MATRIZES_ATENDIDAS: { id: string; campus: string; cursos: CursoAtendido[] }[] = CAMPI.map((c) => ({
  id: c.id,
  campus: c.nome,
  cursos: [...(COM_CODIGO_PROPRIO[c.id] ?? []), ...doRegistro(c.id)].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
})).filter((c) => c.cursos.length > 0);

export const TOTAL_ATENDIDO = {
  campus: MATRIZES_ATENDIDAS.length,
  cursos: MATRIZES_ATENDIDAS.reduce((t, c) => t + c.cursos.length, 0),
  matrizes: MATRIZES_ATENDIDAS.reduce((t, c) => t + c.cursos.reduce((n, x) => n + x.matrizes.length, 0), 0),
};
