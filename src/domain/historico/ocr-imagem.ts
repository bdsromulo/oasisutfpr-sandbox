// Preparo da imagem da página antes do OCR. Função pura sobre os pixels RGBA,
// para rodar igual no navegador (ImageData de um canvas) e na bancada em Node.
//
// Duas medidas tiradas da bancada (`scripts/bancada-ocr.ts`):
//  - Páginas em modo escuro. Históricos salvos no iOS com o tema escuro vêm com
//    letra clara sobre fundo escuro, e o motor quase não lê nada. A página é
//    invertida quando a luminância média é baixa.
//  - Grade da tabela. A borda vertical da célula vira "|" ou "1" grudado no número
//    ("|83,3" lido como "1833") e a linha horizontal corta a palavra. As cores não
//    separam grade de texto: o texto do Portal é cinza 0x8C e parte das bordas é
//    cinza 0x99. O que separa é a forma. Grade é sequência reta de pixels escuros
//    bem mais longa que qualquer traço de letra.

/** Teto do limiar de tinta: nada mais claro que isso é tinta. */
const LIMIAR_DE_TINTA = 230;
/** Piso do limiar: o texto mais claro do Portal é cinza 0x8C (140). */
const PISO_DO_LIMIAR = 170;

/** Limiar de Otsu: o corte que melhor separa o histograma em duas classes. */
function otsu(histograma: Uint32Array, total: number): number {
  let somaTotal = 0;
  for (let v = 0; v < 256; v++) somaTotal += v * histograma[v];
  let somaFundo = 0;
  let pesoFundo = 0;
  let melhor = 0;
  let limiar = 127;
  for (let v = 0; v < 256; v++) {
    pesoFundo += histograma[v];
    if (pesoFundo === 0) continue;
    const pesoFrente = total - pesoFundo;
    if (pesoFrente === 0) break;
    somaFundo += v * histograma[v];
    const mediaFundo = somaFundo / pesoFundo;
    const mediaFrente = (somaTotal - somaFundo) / pesoFrente;
    const variancia = pesoFundo * pesoFrente * (mediaFundo - mediaFrente) ** 2;
    if (variancia > melhor) {
      melhor = variancia;
      limiar = v;
    }
  }
  return limiar;
}

export interface OpcoesDePreparo {
  /** Resolução da renderização, para converter os comprimentos mínimos em pixels. */
  dpi: number;
  /** Comprimento mínimo, em polegadas, de uma linha horizontal de grade. */
  linhaHorizontalPol?: number;
  /** Comprimento mínimo, em polegadas, de uma linha vertical de grade. */
  linhaVerticalPol?: number;
}

export interface ResultadoDoPreparo {
  invertida: boolean;
  pixelsApagados: number;
}

/**
 * Prepara os pixels no lugar: tons de cinza, inversão de página escura e
 * remoção das linhas da grade. Devolve o que foi feito, para a bancada medir.
 */
