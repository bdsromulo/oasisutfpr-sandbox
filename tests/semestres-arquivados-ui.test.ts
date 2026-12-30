// Tela dos semestres arquivados (TASK-115). É só consulta, e estes testes guardam isso.
import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { dadosDoCurso } from "../src/domain/dadosCurso";
import { prepararOferta, rotuloDoEnquadramento } from "../src/domain/ofertas/arquivadas";
import { SidebarNavegacao } from "../src/ui/SidebarNavegacao";
import { telaDoReporte } from "../src/ui/feedback/abrirReporte";
import { LinhaTurma } from "../src/ui/telas/LinhaTurma";
import { ListaArquivada, SemTurmasNoSemestre } from "../src/ui/telas/SemestresArquivados";

const nada = () => undefined;
const html = (el: ReactElement) => renderToStaticMarkup(el);
const oferta = (campus: string, semestre: string, codigo: string) =>
  prepararOferta(JSON.parse(readFileSync(`public/turmas-arquivadas/${campus}/${semestre}/${codigo}.json`, "utf8")), campus);
const bsi2018 = oferta("curitiba", "2018-1", "236");

describe("lista de um semestre arquivado", () => {
  it("lê os códigos antigos pela matriz do curso", () => {
    const tela = html(createElement(ListaArquivada, { busca: "", onBuscar: nada, oferta: bsi2018, curso: dadosDoCurso("bsi-806") }));
    expect(tela).toContain(`${bsi2018.disciplinas.length} matérias`);
    expect(tela).toContain("equivale a");
    expect(tela).toContain("fora da matriz 806");
    expect(html(createElement(ListaArquivada, { busca: "", onBuscar: nada, oferta: bsi2018, curso: dadosDoCurso("bsi-981") }))).toContain("mesmo nome de");
  });

  it("a busca acha a matéria antiga pelo código de hoje", () => {
    const tela = html(
      createElement(ListaArquivada, { busca: "ICSB41", onBuscar: nada, oferta: bsi2018, curso: dadosDoCurso("bsi-981") }),
    );
    expect(tela).toContain("1 matéria");
    expect(tela).toContain("CSB41");
  });

  it("sem matriz não fala de matriz, categoria nem período", () => {
    const tela = html(createElement(ListaArquivada, { busca: "", onBuscar: nada, oferta: oferta("curitiba", "2019-2", "39"), curso: null }));
    expect(tela).toMatch(/\d+ matérias/);
    expect(tela).not.toMatch(/matriz|equivale|mesmo nome|º período|obrigatória/i);
  });

  it("não oferece adicionar, espiar nem ficha", () => {
    const tela = html(createElement(ListaArquivada, { busca: "", onBuscar: nada, oferta: bsi2018, curso: dadosDoCurso("bsi-981") }));
    expect(tela).not.toMatch(/adicionar|remover|Espiar|Ver ficha|minha grade|checkbox/i);
  });
});

describe("linha da turma", () => {
  const d = bsi2018.disciplinas.find((x) => x.turmas[0].horarios.length > 0)!;
  const linha = (extra: object) =>
    html(createElement(LinhaTurma, { disciplina: d, turma: d.turmas[0], marcada: false, ...extra }));

  it("sem onAlternar é só leitura, e com ele continua como era", () => {
    expect(linha({})).toContain(d.turmas[0].codigo);
    expect(linha({})).not.toMatch(/<button|<input|cursor-pointer/);
    const editavel = linha({ onAlternar: nada, onPreview: nada });
    expect(editavel).toContain("adicionar");
    expect(editavel).toContain('type="checkbox"');
  });
});

describe("curso sem turma no semestre", () => {
  const semestres = ["2018-1", "2025-1"];
  const cartao = (doCurso: string[]) =>
    html(
      createElement(SemTurmasNoSemestre, {
        curso: { codigo: "406", nome: "Engenharia de Produção", atual: true, semestres: doCurso },
        semestre: "2018-1", semestres, onVer: nada,
      }),
    );
  it("leva ao semestre mais perto, ou diz que não há nenhum", () => {
    expect(cartao(["2022-1", "2025-1"])).toMatch(/não abriu turma em 2018\.1.*Ver 2022\.1/s);
    expect(cartao([])).toContain("não abriu turma de 2018.1 a 2025.1");
    expect(cartao([])).not.toContain("<button");
  });
});

describe("em volta da tela", () => {
  it("os rótulos da fonte viram palavras curtas", () => {
    expect(rotuloDoEnquadramento("C - Remota.")).toBe("aula remota");
    expect(rotuloDoEnquadramento("EaD")).toBe("a distância");
    expect(rotuloDoEnquadramento("Turma híbrida, com atividades desenvolvidas de forma mista entre remoto e presencial conforme Resolução 123/2021-COGEP.")).toBe("turma híbrida");
    expect(rotuloDoEnquadramento("Presencial")).toBeNull();
    expect(rotuloDoEnquadramento("")).toBeNull();
  });

  it("a navegação tem o item, livre mesmo sem histórico", () => {
    const nav = html(
      createElement(SidebarNavegacao, { abaAtiva: "arquivados", onSelecionarAba: nada, temPerfil: false, qtdTurmasSelecao: 0 }),
    );
    expect(nav).toContain("Semestres arquivados");
    expect(nav).toMatch(/aria-current="page"[^>]*>(?:(?!<\/button>).)*Semestres arquivados/s);
  });

  it("o reporte diz o semestre consultado, e não o do Planejamento", () => {
    const tela = telaDoReporte({
      guia: null, dentroDaPlataforma: true, comoUsar: false, sobre: false, gestaoInformacao: false,
      aba: "arquivados", secaoSituacao: "painel", secaoPlanejamento: "cursar", semestre: "2027.1", semestreArquivado: "2019.2",
    });
    expect(tela.selecao).toEqual({ Tela: "Semestres arquivados", Semestre: "2019.2" });
  });

  it("a tela não recebe seleção nem perfil, e nada dela entra nas ofertas do curso", () => {
    const fontes = ["src/ui/telas/SemestresArquivados.tsx", "src/domain/ofertas/arquivadas.ts"].map((f) => readFileSync(f, "utf8"));
    for (const f of fontes) {
      const codigo = f.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
      expect(codigo).not.toMatch(/setSelecao|SelecaoTurma|PerfilAluno|localStorage|\.ofertas\b/);
    }
  });
});
