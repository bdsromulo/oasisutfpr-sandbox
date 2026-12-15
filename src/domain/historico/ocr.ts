// Leitura de histórico sem camada de texto: o lado do domínio, sem motor.
//
// Desenho tirado do plugin `markitdown-ocr` da Microsoft: primeiro tenta a
// camada de texto do PDF e, só quando ela vem vazia, renderiza cada página como
// imagem e passa a imagem por OCR. O motor de lá é um modelo de visão na nuvem,
// o que é incompatível com a regra de o histórico nunca sair do navegador. Aqui
// fica só a cascata e a conversão do resultado. O motor é plugável e roda local.
//
// O OCR devolve palavras com caixa em pixels. Este módulo converte cada palavra
// para pontos PDF, com `y` crescendo para cima, e reaproveita `agruparEmLinhas`.
// O parser recebe, assim, linhas no mesmo formato da extração por pdf.js.
import { agruparEmLinhas, type LinhaPdf, type TrechoPosicionado } from "./extrair-linhas";

/** Palavra reconhecida, com caixa em pixels da imagem (origem no topo). */
export interface PalavraOcr {
  texto: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** 0 a 100. */
  confianca: number;
  /** Altura, em pixels, da linha de base da palavra, quando o motor informa. */
  linhaDeBase?: number;
}

/** Resultado do OCR de uma página renderizada. */
export interface PaginaOcr {
  pagina: number;
  /** Altura da página em pontos PDF. */
  alturaPt: number;
  /** Pixels por ponto PDF usados na renderização (DPI / 72). */
  escala: number;
  palavras: PalavraOcr[];
}

/**
 * Abaixo desta confiança a palavra é descartada. As bordas das tabelas do
 * Portal viram fragmentos como "|" ou "—" com confiança baixa. Um código de
 * disciplina legítimo, mesmo mal lido, fica acima disso.
 */
export const CONFIANCA_MINIMA = 30;

/**
 * Fragmentos que só aparecem como resto de borda de tabela.
 *
 * O hífen solto fica de fora de propósito: o parser depende dele em
 * "Aluno: 123 - Nome", "Professor - Doutorado" e "CÓDIGO - Nome" das eletivas.
 */
