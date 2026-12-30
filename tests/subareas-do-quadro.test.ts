import { describe, expect, it } from "vitest";
import "./comOfertas";
import { dadosDaEscolha } from "../src/domain/dadosCurso";
import { montarPainel, progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import { comSubareasDoQuadro } from "../src/domain/motor/subareasDoQuadro";
import type { PerfilAluno } from "../src/domain/tipos";

// Aluno fictício da 179 com horas de Humanidades. O Portal só imprime a linha 1038.
const { matriz, ofertas } = dadosDaEscolha("cornelio-procopio-49", "179")!;
const da = (conjunto: number, n: number) => matriz.disciplinas.filter((d) => d.conjunto === conjunto).slice(0, n);

function perfilCom(disciplinas: typeof matriz.disciplinas): PerfilAluno {
  const horas = disciplinas.reduce((t, d) => t + d.horas.total, 0);
  const zero = { aprovada: 0, faltante: 0, cursada: 0, aprovadaTotal: 0 };
  return {
    nome: "ALUNO FICTÍCIO", matricula: "0000000", curso: "49 - Eng. Controle/Automa", matriz: 179, periodo: 6,
    coefAbsoluto: null, coefNormalizado: null, ingresso: "1/2024", matriculadas: [], obrigatoriasFaltantes: [],
    dependencias: [], eletivas: null, extensao: null, avisos: [],
    cursadas: disciplinas.map((d) => ({ codigo: d.codigo, nome: d.nome, cht: d.horas.total, situacao: "aprovado", origem: "optativa" })),
    aprovadas: new Set(disciplinas.map((d) => d.codigo)),
    resumoConjuntos: [
      { conjunto: "1038", nome: "Humanidades", chObrigatoria: 120, chCursadaAprovada: horas, chFaltante: 120 - horas, chValidada: 0 },
      { conjunto: "1041", nome: "Específico", chObrigatoria: 240, chCursadaAprovada: 0, chFaltante: 240, chValidada: 0 },
    ],
    resumoGeral: { obrigatorias: { total: 2970, ...zero }, optativas: { total: 360, ...zero }, eletivas: { total: 0, ...zero } },
  } as unknown as PerfilAluno;
}
const grupos = (p: PerfilAluno) =>
  Object.fromEntries(montarPainel(p, matriz).opcoes!.grupos.map((g) => [g.conjunto, `${g.cumprido}/${g.exigido}`]));

describe("subáreas cobradas uma a uma", () => {
  it("conta 60h por área, e não 120h de uma só", () => {
    const p = comSubareasDoQuadro(perfilCom(da(1039, 4)), matriz)!;
    expect(grupos(p)).toEqual({ "1039": "60/60", "1040": "0/60", "1041": "0/240" });
    expect(progressoGlobalDoCurso(p, matriz).cumprido).toBe(60);
  });

  it("fecha as duas áreas com 60h em cada", () => {
    const p = comSubareasDoQuadro(perfilCom([...da(1039, 2), ...da(1040, 2)]), matriz)!;
    expect(grupos(p)).toEqual({ "1039": "60/60", "1040": "60/60", "1041": "0/240" });
  });

  it("o simulador planeja só a área que falta", () => {
    const p = comSubareasDoQuadro(perfilCom(da(1039, 4)), matriz)!;
    const plano = simularFormatura(p, matriz, Object.values(ofertas), { ritmo: 6, semestreInicial: "2027-1", horizonte: 24 });
    const conjuntos = plano.semestres
      .flatMap((s) => s.disciplinas)
      .map((d) => matriz.disciplinas.find((x) => x.codigo === d.codigo)?.conjunto);
    expect(conjuntos).toContain(1040);
    expect(conjuntos).not.toContain(1039);
  });

  it("respeita o total do Portal quando a matéria não casa com a matriz", () => {
    const base = perfilCom(da(1039, 1));
    const linha = (cursada: number, validada: number) => ({
      ...base,
      resumoConjuntos: base.resumoConjuntos.map((r) =>
        r.conjunto === "1038" ? { ...r, chCursadaAprovada: cursada, chFaltante: 120 - cursada, chValidada: validada } : r,
      ),
    });
    // 30h conhecidas em Ciências Humanas e 60h sem matéria reconhecida.
    expect(grupos(comSubareasDoQuadro(linha(90, 0), matriz)!)).toMatchObject({ "1039": "60/60", "1040": "30/60" });
    expect(grupos(comSubareasDoQuadro(linha(120, 120), matriz)!)).toMatchObject({ "1039": "60/60", "1040": "60/60" });
  });

  it("não mexe no perfil que já traz a linha da área, nem no que não traz a do pai", () => {
    const completo = comSubareasDoQuadro(perfilCom(da(1039, 1)), matriz)!;
    expect(comSubareasDoQuadro(completo, matriz)).toBe(completo);
    const vazio = { ...perfilCom([]), resumoConjuntos: [] };
    expect(comSubareasDoQuadro(vazio, matriz)).toBe(vazio);
  });
});
