import { formatarSemestre } from "../domain/semestres";

export { nomeLegivel } from "../domain/nomeLegivel";

const LISTA = new Intl.ListFormat("pt-BR", { type: "conjunction" });

/** `["2025-1", "2026-1"]` vira "2025.1 e 2026.1". */
export function listarSemestres(semestres: string[]): string {
  return LISTA.format(semestres.map(formatarSemestre));
}