const RE_RUIDO_DE_BORDA = /^[|[\]{}_;.,'"`´~^]+$/;
/** O OCR lê o hífen separador como travessão ou meia-risca. */
const RE_TRACO = /^[—–]$/;

/** Letras que descem abaixo da linha de base e puxam a caixa da palavra para baixo. */
const RE_DESCENDENTE = /[gjpqyçQ,;()]/;

/**
 * Linha de base de uma palavra, em pixels, a partir da caixa.
 *
 * A caixa de uma palavra com "g", "p" ou "ç" termina abaixo da base, e a de
 * "Computação" ficaria mais baixa que a de "Lógica Para" na mesma linha. A
 * parte descendente ocupa cerca de um quinto da altura da caixa.
 */
function baseEstimada(p: PalavraOcr, texto: string): number {
  return RE_DESCENDENTE.test(texto) ? p.y1 - 0.2 * (p.y1 - p.y0) : p.y1;
}

/** Converte as palavras de uma página de OCR em trechos posicionados. */
export function trechosDaPaginaOcr(pagina: PaginaOcr): TrechoPosicionado[] {
  const { alturaPt, escala } = pagina;
  const trechos: TrechoPosicionado[] = [];
  for (const p of pagina.palavras) {
    const lido = p.texto.trim();
    if (!lido || p.confianca < CONFIANCA_MINIMA || RE_RUIDO_DE_BORDA.test(lido)) continue;
    const texto = RE_TRACO.test(lido) ? "-" : lido;
    const base = p.linhaDeBase ?? baseEstimada(p, texto);
    trechos.push({
      x: p.x0 / escala,
      y: alturaPt - base / escala,
      largura: (p.x1 - p.x0) / escala,
      str: texto,
    });
  }
  return trechos;
}

/**
 * Tolerância vertical do agrupamento para texto vindo de OCR.
 *
 * A camada de texto do PDF põe todas as palavras de uma linha na mesma linha de
 * base, exata. No OCR a base de cada palavra é estimada a partir dos pixels e
 * varia um pouco entre palavras vizinhas. As linhas quebradas dentro de uma
 * célula da tabela ficam a uns 6pt umas das outras no histórico impresso em A4,
 * então a tolerância não pode passar muito da usada para a camada de texto.
 */
export const TOLERANCIA_DE_LINHA_OCR = 2.5;

const RE_NUMERO = /^\d+(?:[,.]\d+)?$/;
/**
 * Zero lido como letra: "o", "O", "Oo", "()", e também "jo" e "(o", quando a
 * borda da célula gruda no zero (vistos na coluna CHEXT). Só vale entre números.
 */
const RE_ZERO_COMO_LETRA = /^(?:[oO]{1,2}|\(\)|0[oO]|[oO]0|[j(][oO0]\)?)$/;
const RE_ANO = /^20\d{2}$/;

/**
 * Conserta, numa linha lida por OCR, os erros que impedem o parser de achar a
 * linha-núcleo de uma disciplina (CHS CHT CHEXT [Créd.] Média Freq Semestre Ano).
 *
 * Os erros tratados foram medidos na bancada (`scripts/bancada-ocr.ts`):
 *  - a borda vertical da tabela gruda no número: "2023|", "|2";
 *  - o zero isolado da coluna CHEXT sai como "o", "O" ou "()";
 *  - a vírgula de média e frequência some: "85" no lugar de "8,5", "1000" no
 *    lugar de "100,0". As duas colunas sempre têm uma casa decimal no Portal,
 *    por isso dá para devolver a vírgula sem adivinhar;
 *  - a frequência gruda no semestre: "100,01 2024" no lugar de "100,0 1 2024".
 *
 * Só mexe em token numérico ou vizinho de número. Texto corrido passa intacto.
 */
export function repararLinhaOcr(texto: string): string {
  const toks = texto
    .split(/\s+/)
    .map((t) => t.replace(/^\|+|\|+$/g, ""))
    .filter(Boolean);

  // zero como letra, propagado entre vizinhos ("o o o o 2 2019" no ENADE)
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (let i = 0; i < toks.length; i++) {
      if (!RE_ZERO_COMO_LETRA.test(toks[i])) continue;
      if (RE_NUMERO.test(toks[i - 1] ?? "") || RE_NUMERO.test(toks[i + 1] ?? "")) {
        toks[i] = "0";
        mudou = true;
      }
    }
  }

  // núcleo ancorado no ano: ... Média Freq Semestre Ano
  for (let j = toks.length - 1; j >= 2; j--) {
    if (!RE_ANO.test(toks[j])) continue;
    const colada = toks[j - 1].match(/^(\d{1,3},\d)([12])$/);
    if (colada) {
      toks.splice(j - 1, 1, colada[1], colada[2]);
      j++;
    }
    if (!/^[12]$/.test(toks[j - 1]) || j < 3) continue;
    const freq = toks[j - 2];
    if (/^\d{4}$/.test(freq) && freq.startsWith("100")) toks[j - 2] = "100,0";
    else if (/^\d{3}$/.test(freq) && Number(freq) < 1000) toks[j - 2] = `${freq.slice(0, 2)},${freq[2]}`;
    const media = toks[j - 3];
    if (j >= 4 && /^\d{2,3}$/.test(media) && Number(media) <= 100) {
      toks[j - 3] = `${media.slice(0, -1)},${media.slice(-1)}`;
    }
    break;
  }
  return toks.join(" ");
}

