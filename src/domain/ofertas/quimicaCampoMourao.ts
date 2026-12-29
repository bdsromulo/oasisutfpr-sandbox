import oferta20262Json from "../../../data/ofertas/campo-mourao/2026-2/54.json";
import oferta20261Json from "../../../data/ofertas/campo-mourao/2026-1/54.json";
import oferta20252Json from "../../../data/ofertas/campo-mourao/2025-2/54.json";
import type { OfertaSemestre } from "../tipos";

/**
 * Ofertas de Engenharia Química de Campo Mourão (89), num chunk próprio. Vêm das Turmas Abertas do
 * Portal coletadas para o câmpus inteiro (TASK-80 e TASK-96).
 */
export const OFERTAS_QUIMICA_CM: Record<string, OfertaSemestre> = {
  "2026-2": oferta20262Json as unknown as OfertaSemestre,
  "2026-1": oferta20261Json as unknown as OfertaSemestre,
  "2025-2": oferta20252Json as unknown as OfertaSemestre,
};
