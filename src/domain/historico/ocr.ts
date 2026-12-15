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
/** Zero lido como letra: "o", "O", "Oo", "()". Só vale entre números. */
const RE_ZERO_COMO_LETRA = /^(?:[oO]{1,2}|\(\)|0[oO]|[oO]0)$/;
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
