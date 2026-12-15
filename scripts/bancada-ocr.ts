/**
 * Bancada de medição do OCR de histórico (pesquisa, fora do caminho do aluno).
 *
 * Para cada histórico do acervo, compara duas leituras do mesmo PDF:
 *  - referência: camada de texto (pdf.js) → parseHistorico, o caminho de hoje;
 *  - OCR: cada página renderizada pelo pdf.js → motor de OCR → linhas → parseHistorico.
 *
 * Nos PDFs que têm camada de texto, a referência é o gabarito, e o OCR é medido
 * contra ela disciplina a disciplina. É a forma de medir precisão sem gabarito
 * manual: o PDF textual simula, com resposta conhecida, o PDF que viria como
 * imagem. No espécime sem camada de texto (BUG-01) não há gabarito, e a bancada
 * só reporta o que o OCR conseguiu ler.
 *
 * O acervo tem dados pessoais. A saída usa apelidos (matriz + índice), nunca o
 * nome do arquivo nem do aluno. As linhas lidas só são gravadas se `--despejo`
 * apontar para uma pasta, que deve ficar fora do repositório.
 *
 * Uso:
 *   OASIS_MATERIAL="J:/Meu Drive/Oásis UTFPR" npx tsx scripts/bancada-ocr.ts \
 *     [--dpi 200] [--modelo best_int|padrao] [--so 978-2,981-2] [--paginas 2] \
 *     [--motor tesseract|windows] [--despejo <pasta fora do repo>]
 *   npx tsx scripts/bancada-ocr.ts --arquivo <PDF avulso> --despejo <pasta fora do repo>
 *     [--gabarito <versão textual do mesmo histórico>] [--sem-coluna: sem a segunda leitura]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
// Para renderizar no Node o pdf.js exige o build legacy, que traz ImageData e
// Path2D do @napi-rs/canvas. No navegador o build normal já renderiza.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { createWorker, OEM, PSM } from "tesseract.js";
import { extrairLinhas, type LinhaPdf } from "../src/domain/historico/extrair-linhas";
import {
  linhasDePaginasOcr,
  precisaDeOcr,
  mesclarReleitura,
  regioesParaReler,
  substituirRegiao,
  type PaginaOcr,
  type PalavraOcr,
  type Retangulo,
} from "../src/domain/historico/ocr";
import { prepararImagemParaOcr } from "../src/domain/historico/ocr-imagem";
import { parseHistorico } from "../src/domain/historico/parser";
import type { DisciplinaCursada, PerfilAluno } from "../src/domain/tipos";

const require = createRequire(import.meta.url);

function arg(nome: string, padrao?: string): string | undefined {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 ? process.argv[i + 1] : padrao;
}

const RAIZ = process.env.OASIS_MATERIAL;
if (!RAIZ && !process.argv.includes("--arquivo")) throw new Error("Defina OASIS_MATERIAL ou passe --arquivo.");
const DPI = Number(arg("dpi", "200"));
const MODELO = arg("modelo", "best_int") === "padrao" ? "4.0.0" : "4.0.0_best_int";
const SO = arg("so")?.split(",");
const MAX_PAGINAS = Number(arg("paginas", "99"));
const MOTOR = arg("motor", "tesseract");
const DESPEJO = arg("despejo");
const PREPARO = !process.argv.includes("--sem-preparo");
// Segunda passada: relê a coluna "Situação/Professores" recortada (ver `regioesParaReler`)
const SEGUNDA_PASSADA = MOTOR === "tesseract" && !process.argv.includes("--sem-coluna");

/** Mesma regra da triagem: pastas `Material Referência ... <matriz>`, arquivos com "hist". */
function acervo(): { apelido: string; caminho: string }[] {
  const lista: { apelido: string; caminho: string }[] = [];
  const contagem = new Map<string, number>();
  const pastas = readdirSync(RAIZ!).filter((d) => d.startsWith("Material Refer")).sort();
  for (const pasta of pastas) {
    const matriz = pasta.match(/(\d{3})$/)?.[1] ?? "???";
    const dir = join(RAIZ!, pasta);
    if (!statSync(dir).isDirectory()) continue;
    for (const nome of readdirSync(dir).sort()) {
      if (!/\.pdf$/i.test(nome) || !/hist/i.test(nome)) continue;
      const n = (contagem.get(matriz) ?? 0) + 1;
      contagem.set(matriz, n);
      lista.push({ apelido: `${matriz}-${n}`, caminho: join(dir, nome) });
    }
  }
  return lista;
}

