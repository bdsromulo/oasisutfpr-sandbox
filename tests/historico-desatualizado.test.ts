// Aviso de histórico desatualizado (TASK-124). Alunos inventados.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import calendario from "../data/calendario-academico.json";
import { CAMPI } from "../src/domain/catalogo";
import {
  adiar,
  dataDaEmissao,
  diaLocal,
  estaAdiado,
  historicoDesatualizado,
  lerAdiamento,
  marcosDoCampus,
} from "../src/domain/historico/desatualizado";
import { parseHistorico } from "../src/domain/historico/parser";
import { SEMESTRE_CORRENTE, SEMESTRE_PLANEJAMENTO } from "../src/domain/semestres";
import { AvisoHistoricoDesatualizado, textoDoAviso } from "../src/ui/historico/AvisoHistoricoDesatualizado";
import { ModalComoGerarHistorico } from "../src/ui/telas/ModalComoGerarHistorico";

const emitido = (dataEmissao: string) => ({ dataEmissao, matriculadas: [] });
const marcoDe = (dia: string, hoje: string, campus: string | null = "curitiba") =>
  historicoDesatualizado(emitido(dia), campus, hoje)?.marco.id ?? null;

describe("calendário acadêmico", () => {
  it("cobre o semestre em curso e o próximo, que mudam a cada virada", () => {
    // Falhou na virada? Acrescente as datas novas em data/calendario-academico.json.
    const semestres = calendario.semestres as Record<string, { padrao: Record<string, string> }>;
    expect(semestres[SEMESTRE_CORRENTE]?.padrao.diariosAte).toBeTruthy();
    expect(semestres[SEMESTRE_PLANEJAMENTO]?.padrao.inicioDasAulas).toBeTruthy();
    expect(semestres[SEMESTRE_PLANEJAMENTO]?.padrao.diariosAte).toBeTruthy();
  });

  it("só cita câmpus que existem no catálogo", () => {
    const ids = CAMPI.map((c) => c.id);
    for (const s of Object.values(calendario.semestres)) {
      for (const campus of Object.keys("campus" in s ? s.campus : {})) expect(ids).toContain(campus);
    }
  });

  it.each(CAMPI.map((c) => c.id))("%s tem os marcos em ordem", (campus) => {
    const marcos = marcosDoCampus(campus);
    expect(marcos.length).toBeGreaterThanOrEqual(3);
    for (const [i, m] of marcos.entries()) {
      expect(m.emDiaDesde).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(m.emDiaDesde <= m.avisarDesde).toBe(true);
      if (i > 0) expect(m.emDiaDesde > marcos[i - 1].avisarDesde).toBe(true);
    }
  });
});