/** Retângulo em pixels da imagem da página. */
export interface Retangulo {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Palavras que abrem um título de seção, isto é, o fim da tabela de cima. */
const RE_TITULO = /^(Disciplinas|Detalhes|Resumo|Quadro|Legenda|\(0\))/;

/** Região da página para uma segunda leitura isolada. */
export interface RegiaoParaReler {
  retangulo: Retangulo;
  /**
   * "substituir" troca tudo o que havia na região (`substituirRegiao`).
   * "mesclar" troca só as palavras que a releitura cobre (`mesclarReleitura`).
   */
  modo: "substituir" | "mesclar";
  /** Caracteres permitidos na releitura, quando a coluna tem alfabeto conhecido. */
  lista?: string;
  /**
   * Palavras que a primeira leitura achou na coluna. Se a releitura com `lista`
   * trouxer bem menos que isso, o motor deve reler sem a lista. A coluna CHEXT,
   * só de zeros, quase some com a lista e sai inteira sem ela (como "o", que
   * `repararLinhaOcr` converte).
   */
  minimo?: number;
}

const LISTA_NUMEROS = "0123456789,";
const LISTA_CODIGO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/**
 * Regiões da tabela de cursadas que precisam de uma segunda leitura isolada.
 *
 * Lida como bloco único, a página vira linhas de texto que atravessam todas as
 * colunas. Isso quebra a tabela de duas formas, medidas no PDF real do Microsoft
 * Print to PDF (`docs/pesquisa/ocr-historico.md`, seção 5.4).
 *
 * 1. A célula "Situação/Professores" tem duas ou três linhas a uns 4pt uma da
 *    outra, e as colunas numéricas têm uma só. O motor funde as linhas da célula
 *    ("Aprovadoarco AurelioPor..."). Recortada, a coluna sai limpa.
 * 2. Nas colunas numéricas o motor aceita qualquer caractere e lê "?" no
 *    semestre, "6o" em 60, "jo" em 0 e "45." em 45. A linha-núcleo deixa de
 *    casar no parser e a situação dela vaza para a disciplina vizinha. Cada
 *    coluna é relida sozinha, só com dígitos e vírgula. Lidas juntas com essa
 *    restrição, média, frequência e semestre colam num token ("6,7100,02").
 * 3. O código da disciplina às vezes some da linha quando o nome ocupa duas
 *    linhas na célula vizinha. A coluna "Cód." relida sozinha traz o código.
 *
 * As bordas saem do cabeçalho da tabela, achado pela palavra "Situação/Professores"
 * (a tabela de eletivas tem só "Situação" e fica de fora). A coluna numérica começa
 * no segundo cabeçalho depois de "Turma", porque o primeiro é a coluna estreita
 * de letra ("R"), e termina no fim de "Ano". Dentro dela, as colunas saem do
 * agrupamento das palavras da primeira leitura por posição x. As regiões vão até
 * o primeiro título de seção abaixo do cabeçalho, ou até o pé da página.
 */
export function regioesParaReler(pagina: PaginaOcr, larguraPx: number, alturaPx: number): RegiaoParaReler[] {
  const palavras = pagina.palavras;
  const regioes: RegiaoParaReler[] = [];
  const folga = Math.round(0.04 * 72 * pagina.escala); // ~0,04pol para a borda da célula
  for (const p of palavras) {
    if (!/^\|?Situa/.test(p.texto)) continue;
    const alturaP = p.y1 - p.y0;
    const doCabecalho = palavras
      .filter((q) => Math.abs(q.y0 - p.y0) < alturaP)
      .sort((a, b) => a.x0 - b.x0);
    const professores =
      /Prof/.test(p.texto) || doCabecalho.some((q) => /^Prof/.test(q.texto) && q.x0 > p.x0 && q.x0 - p.x1 < 3 * folga);
    if (!professores) continue;

    const top = Math.max(...doCabecalho.map((q) => q.y1)) + 2;
    let fim = alturaPx;
    for (const q of palavras) {
      if (q.y0 > top + folga && q.y0 < fim && RE_TITULO.test(q.texto)) fim = q.y0 - 2;
    }
    if (fim - top <= folga) continue;
    const altura = fim - top;

    const left = Math.max(0, p.x0 - folga);
    regioes.push({ retangulo: { left, top, width: larguraPx - left, height: altura }, modo: "substituir" });

    const cod = doCabecalho.find((q) => /^C[óo]d/.test(q.texto));
    const disc = doCabecalho.find((q) => /^Disciplina/.test(q.texto) && cod !== undefined && q.x0 > cod.x1);
    if (cod && disc) {
      const l = cod.x0 - folga;
      const ret = { left: l, top, width: disc.x0 - 4 - l, height: altura };
      regioes.push({ retangulo: ret, modo: "mesclar", lista: LISTA_CODIGO, minimo: contar(palavras, ret) });
    }

    const iTurma = doCabecalho.findIndex((q) => /^Turma/.test(q.texto));
    const ano = doCabecalho.find((q) => /^Ano$/.test(q.texto) && q.x1 <= p.x0);
    const inicio = iTurma >= 0 ? doCabecalho[iTurma + 2] : undefined;
    if (ano && inicio && inicio.x0 < ano.x0) {
      const l = inicio.x0 - folga;
      const r = Math.min(ano.x1 + folga, p.x0 - 1);
      for (const c of colunasPorPosicao(palavras, l, r, top, fim, pagina.escala)) {
        const ret = { left: c.x0 - folga, top, width: c.x1 - c.x0 + 2 * folga, height: altura };
        regioes.push({ retangulo: ret, modo: "mesclar", lista: LISTA_NUMEROS, minimo: c.n });
      }
    }
  }
  return regioes.map((r) => ({ ...r, retangulo: semCortarPalavras(r.retangulo, palavras, 3 * folga) }));
}

/**
 * Move as bordas laterais da região para não cortar palavra da primeira leitura.
 * Uma releitura que vê só parte da palavra devolve o pedaço ("CSD20" no lugar de
 * "ICSD20", "Introdr" no lugar de "Introdução", "2020Aprovado" com o ano da coluna
 * vizinha), e o pedaço apagaria a palavra inteira. A palavra com o centro fora da
 * região sai dela. A de centro dentro entra inteira, se couber em `alcance`.
 */
function semCortarPalavras(r: Retangulo, palavras: PalavraOcr[], alcance: number): Retangulo {
  let esq = r.left;
  let dir = r.left + r.width;
  const linhas = palavras.filter((w) => (w.y0 + w.y1) / 2 >= r.top && (w.y0 + w.y1) / 2 < r.top + r.height);
  for (let volta = 0; volta < 5; volta++) {
    let mudou = false;
    for (const w of linhas) {
      const cx = (w.x0 + w.x1) / 2;
      if (w.x0 < esq && w.x1 > esq) {
        if (cx < esq && w.x1 + 1 < dir) esq = w.x1 + 1;
        else if (cx >= esq && esq - w.x0 <= alcance) esq = w.x0 - 1;
        else continue;
        mudou = true;
      }
      if (w.x0 < dir && w.x1 > dir) {
        if (cx > dir && w.x0 - 1 > esq) dir = w.x0 - 1;
        else if (cx <= dir && w.x1 - dir <= alcance) dir = w.x1 + 1;
        else continue;
        mudou = true;
      }
    }
    if (!mudou) break;
  }
  return { ...r, left: esq, width: dir - esq };
}

/**
 * Colunas de uma faixa da tabela, agrupando as palavras pela posição x. Duas
 * palavras ficam na mesma coluna quando a distância entre elas é menor que
 * 0,1pol. Coluna com menos de 3 palavras (a de créditos, quase vazia) não vale
 * uma releitura e fica com a primeira leitura.
 */
function colunasPorPosicao(
  palavras: PalavraOcr[],
  left: number,
  right: number,
  top: number,
  bottom: number,
  escala: number,
): { x0: number; x1: number; n: number }[] {
  const vao = Math.round(0.1 * 72 * escala);
  const dentro = palavras
    // pelo centro: o número pode ser mais largo que o cabeçalho ("2024" sob "Ano")
    .filter((w) => (w.x0 + w.x1) / 2 >= left && (w.x0 + w.x1) / 2 <= right && w.y0 >= top && w.y1 <= bottom)
    .sort((a, b) => a.x0 - b.x0);
  const colunas: { x0: number; x1: number; n: number }[] = [];
  for (const w of dentro) {
    const u = colunas[colunas.length - 1];
    if (u && w.x0 <= u.x1 + vao) {
      u.x1 = Math.max(u.x1, w.x1);
      u.n++;
    } else colunas.push({ x0: w.x0, x1: w.x1, n: 1 });
  }
  return colunas.filter((c) => c.n >= 3);
}

function contar(palavras: PalavraOcr[], r: Retangulo): number {
  return palavras.filter((w) => {
    const cx = (w.x0 + w.x1) / 2;
    const cy = (w.y0 + w.y1) / 2;
    return cx >= r.left && cx < r.left + r.width && cy >= r.top && cy < r.top + r.height;
  }).length;
}

/**
 * Junta a releitura de uma coluna com a primeira leitura. Cada palavra
 * nova toma o lugar das antigas que ela cobre (mesma linha da tabela). Palavra
 * antiga sem par fica, porque a releitura também perde coisa que a primeira
 * leitura tinha.
 */
export function mesclarReleitura(pagina: PaginaOcr, regiao: Retangulo, novas: PalavraOcr[]): PaginaOcr {
  const naRegiao = (p: PalavraOcr) => {
    const cx = (p.x0 + p.x1) / 2;
    const cy = (p.y0 + p.y1) / 2;
    return cx >= regiao.left && cx < regiao.left + regiao.width && cy >= regiao.top && cy < regiao.top + regiao.height;
  };
  // palavra nova que o filtro de confiança descartaria não pode apagar a antiga
  const validas = novas.filter((n) => n.texto.trim() && n.confianca >= CONFIANCA_MINIMA && naRegiao(n));
  const cobre = (n: PalavraOcr, a: PalavraOcr) => {
    const sobreV = Math.min(n.y1, a.y1) - Math.max(n.y0, a.y0);
    const sobreH = Math.min(n.x1, a.x1) - Math.max(n.x0, a.x0);
    return sobreH > 0 && sobreV > 0.5 * Math.min(n.y1 - n.y0, a.y1 - a.y0);
  };
  // a antiga que atravessa a borda foi vista só em parte pela releitura: fica ela
  const atravessa = (a: PalavraOcr) => a.x0 < regiao.left || a.x1 > regiao.left + regiao.width;
  const aceitas = validas.filter((n) => !pagina.palavras.some((a) => atravessa(a) && cobre(n, a)));
  const ficam = pagina.palavras.filter((a) => !naRegiao(a) || !aceitas.some((n) => cobre(n, a)));
  return { ...pagina, palavras: [...ficam, ...aceitas] };
}

/** Troca as palavras de uma região pelas de uma segunda leitura dela. */
export function substituirRegiao(pagina: PaginaOcr, regiao: Retangulo, novas: PalavraOcr[]): PaginaOcr {
  const dentro = (p: PalavraOcr) => {
    const cx = (p.x0 + p.x1) / 2;
    const cy = (p.y0 + p.y1) / 2;
    return cx >= regiao.left && cx < regiao.left + regiao.width && cy >= regiao.top && cy < regiao.top + regiao.height;
  };
  return { ...pagina, palavras: [...pagina.palavras.filter((p) => !dentro(p)), ...novas.filter(dentro)] };
}

/** Pares que o OCR confunde em código de disciplina, nos dois sentidos. */
const CONFUSOES: Record<string, string[]> = {
  "0": ["O", "D", "Q"],
  O: ["0"],
  D: ["0"],
  Q: ["0"],
  "1": ["I", "L"],
  I: ["1"],
  L: ["1"],
  "7": ["Z", "T"],
  Z: ["7"],
  T: ["7"],
  "5": ["S"],
  S: ["5"],
  "8": ["B"],
  B: ["8"],
  "6": ["G"],
  G: ["6"],
  "2": ["Z"],
  "/": ["7"],
};

/**
 * Corretor de código de disciplina contra a lista de códigos que o site conhece
 * (matrizes e ofertas). Um token que não é código conhecido vira o único código
 * conhecido alcançável por até duas trocas de caracteres confundíveis, ou pela
 * remoção de um caractere que sobrou ("COFE70A" → "COE70A"). Com zero ou mais de
 * um candidato, o token passa intacto: na dúvida, não inventa.
 */
export function corretorDeCodigos(conhecidos: Iterable<string>): (token: string) => string {
  const conjunto = new Set(conhecidos);
  const pareceCodigo = (t: string) => /^[A-Za-z0-9?=/]{5,8}$/.test(t) && /[A-Za-z]{2}/.test(t);

  function trocas(t: string, restantes: number, desde: number, saida: Set<string>) {
    if (conjunto.has(t)) saida.add(t);
    if (restantes === 0) return;
    for (let i = desde; i < t.length; i++) {
      for (const alt of CONFUSOES[t[i]] ?? []) {
        trocas(t.slice(0, i) + alt + t.slice(i + 1), restantes - 1, i + 1, saida);
      }
    }
  }

  return (token: string) => {
    if (conjunto.has(token) || !pareceCodigo(token)) return token;
    const t = token.toUpperCase();
    const candidatos = new Set<string>();
    trocas(t, 2, 0, candidatos);
    if (candidatos.size === 0) {
      for (let i = 0; i < t.length; i++) trocas(t.slice(0, i) + t.slice(i + 1), 1, 0, candidatos);
    }
    return candidatos.size === 1 ? [...candidatos][0] : token;
  };
}

export interface OpcoesOcr {
  /** Códigos de disciplina conhecidos, para corrigir os mal lidos. */
  codigosConhecidos?: Iterable<string>;
}

/** Linhas de texto de um documento inteiro lido por OCR. */
export function linhasDePaginasOcr(paginas: PaginaOcr[], opcoes: OpcoesOcr = {}): LinhaPdf[] {
  const corrigir = opcoes.codigosConhecidos ? corretorDeCodigos(opcoes.codigosConhecidos) : null;
  return paginas.flatMap((p) =>
    agruparEmLinhas(p.pagina, trechosDaPaginaOcr(p), TOLERANCIA_DE_LINHA_OCR).map((l) => {
      const reparada = repararLinhaOcr(l.texto);
      const texto = corrigir ? reparada.split(" ").map(corrigir).join(" ") : reparada;
      return { ...l, texto };
    }),
  );
}

/**
 * Caracteres visíveis por página abaixo dos quais a camada de texto é tratada
 * como ausente. Os históricos com camada de texto do acervo têm de 2.300 a
 * 6.000 caracteres por página. O espécime do BUG-01 tem zero.
 */
export const MINIMO_DE_CARACTERES_POR_PAGINA = 100;

/**
 * Decide se o documento precisa de OCR: a camada de texto está vazia ou quase.
 *
 * Não cobre o BUG-02 de propósito. Lá a camada de texto existe e está íntegra
 * no PDF. Quem estraga é a junção de espaços do pdf.js, e a saída certa é a
 * TASK-53, não reconhecer a imagem de um texto que já está no arquivo.
 */
export function precisaDeOcr(linhas: LinhaPdf[], numPaginas: number): boolean {
  if (numPaginas <= 0) return false;
  const visiveis = linhas.reduce((n, l) => n + l.texto.replace(/\s/g, "").length, 0);
  return visiveis / numPaginas < MINIMO_DE_CARACTERES_POR_PAGINA;
}