interface PaginaRenderizada {
  pagina: number;
  alturaPt: number;
  png: Buffer;
  largura: number;
  altura: number;
}

async function renderizar(dados: Uint8Array): Promise<{ paginas: PaginaRenderizada[]; total: number }> {
  const doc = await pdfjs.getDocument({ data: dados }).promise;
  const paginas: PaginaRenderizada[] = [];
  const escala = DPI / 72;
  for (let p = 1; p <= Math.min(doc.numPages, MAX_PAGINAS); p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: escala });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // O tipo do contexto do @napi-rs/canvas não é o do DOM, mas a API usada pelo pdf.js é a mesma.
    await page.render({ canvasContext: ctx as unknown as CanvasRenderingContext2D, viewport }).promise;
    if (PREPARO) {
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      prepararImagemParaOcr(img.data, canvas.width, canvas.height, { dpi: DPI });
      ctx.putImageData(img, 0, 0);
    }
    paginas.push({ pagina: p, alturaPt: page.getViewport({ scale: 1 }).height, png: canvas.toBuffer("image/png"), largura: canvas.width, altura: canvas.height });
  }
  const total = doc.numPages;
  await doc.destroy();
  return { paginas, total };
}

type Worker = Awaited<ReturnType<typeof createWorker>>;

async function palavrasTesseract(worker: Worker, png: Buffer, rectangle?: Retangulo): Promise<PalavraOcr[]> {
  const { data } = await worker.recognize(png, rectangle ? { rectangle } : {}, { blocks: true, text: false });
  const palavras: PalavraOcr[] = [];
  for (const bloco of data.blocks ?? []) {
    for (const par of bloco.paragraphs) {
      for (const linha of par.lines) {
        // A "linha" do tesseract pode juntar palavras de alturas diferentes
        // (células quebradas em duas ou três linhas na tabela), então a linha de
        // base dela não serve. Fica a base de cada palavra, em `ocr.ts`.
        for (const w of linha.words) {
          palavras.push({
            texto: w.text,
            x0: w.bbox.x0,
            y0: w.bbox.y0,
            x1: w.bbox.x1,
            y1: w.bbox.y1,
            confianca: w.confidence,
          });
        }
      }
    }
  }
  return palavras;
}

/**
 * Página inteira e, com a segunda passada ligada, uma releitura de cada região
 * que `regioesParaReler` aponta (a coluna "Situação/Professores").
 */
async function ocrTesseract(worker: Worker, r: PaginaRenderizada): Promise<{ pagina: PaginaOcr; regioes: number }> {
  let pagina: PaginaOcr = {
    pagina: r.pagina,
    alturaPt: r.alturaPt,
    escala: DPI / 72,
    palavras: await palavrasTesseract(worker, r.png),
  };
  if (!SEGUNDA_PASSADA) return { pagina, regioes: 0 };
  const regioes = regioesParaReler(pagina, r.largura, r.altura);
  for (const { retangulo, modo, lista, minimo } of regioes) {
    if (lista) await worker.setParameters({ tessedit_char_whitelist: lista });
    let novas = await palavrasTesseract(worker, r.png, retangulo);
    if (lista) {
      await worker.setParameters({ tessedit_char_whitelist: "" });
      if (minimo !== undefined && novas.length < 0.8 * minimo) novas = await palavrasTesseract(worker, r.png, retangulo);
    }
    pagina = modo === "mesclar" ? mesclarReleitura(pagina, retangulo, novas) : substituirRegiao(pagina, retangulo, novas);
  }
  return { pagina, regioes: regioes.length };
}