describe("quando o histórico está desatualizado", () => {
  it.each([
    ["antes de os diários fecharem ninguém é avisado", "10/11/2026", "2026-12-23", null],
    ["semestre fechado e histórico de novembro", "10/11/2026", "2026-12-24", "fim-2026-2"],
    ["emitido no último dia dos diários ainda pode estar incompleto", "23/12/2026 10:00:00", "2027-01-10", "fim-2026-2"],
    ["emitido depois do fechamento está em dia", "24/12/2026", "2027-01-10", null],
    ["a matrícula só avisa quando as aulas começam", "10/01/2027", "2027-03-07", null],
    ["aulas começaram e o histórico é de antes da matrícula", "10/01/2027", "2027-03-08", "matricula-2027-1"],
    ["emitido depois da inclusão está em dia", "06/03/2027", "2027-03-20", null],
    ["quem pulou o fim do semestre recebe só o aviso mais novo", "10/11/2026", "2027-03-20", "matricula-2027-1"],
    ["fim do primeiro semestre de 2027", "20/03/2027", "2027-07-11", "fim-2027-1"],
  ])("%s", (_, dia, hoje, marco) => {
    expect(marcoDe(dia, hoje)).toBe(marco);
  });

  it("respeita as datas de cada câmpus", () => {
    // A inclusão acaba no dia 5 em Curitiba e no dia 7 em Londrina.
    expect(marcoDe("06/03/2027", "2027-03-15", "curitiba")).toBeNull();
    expect(marcoDe("06/03/2027", "2027-03-15", "londrina")).toBe("matricula-2027-1");
    // As aulas começam no dia 8 em Curitiba e no dia 9 nos outros.
    expect(marcoDe("10/01/2027", "2027-03-08", "londrina")).toBeNull();
    expect(marcoDe("10/01/2027", "2027-03-09", null)).toBe("matricula-2027-1");
  });

  it("sem emissão usa a data de importação e depois o semestre das matérias em curso", () => {
    const emCurso = (semestre: string) => [{ semestre }] as never;
    expect(historicoDesatualizado({ importadoEm: "2026-11-10", matriculadas: [] }, "curitiba", "2027-01-01")?.origem).toBe("importacao");
    expect(historicoDesatualizado({ importadoEm: "2027-01-01", matriculadas: [] }, "curitiba", "2027-01-01")).toBeNull();
    expect(historicoDesatualizado({ matriculadas: emCurso("2026-2") }, "curitiba", "2027-01-01")?.marco.id).toBe("fim-2026-2");
    expect(historicoDesatualizado({ matriculadas: [] }, "curitiba", "2027-01-01")).toBeNull();
  });

  it("lê o carimbo que o Portal põe no fim do documento", () => {
    const p = parseHistorico(["Documento foi gerado eletronicamente em: 10/11/2026 14:03:22"]);
    expect(dataDaEmissao(p.dataEmissao)).toBe("2026-11-10");
    expect(dataDaEmissao("21 de maio")).toBeNull();
  });

  it("usa o dia do aparelho, e não o de Londres", () => {
    expect(diaLocal(new Date(2026, 11, 23, 23, 30))).toBe("2026-12-23");
  });
});

describe("continuar mesmo assim", () => {
  const [fim, matricula] = marcosDoCampus("curitiba");

  it("adia quinze dias e só aquele marco", () => {
    const a = adiar(fim, "2027-01-01");
    expect(estaAdiado(a, fim, "2027-01-15")).toBe(true);
    expect(estaAdiado(a, fim, "2027-01-16")).toBe(false);
    expect(estaAdiado(a, matricula, "2027-01-02")).toBe(false);
  });

  it("ignora o que foi guardado errado", () => {
    expect(lerAdiamento("{quebrado")).toBeNull();
    expect(lerAdiamento('{"marco":1}')).toBeNull();
    expect(lerAdiamento(JSON.stringify(adiar(fim, "2027-01-01")))?.marco).toBe("fim-2026-2");
  });
});

describe("janela do aviso", () => {
  const aviso = historicoDesatualizado(emitido("10/11/2026"), "curitiba", "2027-01-01")!;
  const nada = () => {};

  it("diz a data, o que mudou e oferece as três saídas", () => {
    const html = renderToStaticMarkup(
      createElement(AvisoHistoricoDesatualizado, {
        aviso, modoApp: false, onArquivo: async () => {}, onContinuar: nada, onAbrirConfiguracoes: nada,
      }),
    );
    for (const t of ["10/11/2026", "O semestre 2026.2 já terminou", "Atualizar histórico", "Não sei atualizar meu histórico", "Continuar mesmo assim"]) {
      expect(html).toContain(t);
    }
  });

  it("fala da matrícula no começo das aulas", () => {
    const m = historicoDesatualizado(emitido("10/01/2027"), "curitiba", "2027-03-08")!;
    expect(textoDoAviso(m).mudanca).toContain("A matrícula de 2027.1 já terminou");
  });

  it("o passo a passo ganha o caminho dentro do Oásis só para quem já usa", () => {
    const com = renderToStaticMarkup(
      createElement(ModalComoGerarHistorico, { aberto: true, onFechar: nada, noOasis: { modoApp: false, onAbrirConfiguracoes: nada } }),
    );
    expect(com).toContain("Carregar histórico atualizado (PDF)");
    expect(renderToStaticMarkup(createElement(ModalComoGerarHistorico, { aberto: true, onFechar: nada }))).not.toContain("Carregue o PDF no Oásis");
  });
});
