import oferta20262Json from "../../../data/design/turmas/2026-2.json";
import oferta20261Json from "../../../data/design/turmas/2026-1.json";
import type { OfertaSemestre } from "../tipos";

/**
 * Ofertas do Bacharelado em Design (976), num chunk próprio. Só baixa quando
 * alguém usa o curso. Ver `carregarOfertasDoCurso`.
 *
 * 2026-2 vem do PDF oficial de Turmas Abertas e 2026-1 do backup do Grade na
 * Hora. Não há 2025-2: o backup daquele semestre não existe para o curso 213.
 * As duas paridades estão presentes, que é o que o Simulador precisa.
 */
export const OFERTAS_DESIGN: Record<string, OfertaSemestre> = {
  "2026-2": oferta20262Json as unknown as OfertaSemestre,
  "2026-1": oferta20261Json as unknown as OfertaSemestre,
};
