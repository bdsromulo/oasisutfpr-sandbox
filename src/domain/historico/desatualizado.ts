// Histórico desatualizado (TASK-124).
//
// O histórico muda em dois momentos do semestre. Um é quando a coordenação fecha os
// diários e as notas entram. O outro é quando a matrícula termina, com a fase de inclusão.
// As datas variam por câmpus e ficam em `data/calendario-academico.json`, tiradas dos
// calendários oficiais. A cada virada de semestre o arquivo ganha as datas novas, e
// `tests/historico-desatualizado.test.ts` falha se elas faltarem.
//
// Todas as datas aqui são "AAAA-MM-DD", que se comparam como texto.
import calendarioJson from "../../../data/calendario-academico.json";
import type { PerfilAluno } from "../tipos";

interface DatasDoSemestre {
  /** último dia da inclusão, a fase que fecha a matrícula */
  inclusaoAte?: string;
  inicioDasAulas?: string;
  /** último dia da coordenação para processar os diários */
  diariosAte?: string;
}

const SEMESTRES = (
  calendarioJson as {
    semestres: Record<string, { padrao: DatasDoSemestre; campus?: Record<string, DatasDoSemestre> }>;
  }
).semestres;

export interface Marco {
  /** estável, porque o adiamento fica guardado por ele */
  id: string;
  tipo: "matricula" | "fim";
  semestre: string;
  /** primeiro dia em que um histórico emitido já traz a mudança */
  emDiaDesde: string;
  avisarDesde: string;
}

export interface HistoricoDesatualizado {
  marco: Marco;
  /** nula quando o perfil guardado não diz de quando é */
  data: string | null;
  origem: "emissao" | "importacao" | "semestre";
}

const DIAS_DE_ADIAMENTO = 15;

function somarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Dia de hoje no fuso do aparelho. `toISOString` viraria o dia às 21h de Brasília. */
export function diaLocal(agora = new Date()): string {
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

/** Marcos do câmpus em ordem. Câmpus desconhecido usa as datas comuns. */
export function marcosDoCampus(campus: string | null): Marco[] {
  return Object.entries(SEMESTRES)
    .flatMap(([semestre, { padrao, campus: porCampus }]) => {
      const datas = { ...padrao, ...(campus ? porCampus?.[campus] : undefined) };
      const marcos: Marco[] = [];
      if (datas.inicioDasAulas) {
        marcos.push({
          id: `matricula-${semestre}`,
          tipo: "matricula",
          semestre,
          // O cronograma de matrícula sai perto do semestre. Até lá vale o início das aulas.
          emDiaDesde: datas.inclusaoAte ? somarDias(datas.inclusaoAte, 1) : datas.inicioDasAulas,
          avisarDesde: datas.inicioDasAulas,
        });
      }
      if (datas.diariosAte) {
        const dia = somarDias(datas.diariosAte, 1);
        marcos.push({ id: `fim-${semestre}`, tipo: "fim", semestre, emDiaDesde: dia, avisarDesde: dia });
      }
      return marcos;
    })
    .sort((a, b) => a.avisarDesde.localeCompare(b.avisarDesde));
}

/** "10/12/2026 14:03" vira "2026-12-10". */
export function dataDaEmissao(texto: string | null | undefined): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(texto?.trim() ?? "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** Diz se o histórico é anterior ao último marco do câmpus. Nulo quando está em dia. */
export function historicoDesatualizado(
  perfil: Pick<PerfilAluno, "dataEmissao" | "importadoEm" | "matriculadas">,
  campus: string | null,
  hoje: string,
): HistoricoDesatualizado | null {
  const passados = marcosDoCampus(campus).filter((m) => m.avisarDesde <= hoje);
  const ultimo = passados.at(-1);
  if (!ultimo) return null;

  const emissao = dataDaEmissao(perfil.dataEmissao);
  const data = emissao ?? perfil.importadoEm ?? null;
  if (data) {
    return data < ultimo.emDiaDesde ? { marco: ultimo, data, origem: emissao ? "emissao" : "importacao" } : null;
  }

  // Perfil antigo sem data nenhuma. Matéria em curso num semestre que já fechou basta.
  const emCurso = new Set(perfil.matriculadas.map((m) => m.semestre));
  const fim = passados.filter((m) => m.tipo === "fim" && emCurso.has(m.semestre)).at(-1);
  return fim ? { marco: fim, data: null, origem: "semestre" } : null;
}

/** "Continuar mesmo assim" vale para o marco, e só por alguns dias. */
export interface Adiamento {
  marco: string;
  ate: string;
}

export function adiar(marco: Marco, hoje: string): Adiamento {
  return { marco: marco.id, ate: somarDias(hoje, DIAS_DE_ADIAMENTO) };
}

export function lerAdiamento(texto: string | null): Adiamento | null {
  try {
    const a = JSON.parse(texto ?? "null");
    return typeof a?.marco === "string" && typeof a?.ate === "string" ? { marco: a.marco, ate: a.ate } : null;
  } catch {
    return null;
  }
}

export function estaAdiado(adiamento: Adiamento | null, marco: Marco, hoje: string): boolean {
  return adiamento?.marco === marco.id && hoje < adiamento.ate;
}
