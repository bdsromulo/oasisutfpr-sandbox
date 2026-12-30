import { describe, expect, it } from "vitest";
import { parseHistorico } from "../src/domain/historico/parser";

/**
 * Formatos de código e de turma que só existem fora de Curitiba (TASK-116). O aluno é
 * fictício. As linhas seguem o desenho das do Portal.
 */
const CABECALHO = [
  "Aluno: 0000000 - ALUNO FICTÍCIO Identidade-UF: 0-PR",
  "Curso: 62 - Eng. Eletrônica Período: 5",
  "Turno: Integral Matriz: 172 - Matriz 172 Situação: Regular",
];

describe("tabela de matriculadas", () => {
  const ler = (...linhas: string[]) =>
    parseHistorico([...CABECALHO, "Disciplinas Matriculadas - 2026/2", "Código Disciplina Turma Situação", ...linhas]).matriculadas;

  it.each([
    ["MEC64B Mecânica Dos Sólidos 1 EM41 Aprovado Por Nota/Frequência", "MEC64B", "Mecânica Dos Sólidos 1", "EM41"],
    ["MEC64E Termodinâmica 1 EMRE Aprovado Por Nota/Frequência", "MEC64E", "Termodinâmica 1", "EMRE"],
    ["GE45G Gestão Empresarial 5G Aprovado Por Nota/Frequência", "GE45G", "Gestão Empresarial", "5G"],
    ["LCCO1A Introdução À Lógica DPCOM1A Reprovado Por Nota", "LCCO1A", "Introdução À Lógica", "DPCOM1A"],
    ["INTEECO00H Introdução À Engenharia Econômica EM61 Cursando", "INTEECO00H", "Introdução À Engenharia Econômica", "EM61"],
    ["IME Introdução À Microeletrônica ET71 Cancelado", "IME", "Introdução À Microeletrônica", "ET71"],
    ["A5CTC Controle Contínuo A52 Matriculado", "A5CTC", "Controle Contínuo", "A52"],
    ["MAT74A Didática Da Matemática S83", "MAT74A", "Didática Da Matemática", "S83"],
    ["MAT131 Cálculo 1 MC21", "MAT131", "Cálculo 1", "MC21"],
  ])("lê %s", (linha, codigo, nome, turma) => {
    expect(ler(linha)).toMatchObject([{ codigo, nome, turma, semestre: "2026-2" }]);
  });

  it("não lê rodapé, endereço nem cabeçalho de página como matéria", () => {
    expect(
      ler(
        "https://sistemas2.utfpr.edu.br/dpls/sistema/aluno10/mpmenu.inicio 29/12/26, 8:59 PM",
        "Page 4 of 6",
        "Ministério da Educação",
        "Turno: Diurno (M/T) Matriz: 172 - Matriz 3 Situação: Regular",
      ),
    ).toEqual([]);
  });
});

describe("código pela posição na linha", () => {
  const perfil = parseHistorico([
    ...CABECALHO,
    "Disciplinas Obrigatórias Cursadas",
    "Aprovado Por Nota/Frequência",
    "1 COE Comunicação Oral E Escrita ET12 R 2 30 0 9,0 88,2 1 2024",
    "Estudante Dispensado De Realização Do Enade",
    "1 Enade Ingressantes R 0 0 0 0 1 2024",
    "2 0 0 0 0 2 2023 Enade - Dispensado - Inep",
    "Física, Medidas E Aprovado Por Nota/Frequência",
    "1 FME ET11 R 4 60 0 6,3 100,0 1 2024",
    "Aprovado Por Nota/Frequência",
    "3 LGP Lógica De Programação R 4 60 0 9,0 93,6 2 2024",
    "Reprovado Por Nota",
    "2 E1COE Comunicação E11 R 2 30 0 9,0 88,2 1 2025",
    "Disciplinas Optativas Cursadas",
    "Aprovado Por Nota/Frequência",
    "7 PROJETOS00H Gestão De Projetos CC71 S 2 30 0 9,0 88,2 1 2026",
    "Disciplinas Obrigatórias Faltantes",
    "5 SCS Sensores E Condicionamento De Sinais",
    "10 EL101 Estágio Curricular Supervisionado",
    "Dependências",
    "GAL Geometria Analítica E Álgebra Linear",
  ]);

  it("aceita três letras, um dígito no meio e códigos longos", () => {
    expect(perfil.cursadas.map((c) => [c.codigo, c.situacao, c.cht])).toEqual([
      ["COE", "aprovado", 30],
      ["FME", "aprovado", 60],
      ["LGP", "aprovado", 60],
      ["E1COE", "reprovado", 30],
      ["PROJETOS00H", "aprovado", 30],
    ]);
  });

  it("não avisa sobre o ENADE dispensado, que não tem código", () => {
    expect(perfil.avisos.filter((a) => /código/.test(a))).toEqual([]);
  });

  it("lê as faltantes e as dependências do mesmo jeito", () => {
    expect(perfil.obrigatoriasFaltantes.map((f) => [f.periodo, f.codigo])).toEqual([[5, "SCS"], [10, "EL101"]]);
    expect(perfil.dependencias.map((d) => d.codigo)).toEqual(["GAL"]);
  });

  it("não toma a turma pelo código quando ele saiu em outra linha", () => {
    const p = parseHistorico([
      ...CABECALHO,
      "Disciplinas Obrigatórias Cursadas",
      "MAT131",
      "3 ET31 R 4 60 0 9,0 93,6 2 2024",
      "Aprovado Por Nota/Frequência",
    ]);
    expect(p.cursadas.map((c) => c.codigo)).toEqual(["MAT131"]);
  });
});

describe("resumo das optativas", () => {
  it("lê o conjunto de dois dígitos, que só Toledo usa", () => {
    const { resumoConjuntos } = parseHistorico([
      "Aluno: 0000000 - ALUNO FICTÍCIO Identidade-UF: 0-PR",
      "Curso: 20 - Eng. Computação Período: 6",
      "Turno: Integral Matriz: 55 - Matriz 55 Situação: Regular",
      "Resumo Optativas (Carga horária total)",
      "Optativa Nome do Conjunto Período inicial Período final CHS CH Obrigatória CH Cursada e Aprovada CH Faltante CH Validada",
      "61 Optativas Profissionalizantes 5 10 12 165 90 75 0",
      "62 Optativas Humanidades 2 9 6 90 45 45 0",
      "Detalhes das Optativas Cursadas e Aprovadas",
    ]);
    expect(resumoConjuntos.map((r) => [r.conjunto, r.chObrigatoria, r.chCursadaAprovada])).toEqual([
      ["61", 165, 90],
      ["62", 90, 45],
    ]);
  });
});
