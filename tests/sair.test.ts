// Botão de sair (TASK-121): sair guarda os dados, apagar pede confirmação e cancelar não muda nada.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PainelMenuMobile } from "../src/ui/MenuMobile";
import { ModalSair, TelaSaida } from "../src/ui/telas/Sair";

const nada = () => undefined;
const app = readFileSync(new URL("../src/ui/App.tsx", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const corpo = (nome: string) => app.split(`function ${nome}() {`)[1].split("\n  }")[0];
const modal = (props: Partial<Parameters<typeof ModalSair>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(ModalSair, {
      aberto: true, jaSaiu: false, temHistorico: true, privado: false,
      onSair: nada, onApagar: nada, onFechar: nada, ...props,
    }),
  );

describe("janela de sair", () => {
  it("oferece sair, sair apagando e cancelar", () => {
    const html = modal();
    expect(html.match(/<button/g)).toHaveLength(3);
    for (const t of [">Sair<", "Sair e apagar tudo", "Cancelar", "Não tem como desfazer"]) expect(html).toContain(t);
    expect(modal({ aberto: false })).toBe("");
  });

  it("para quem já saiu só resta apagar ou cancelar", () => {
    const html = modal({ jaSaiu: true });
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain("Apagar tudo?");
  });

  it("não fala de histórico a quem não importou e avisa sobre o modo privado", () => {
    expect(modal({ temHistorico: false, privado: true })).not.toMatch(/histórico/i);
    expect(modal({ privado: true })).toContain("some quando você fechar a aba");
    expect(modal()).not.toContain("modo privado");
  });
});

describe("sair no App", () => {
  it("sair não apaga dado guardado e esquece a conta do Google", () => {
    expect(corpo("handleSair")).not.toMatch(/clear\(|removeItem|handleLimparDados|zerarSessao|setPerfil/);
    expect(corpo("handleSair")).toContain("esquecerConta()");
  });

  it("apagar usa a mesma limpeza das Configurações", () => {
    expect(corpo("handleSairApagando")).toContain("handleLimparDados()");
    expect(corpo("handleLimparDados")).toContain("setSaiu(false)");
  });

  it("quem saiu vê a tela de saída antes do check-in", () => {
    const saida = app.indexOf("temSessao && saiu ? (");
    expect(saida).toBeGreaterThan(0);
    expect(app.indexOf("!temSessao ? (")).toBeGreaterThan(saida);
    expect(renderToStaticMarkup(createElement(TelaSaida, { onContinuar: nada, onApagar: nada }))).toContain(
      "Continuar de onde parei",
    );
  });

  it("o menu do celular só mostra Sair dentro da plataforma", () => {
    const menu = (dentro: boolean) =>
      renderToStaticMarkup(
        createElement(PainelMenuMobile, {
          aberto: true, onFechar: nada, temaAtivo: "claro", onMudarTema: nada, mostrarConfiguracoes: dentro,
          onAbrirConfiguracoes: nada, onSair: nada, onAbrirComoUsar: nada, onAbrirSobre: nada,
        }),
      );
    expect(menu(true)).toContain(">Sair<");
    expect(menu(false)).not.toContain(">Sair<");
  });
});
