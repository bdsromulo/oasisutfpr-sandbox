import { describe, expect, it } from "vitest";
import { CURSOS } from "../src/domain/dadosCurso";
import { avaliacaoAberta } from "../src/domain/reviews/config";
import { CURSOS_COM_AVALIACAO } from "../src/domain/reviews/indiceGlobal";

describe("avaliações em todos os cursos", () => {
  it("todo curso com matriz abre a avaliação, sem lista mantida à mão", () => {
    const fechados = CURSOS.filter((c) => !avaliacaoAberta(c.matriz.matriz)).map((c) => c.id);
    expect(fechados).toEqual([]);
    expect(CURSOS_COM_AVALIACAO.map((c) => c.id)).toEqual(CURSOS.map((c) => c.id));
  });

  it("não abre sem matriz nem para matriz fora do catálogo", () => {
    for (const matriz of [null, undefined, 0, 99999]) expect(avaliacaoAberta(matriz)).toBe(false);
  });
});