/** OCR nativo do Windows (Windows.Media.Ocr), via PowerShell. Só para comparação. */
function ocrWindows(r: PaginaRenderizada, pastaTmp: string): PaginaOcr {
  const png = join(pastaTmp, `pagina-${r.pagina}.png`);
  writeFileSync(png, r.png);
  const script = join(dirname(fileURLToPath(import.meta.url)), "ocr-windows.ps1");
  const json = png.replace(/\.png$/, ".json");
  const res = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, png, json], {
    encoding: "utf8",
  });
  if (res.status !== 0) throw new Error(`ocr-windows falhou: ${res.stderr}`);
  const palavras = JSON.parse(readFileSync(json, "utf8")) as PalavraOcr[];
  return { pagina: r.pagina, alturaPt: r.alturaPt, escala: DPI / 72, palavras };
}

function chave(d: DisciplinaCursada): string {
  return `${d.codigo}|${d.ano}|${d.semestre}|${d.origem}`;
}

interface Comparacao {
  gabarito: number;
  achadas: number;
  exatas: number;
  faltando: string[];
  sobrando: string[];
  divergencias: string[];
}

/** Compara as cursadas do OCR com as da camada de texto, campo a campo. */
function comparar(ref: PerfilAluno, ocr: PerfilAluno): Comparacao {
  const porChave = new Map(ocr.cursadas.map((d) => [chave(d), d]));
  const usadas = new Set<string>();
  let exatas = 0;
  const faltando: string[] = [];
  const divergencias: string[] = [];
  for (const d of ref.cursadas) {
    const k = chave(d);
    const o = porChave.get(k);
    if (!o) {
      faltando.push(d.codigo);
      continue;
    }
    usadas.add(k);
    const campos: string[] = [];
    if (o.situacao !== d.situacao) campos.push(`situação ${d.situacao}→${o.situacao}`);
    if (o.media !== d.media) campos.push(`média ${d.media}→${o.media}`);
    if (o.frequencia !== d.frequencia) campos.push(`freq ${d.frequencia}→${o.frequencia}`);
    if (o.cht !== d.cht) campos.push(`cht ${d.cht}→${o.cht}`);
    if (campos.length) divergencias.push(`${d.codigo}: ${campos.join(", ")}`);
    else exatas++;
  }
  const sobrando = ocr.cursadas.filter((d) => !usadas.has(chave(d))).map((d) => d.codigo);
  return { gabarito: ref.cursadas.length, achadas: ocr.cursadas.length, exatas, faltando, sobrando, divergencias };
}

/**
 * Todos os códigos de disciplina que o site conhece: matrizes, equivalências e
 * ofertas em `data/`. No navegador o equivalente seria a matriz e as ofertas já
 * carregadas para o curso do aluno.
 */
function codigosConhecidos(): Set<string> {
  const codigos = new Set<string>();
  const visitar = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const caminho = join(dir, nome);
      if (statSync(caminho).isDirectory()) visitar(caminho);
      else if (nome.endsWith(".json") && nome !== "reviews.json") {
        for (const m of readFileSync(caminho, "utf8").matchAll(/"([A-Z]{2,5}[0-9][A-Z0-9]{0,3})"/g)) codigos.add(m[1]);
      }
    }
  };
  visitar("data");
  return codigos;
}

function caminhoModelo(): string {
  return join(dirname(require.resolve("@tesseract.js-data/por/package.json")), MODELO);
}

const CODIGOS = codigosConhecidos();

