import oferta20262Json from "../../../data/ofertas/curitiba/2026-2/253.json";
import oferta20261Json from "../../../data/ofertas/curitiba/2026-1/253.json";
import oferta20252Json from "../../../data/ofertas/curitiba/2025-2/253.json";
import type { OfertaSemestre } from "../tipos";

/**
 * Ofertas de Engenharia Mecânica (985), num chunk próprio. Vêm das Turmas Abertas do
 * Portal coletadas para o câmpus inteiro (TASK-80 e TASK-96).
 */
export const OFERTAS_MECANICA: Record<string, OfertaSemestre> = {
  "2026-2": oferta20262Json as unknown as OfertaSemestre,
  "2026-1": oferta20261Json as unknown as OfertaSemestre,
  "2025-2": oferta20252Json as unknown as OfertaSemestre,
};
