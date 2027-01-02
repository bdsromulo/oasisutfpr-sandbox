import { describe, expect, it } from "vitest";
import { respiroDoMenu, secaoAVista } from "../src/ui/telas/NavegacaoSecoes";

describe("respiro abaixo do menu fixo", () => {
  it("no computador, com a barra numa linha, fica como sempre foi", () => expect(respiroDoMenu(8, 56)).toBe(88));
  it("no celular, com a barra em três linhas, deixa o título à vista", () => expect(respiroDoMenu(8, 130)).toBe(150));
  it("no aplicativo, soma a barra do topo", () => expect(respiroDoMenu(64, 130)).toBe(206));
});

describe("seção marcada no menu", () => {
  const ids = ["a", "b", "c"];
  const muda = (id: string, isIntersecting: boolean) => ({ target: { id }, isIntersecting });

  it("quando a de cima sai, marca a que já estava à vista", () => {
    const aVista = new Set<string>();
    expect(secaoAVista(ids, aVista, [muda("a", true), muda("b", true)])).toBe("a");
    expect(secaoAVista(ids, aVista, [muda("a", false)])).toBe("b");
  });
  it("sem nenhuma à vista, não troca a marca", () => {
    expect(secaoAVista(ids, new Set(["a"]), [muda("a", false)])).toBeUndefined();
  });
});