export function prepararImagemParaOcr(
  rgba: Uint8ClampedArray | Uint8Array,
  largura: number,
  altura: number,
  opcoes: OpcoesDePreparo,
): ResultadoDoPreparo {
  const n = largura * altura;
  const cinza = new Uint8Array(n);
  const histograma = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const r = rgba[4 * i];
    const g = rgba[4 * i + 1];
    const b = rgba[4 * i + 2];
    const y = Math.round((299 * r + 587 * g + 114 * b) / 1000);
    cinza[i] = y;
    histograma[y]++;
  }

  // Página em modo escuro: boa parte dela é escura. Num histórico claro a tinta
  // não passa de uns 10% dos pixels. A média e a moda enganam, porque a página
  // do iOS tem margem branca larga em volta do corpo escuro.
  let escuros = 0;
  for (let v = 0; v < 128; v++) escuros += histograma[v];
  const invertida = escuros / n > 0.4;
  if (invertida) {
    histograma.fill(0);
    for (let i = 0; i < n; i++) {
      // a margem branca vira preto puro na inversão e volta a ser fundo; o
      // texto claro invertido fica perto de 30 e não é afetado
      const v = cinza[i] >= 247 ? 255 : 255 - cinza[i];
      cinza[i] = v;
      histograma[v]++;
    }
  }
  // Separa tinta de fundo pelo limiar de Otsu. A página invertida tem células em
  // vários tons de cinza (0xC8 a 0xE4), e a página clara tem texto cinza 0x8C
  // com grade clara 0xD4. Um corte fixo erra uma das duas. Acima do limiar tudo
  // vira branco, e o mesmo limiar define o que é tinta na busca de linhas.
  // O branco puro fica fora da conta: a margem larga da página faria o corte
  // cair entre margem e corpo cinza, e não entre texto e fundo.
  const semBranco = histograma.slice();
  let naoBrancos = n;
  for (let v = 250; v < 256; v++) {
    naoBrancos -= semBranco[v];
    semBranco[v] = 0;
  }
  // O piso protege o texto cinza: numa página com logotipo e negrito escuros o
  // Otsu cai abaixo de 0x8C e apaga o cabeçalho inteiro. Os fundos cinza da
  // página invertida ficam acima do piso e continuam sumindo.
  const limiar = Math.min(LIMIAR_DE_TINTA, Math.max(PISO_DO_LIMIAR, otsu(semBranco, naoBrancos)));
  for (let i = 0; i < n; i++) if (cinza[i] > limiar) cinza[i] = 255;

  // Um traço de letra a 7pt tem no máximo uns 0,1pol. As linhas da grade
  // atravessam células inteiras. O sublinhado dos códigos (links) também sai,
  // o que ajuda: ele encosta na base das letras.
  const minH = Math.round(opcoes.dpi * (opcoes.linhaHorizontalPol ?? 0.2));
  const minV = Math.round(opcoes.dpi * (opcoes.linhaVerticalPol ?? 0.18));
  // Linha de grade tem 1 a 3 pixels a 300 DPI. Uma célula de fundo cinza também
  // forma sequências longas, mas é espessa, e o texto dentro dela não pode sumir.
  const maxEspessura = Math.max(2, Math.round(opcoes.dpi * 0.02));

  const tinta = (i: number) => cinza[i] <= limiar;
  // marca[i] = 1 quando o pixel está numa sequência horizontal longa, 2 vertical
  const horizontal = new Uint8Array(n);
  const vertical = new Uint8Array(n);

  for (let y = 0; y < altura; y++) {
    let inicio = -1;
    for (let x = 0; x <= largura; x++) {
      const t = x < largura && tinta(y * largura + x);
      if (t && inicio < 0) inicio = x;
      else if (!t && inicio >= 0) {
        if (x - inicio >= minH) for (let k = inicio; k < x; k++) horizontal[y * largura + k] = 1;
        inicio = -1;
      }
    }
  }
  for (let x = 0; x < largura; x++) {
    let inicio = -1;
    for (let y = 0; y <= altura; y++) {
      const t = y < altura && tinta(y * largura + x);
      if (t && inicio < 0) inicio = y;
      else if (!t && inicio >= 0) {
        if (y - inicio >= minV) for (let k = inicio; k < y; k++) vertical[k * largura + x] = 1;
        inicio = -1;
      }
    }
  }

  // Descarta as marcas espessas: pilha vertical de marcas horizontais, ou fileira
  // horizontal de marcas verticais, maior que a espessura de uma linha.
  const apagar = new Uint8Array(n);
  for (let x = 0; x < largura; x++) {
    let inicio = -1;
    for (let y = 0; y <= altura; y++) {
      const m = y < altura && horizontal[y * largura + x] === 1;
      if (m && inicio < 0) inicio = y;
      else if (!m && inicio >= 0) {
        if (y - inicio <= maxEspessura) for (let k = inicio; k < y; k++) apagar[k * largura + x] = 1;
        inicio = -1;
      }
    }
  }
  for (let y = 0; y < altura; y++) {
    let inicio = -1;
    for (let x = 0; x <= largura; x++) {
      const m = x < largura && vertical[y * largura + x] === 1;
      if (m && inicio < 0) inicio = x;
      else if (!m && inicio >= 0) {
        if (x - inicio <= maxEspessura) for (let k = inicio; k < x; k++) apagar[y * largura + k] = 1;
        inicio = -1;
      }
    }
  }

  let pixelsApagados = 0;
  for (let i = 0; i < n; i++) {
    let v = cinza[i];
    if (apagar[i]) {
      v = 255;
      pixelsApagados++;
    }
    rgba[4 * i] = v;
    rgba[4 * i + 1] = v;
    rgba[4 * i + 2] = v;
    rgba[4 * i + 3] = 255;
  }
  return { invertida, pixelsApagados };
}