async function main() {
  console.log(`${CODIGOS.size} códigos de disciplina conhecidos em data/`);
  // `--arquivo` lê um PDF avulso, fora do acervo, sob o apelido "avulso"
  const avulso = arg("arquivo");
  const casos = avulso
    ? [{ apelido: "avulso", caminho: avulso }]
    : acervo().filter((c) => !SO || SO.includes(c.apelido));
  let worker: Worker | null = null;
  if (MOTOR === "tesseract") {
    const t0 = performance.now();
    worker = await createWorker("por", OEM.LSTM_ONLY, { langPath: caminhoModelo(), gzip: true, cacheMethod: "none" });
    // Bloco único (6) é o padrão: com a grade apagada pelo preparo, o modo
    // automático (3) passa a descartar as colunas estreitas de números como ruído,
    // e o modo esparso (11) perde os tokens de um caractere. Medido na bancada.
    const psm = arg("psm", "6") === "11" ? PSM.SPARSE_TEXT : arg("psm", "6") === "3" ? PSM.AUTO : PSM.SINGLE_BLOCK;
    await worker.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: "1" });
    console.log(
      `motor tesseract.js 7, modelo ${MODELO}, psm ${psm}, iniciado em ${((performance.now() - t0) / 1000).toFixed(2)}s`,
    );
  } else {
    console.log("motor Windows.Media.Ocr (pt-BR)");
  }
  console.log(`DPI ${DPI}, preparo da imagem ${PREPARO ? "ligado" : "desligado"}\n`);

  for (const caso of casos) {
    const bytes = readFileSync(caso.caminho);
    const t0 = performance.now();
    const linhasTexto = await extrairLinhas(new Uint8Array(bytes).buffer);
    let ref = parseHistorico(linhasTexto.map((l) => l.texto));
    const tTexto = performance.now() - t0;
    // `--gabarito` dá a versão textual do mesmo histórico quando o PDF lido não
    // tem camada de texto (ex.: o mesmo documento salvo pelo Microsoft Print to PDF)
    const gabarito = arg("gabarito");
    if (gabarito) {
      const linhasGab = await extrairLinhas(new Uint8Array(readFileSync(gabarito)).buffer);
      ref = parseHistorico(linhasGab.map((l) => l.texto));
    }

    // Cache das palavras reconhecidas: o OCR é a parte cara, e o reparo e o
    // agrupamento mudam muito mais vezes que ele durante a pesquisa.
    const sufixo =
      (MOTOR === "windows" ? "windows" : `${MODELO}-psm${arg("psm", "6")}`) + (PREPARO ? "-preparo" : "") + (SEGUNDA_PASSADA ? "-coluna" : "");
    const arqCache = DESPEJO ? join(DESPEJO, `${caso.apelido}-${DPI}dpi-${sufixo}.json`) : null;
    let ocrPaginas: PaginaOcr[] = [];
    let total: number;
    let tRender = 0;
    let tOcr = 0;
    let relidas: number[] = [];
    if (arqCache && existsSync(arqCache)) {
      const c = JSON.parse(readFileSync(arqCache, "utf8"));
      ({ paginas: ocrPaginas, total, tRender, tOcr } = c);
      relidas = c.relidas ?? [];
    } else {
      const t1 = performance.now();
      const r = await renderizar(new Uint8Array(bytes));
      total = r.total;
      tRender = performance.now() - t1;
      const t2 = performance.now();
      const pastaTmp = join(DESPEJO ?? process.env.TEMP ?? ".", `tmp-${caso.apelido}`);
      if (MOTOR === "windows") mkdirSync(pastaTmp, { recursive: true });
      for (const pg of r.paginas) {
        if (MOTOR === "windows") ocrPaginas.push(ocrWindows(pg, pastaTmp));
        else {
          const { pagina, regioes } = await ocrTesseract(worker!, pg);
          ocrPaginas.push(pagina);
          relidas.push(regioes);
        }
      }
      tOcr = performance.now() - t2;
      if (arqCache) {
        mkdirSync(DESPEJO!, { recursive: true });
        writeFileSync(arqCache, JSON.stringify({ paginas: ocrPaginas, total, tRender, tOcr, relidas }));
      }
    }
    const paginas = ocrPaginas;
    const linhasOcr: LinhaPdf[] = linhasDePaginasOcr(
      ocrPaginas,
      process.argv.includes("--sem-codigos") ? {} : { codigosConhecidos: CODIGOS },
    );
    const ocr = parseHistorico(linhasOcr.map((l) => l.texto));

    if (DESPEJO) {
      mkdirSync(DESPEJO, { recursive: true });
      writeFileSync(join(DESPEJO, `${caso.apelido}-texto.txt`), linhasTexto.map((l) => `[${l.pagina}] ${l.texto}`).join("\n"));
      writeFileSync(join(DESPEJO, `${caso.apelido}-ocr.txt`), linhasOcr.map((l) => `[${l.pagina}] ${l.texto}`).join("\n"));
      writeFileSync(join(DESPEJO, `${caso.apelido}-perfil.json`), JSON.stringify(ocr.cursadas, null, 1));
    }

    const parcial = paginas.length < total ? ` (${paginas.length} de ${total} págs)` : "";
    const detector = precisaDeOcr(linhasTexto, total) ? "OCR" : "texto";
    console.log(
      `${caso.apelido}: ${total} págs, detector=${detector}, texto ${(tTexto / 1000).toFixed(2)}s, ` +
        `render ${(tRender / 1000).toFixed(1)}s, OCR ${(tOcr / 1000).toFixed(1)}s${parcial}` +
        (SEGUNDA_PASSADA ? `, regiões relidas por página [${relidas.join(" ")}]` : ""),
    );
    console.log(
      `   cabeçalho: matriz ${ref.matriz}→${ocr.matriz}, período ${ref.periodo}→${ocr.periodo}, ` +
        `coef ${ref.coefAbsoluto}→${ocr.coefAbsoluto}, nome ${ocr.nome ? "lido" : "AUSENTE"}` +
        `${ref.nome && ocr.nome && ref.nome !== ocr.nome ? " (difere)" : ""}`,
    );
    resumo.paginas += paginas.length;
    resumo.segundos += (tRender + tOcr) / 1000;
    if (ocr.nome) resumo.nomes++;
    if (ocr.matriz === ref.matriz || ref.matriz === null) resumo.matrizes++;
    resumo.arquivos++;
    if (ref.cursadas.length) {
      const c = comparar(ref, ocr);
      resumo.gabarito += c.gabarito;
      resumo.exatas += c.exatas;
      resumo.achadas += c.achadas;
      const pct = ((100 * c.exatas) / c.gabarito).toFixed(1);
      console.log(`   cursadas: gabarito ${c.gabarito}, OCR ${c.achadas}, exatas ${c.exatas} (${pct}%)`);
      if (c.faltando.length) console.log(`   faltando: ${c.faltando.join(" ")}`);
      if (c.sobrando.length) console.log(`   sobrando: ${c.sobrando.join(" ")}`);
      for (const d of c.divergencias) console.log(`   diverge ${d}`);
    } else {
      console.log(`   sem gabarito; OCR leu ${ocr.cursadas.length} cursadas, ${ocr.avisos?.length ?? 0} avisos`);
      for (const a of ocr.avisos ?? []) console.log(`   aviso: ${a}`);
    }
  }
  await worker?.terminate();
  const r = resumo;
  console.log(
    `\nTOTAL: ${r.arquivos} arquivos, ${r.paginas} págs, ${(r.segundos / r.paginas).toFixed(1)}s por página ` +
      `(render + OCR); nome lido em ${r.nomes}, matriz certa em ${r.matrizes}; cursadas exatas ` +
      `${r.exatas} de ${r.gabarito} (${((100 * r.exatas) / r.gabarito).toFixed(1)}%), OCR achou ${r.achadas}`,
  );
}

const resumo = { arquivos: 0, paginas: 0, segundos: 0, nomes: 0, matrizes: 0, gabarito: 0, exatas: 0, achadas: 0 };

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
