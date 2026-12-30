import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CURSOS } from "../src/domain/dadosCurso";
import { MATRIZES_ATENDIDAS, TOTAL_ATENDIDO } from "../src/domain/matrizesAtendidas";
import { TelaSobre } from "../src/ui/telas/TelaSobre";
import { renderToStaticMarkup } from "react-dom/server";

const fonte = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");

const sobre = () =>
  renderToStaticMarkup(TelaSobre({ onAbrirGestaoInformacao: () => undefined }));

describe("os textos citam todas as matrizes atendidas", () => {
  it("a lista pública tem as mesmas matrizes que o app abre", () => {
    const publicas = MATRIZES_ATENDIDAS.flatMap((c) => c.cursos.flatMap((x) => x.matrizes));
    expect([...publicas].sort()).toEqual(CURSOS.map((c) => c.matriz.matriz).sort());
    expect(TOTAL_ATENDIDO.matrizes).toBe(publicas.length);
  });

  it("o README traz cada câmpus com os seus cursos e a contagem certa", () => {
    const readme = fonte("README.md").replace(/\r\n/g, "\n");
    expect(readme).toContain(
      `Hoje cobre ${TOTAL_ATENDIDO.matrizes}\nmatrizes de ${TOTAL_ATENDIDO.cursos} cursos em ${TOTAL_ATENDIDO.campus} câmpus`,
    );
    for (const c of MATRIZES_ATENDIDAS) {
      const linha = readme.split("\n").find((l) => l.startsWith(`| ${c.campus} |`));
      const itens = c.cursos.map((x) => `${x.nome} (${x.matrizes.join(" e ")})`);
      expect(linha).toBe(`| ${c.campus} | ${itens.join(", ")} |`);
    }
  });

  it("Como usar e Gestão da Informação tiram a contagem da lista", () => {
    for (const tela of ["TelaComoUsar", "TelaGestaoInformacao"]) {
      expect(fonte(`src/ui/telas/${tela}.tsx`)).toContain("TOTAL_ATENDIDO.matrizes");
    }
  });
});

describe("roadmap do Sobre no lançamento", () => {
  it("dá como entregue o que saiu do plano em dezembro de 2026", () => {
    const html = sobre();
    for (const t of ["Turmas de todos os cursos dos 13 câmpus", "Envio de curso pelo site", "Turma de outro curso na grade", "Componentes que aguardam registro", "Leitura de histórico sem texto"]) {
      const marco = html.slice(html.indexOf("<li", html.lastIndexOf("<li", html.indexOf(t))), html.indexOf(t));
      expect(html, t).toContain(t);
      expect(marco, t).not.toContain("Planejado");
    }
    for (const antigo of ["Todas as Turmas Abertas do Câmpus Curitiba", "Componentes cumpridos fora do histórico"]) expect(html).not.toContain(antigo);
  });

  it("não deixa nada marcado como em teste", () => {
    expect(sobre()).not.toContain("Em teste no beta");
    expect(sobre()).not.toContain("Design e redesign no site oficial");
  });

  it("dá a prévia de grade do Simulador como entregue", () => {
    expect(sobre()).toContain("Prévia da grade no Simulador");
    expect(sobre()).not.toContain("Grade e professores no Simulador");
  });

  it("mantém a escolha de professor no Simulador como planejada", () => {
    expect(sobre()).toContain("Escolher o professor no Simulador");
  });
});

describe("textos sem marca de formatação solta", () => {
  it("nenhuma tela mostra asteriscos de negrito", () => {
    const pasta = new URL("../src/ui/", import.meta.url);
    const soltos = readdirSync(pasta, { recursive: true, encoding: "utf8" })
      .filter((a) => a.endsWith(".tsx"))
      .filter((a) => {
        const semComentarios = readFileSync(new URL(a.replaceAll("\\", "/"), pasta), "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/^\s*\/\/.*$/gm, "");
        return /\*\*[^*\n]*[A-Za-zÀ-ú][^*\n]*\*\*/.test(semComentarios);
      });
    expect(soltos).toEqual([]);
  });
});
