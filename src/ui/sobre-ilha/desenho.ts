/**
 * Desenho da ilha em canvas, um caractere por ponto.
 *
 * Os pixels são escritos direto numa imagem, enviada uma vez por quadro. Com um
 * `drawImage` por caractere, um quadro passava de 40 ms mesmo em máquina boa.
 */
import { criarProjetor, type Caixa, type IdObjeto, type Ponto, type Vista } from "./motor";

export interface Paleta {
  fundo: string;
  terra: string;
  sombra: string;
  planta: string;
  objeto: Record<IdObjeto, string>;
  realce: Record<IdObjeto, string>;
}

/** O chão é apagado para as figuras saltarem. Só o que é clicável tem cor. */
export const PALETA_ESCURA: Paleta = {
  fundo: "#09090b",
  terra: "#5c5c66",
  sombra: "#4b4b54",
  planta: "#d4d4d8",
  objeto: { lago: "#52b6ee", bau: "#fecd0f", placa: "#5fd08a", poco: "#f2994a", coroa: "#f2545b", caminho: "#c4a3f7" },
  realce: { lago: "#b9e0f7", bau: "#fff0b0", placa: "#c7f5da", poco: "#ffd3a8", coroa: "#ffc2c5", caminho: "#e4d6fb" },
};

export const PALETA_CLARA: Paleta = {
  fundo: "#fafafa",
  terra: "#b4b4bd",
  sombra: "#c4c4cc",
  planta: "#3f3f46",
  objeto: { lago: "#0369a1", bau: "#8a6d00", placa: "#15803d", poco: "#c2410c", coroa: "#b91c1c", caminho: "#7e22ce" },
  realce: { lago: "#0c4a6e", bau: "#5c4800", placa: "#14532d", poco: "#7c2d12", coroa: "#7f1d1d", caminho: "#581c87" },
};

export interface Quadro {
  pontos: Ponto[];
  vista: Vista;
  /** quanto cada objeto continua visível no zoom, de 0 a 1 */
  luz: Record<IdObjeto, number>;
  paleta: Paleta;
  largura: number;
  altura: number;
  /** desenha menos caracteres, para aliviar a máquina durante o movimento */
  meia: boolean;
}

/** Pixels acesos de um caractere: trincas de linha, coluna e cobertura (0 a 255). */
const mascaras = new Map<string, Int16Array>();
let rascunho: CanvasRenderingContext2D | null = null;

/** `fillText` é caro, então cada caractere é rasterizado uma vez por tamanho. */
function mascaraDe(ch: string, lado: number): Int16Array {
  const chave = ch + lado;
  let mascara = mascaras.get(chave);
  if (!mascara) {
    rascunho ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const g = rascunho;
    // mudar o tamanho limpa o rascunho e zera a fonte
    g.canvas.width = lado;
    g.canvas.height = lado;
    g.font = `700 ${lado * 0.94}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(ch, lado / 2, (lado * 17) / 32);
    const { data } = g.getImageData(0, 0, lado, lado);
    const trincas: number[] = [];
    for (let i = 0; i < lado * lado; i++) {
      const cobertura = data[i * 4 + 3];
      if (cobertura > 16) trincas.push(Math.floor(i / lado), i % lado, cobertura);
    }
    mascara = Int16Array.from(trincas);
    mascaras.set(chave, mascara);
  }
  return mascara;
}

const cores = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  let c = cores.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [n >> 16, (n >> 8) & 255, n & 255];
    cores.set(hex, c);
  }
  return c;
}

/** Soma um caractere a uma imagem RGBA, por cima do que já está nela. */
export function carimbar(
  dados: Uint8ClampedArray,
  largura: number,
  altura: number,
  mascara: Int16Array,
  x0: number,
  y0: number,
  [r, g, b]: [number, number, number],
  opacidade: number,
): void {
  for (let i = 0; i < mascara.length; i += 3) {
    const y = y0 + mascara[i];
    const x = x0 + mascara[i + 1];
    if (x < 0 || y < 0 || x >= largura || y >= altura) continue;
    const o = (y * largura + x) * 4;
    const k = (mascara[i + 2] / 255) * opacidade;
    const embaixo = dados[o + 3];
    if (embaixo === 0) {
      dados[o] = r;
      dados[o + 1] = g;
      dados[o + 2] = b;
      dados[o + 3] = k * 255;
      continue;
    }
    const resto = (embaixo / 255) * (1 - k);
    const total = k + resto;
    dados[o] = (r * k + dados[o] * resto) / total;
    dados[o + 1] = (g * k + dados[o + 1] * resto) / total;
    dados[o + 2] = (b * k + dados[o + 2] * resto) / total;
    dados[o + 3] = total * 255;
  }
}

/** Apaga um disco da imagem, para abrir uma folga entre o chão e as figuras. */
export function recortar(
  dados: Uint8ClampedArray,
  largura: number,
  altura: number,
  cx: number,
  cy: number,
  raio: number,
): void {
  for (let y = Math.max(0, cy - raio); y <= Math.min(altura - 1, cy + raio); y++) {
    const meia = Math.floor(Math.sqrt(raio * raio - (y - cy) * (y - cy)));
    for (let x = Math.max(0, cx - meia); x <= Math.min(largura - 1, cx + meia); x++) {
      dados[(y * largura + x) * 4 + 3] = 0;
    }
  }
}

/**
 * Abre a folga de várias figuras. Os caracteres delas se sobrepõem muito, então
 * um disco por célula de meio raio basta, e o quadro fica bem mais barato.
 */
export function abrirFolga(
  dados: Uint8ClampedArray,
  largura: number,
  altura: number,
  centros: [x: number, y: number, raio: number][],
): void {
  const feitas = new Set<number>();
  for (const [x, y, raio] of centros) {
    const passo = Math.max(1, raio >> 1);
    const celula = passo * 1e10 + Math.floor(y / passo) * 1e5 + Math.floor(x / passo);
    if (feitas.has(celula)) continue;
    feitas.add(celula);
    recortar(dados, largura, altura, x, y, raio);
  }
}

interface Traco {
  /** parte de um objeto clicável, desenhada por cima do cenário */
  figura: boolean;
  ch: string;
  cor: string;
  x: number;
  y: number;
  prof: number;
  tamanho: number;
  opacidade: number;
}

/** De cada dez caracteres de um objeto, quantos são desenhados. O zoom usa todos. */
export function partesDaFigura(abre: number, meia: boolean): number {
  const noPanorama = meia ? 4 : 6;
  return noPanorama + (10 - noPanorama) * abre;
}

function montar(quadro: Quadro, destaque: IdObjeto | null) {
  const { pontos, vista, luz, paleta, largura, altura, meia } = quadro;
  const { girar, projetar } = criarProjetor(vista, largura, altura);
  const caixas: Partial<Record<IdObjeto, Caixa>> = {};
  const tracos: Traco[] = [];

  for (const p of pontos) {
    if (destaque && p.obj !== destaque) continue;
    const { x, y, prof, escala } = projetar(p.x, p.y, p.z);
    if (prof > vista.dist - 2) continue;
    const obj = p.obj;
    if (obj) {
      // a caixa do clique considera o objeto inteiro, mesmo o que não é desenhado
      const c = (caixas[obj] ??= [x, y, x, y]);
      c[0] = Math.min(c[0], x);
      c[1] = Math.min(c[1], y);
      c[2] = Math.max(c[2], x);
      c[3] = Math.max(c[3], y);
      // pequeno no panorama, o objeto fica mais legível com menos caracteres
      if (obj !== "lago" && p.ordem >= partesDaFigura(vista.abre, meia)) continue;
    } else if (meia && p.ordem % 2) {
      continue;
    }
    if (x < -20 || x > largura + 20 || y < -20 || y > altura + 20) continue;

    // no zoom, o que não é o objeto escolhido quase some
    const presenca = obj ? 1 - vista.abre + vista.abre * luz[obj] : 1 - 0.93 * vista.abre;
    if (presenca < 0.05) continue;
    const n = girar(p.nx, p.ny, p.nz);
    const claridade = Math.max(0, n[0] * -0.35 + n[1] * 0.7 + n[2] * 0.62);
    const base = obj ? 0.85 : p.tom === "terra" ? 0.34 : 0.5;
    const k = !obj ? (p.tom === "planta" ? 0.34 : 0.42) : obj === "lago" ? 0.3 : 0.25;
    tracos.push({
      figura: !!obj,
      ch: p.ch,
      cor: obj ? paleta[p.tom === "realce" ? "realce" : "objeto"][obj] : paleta[p.tom as "terra" | "sombra" | "planta"],
      x,
      y,
      prof,
      tamanho: Math.min(18, escala * k) * (destaque ? 1.2 : 1),
      opacidade: Math.min(1, base + claridade * 0.45 + (destaque ? 0.4 : 0)) * presenca,
    });
  }
  tracos.sort((a, b) => a.prof - b.prof);
  return { caixas, tracos };
}

/** Raio da folga, em relação ao tamanho do caractere da figura. */
const FOLGA = 1.1;

const imagens = new WeakMap<HTMLCanvasElement, ImageData>();

function pintar(g: CanvasRenderingContext2D, quadro: Quadro, tracos: Traco[]) {
  const tela = g.canvas;
  let imagem = imagens.get(tela);
  if (!imagem || imagem.width !== tela.width || imagem.height !== tela.height) {
    imagem = g.createImageData(tela.width, tela.height);
    imagens.set(tela, imagem);
  }
  const { data, width, height } = imagem;
  new Uint32Array(data.buffer).fill(0);
  // a imagem é em pixels da tela, e o quadro em pixels do CSS
  const escala = width / quadro.largura;
  const escrever = (t: Traco) => {
    const lado = Math.max(3, Math.round(t.tamanho * escala));
    const x0 = Math.round(t.x * escala - lado / 2);
    const y0 = Math.round(t.y * escala - lado / 2);
    carimbar(data, width, height, mascaraDe(t.ch, lado), x0, y0, rgb(t.cor), t.opacidade);
  };
  // primeiro o cenário, depois a folga em volta das figuras, por último elas
  for (const t of tracos) if (!t.figura) escrever(t);
  const figuras = tracos.filter((t) => t.figura);
  abrirFolga(
    data,
    width,
    height,
    figuras.map((t) => [Math.round(t.x * escala), Math.round(t.y * escala), Math.round(t.tamanho * escala * FOLGA)]),
  );
  figuras.forEach(escrever);
  g.putImageData(imagem, 0, 0);
}

/** Desenha o quadro inteiro e devolve a caixa de cada objeto, para o clique. */
export function desenharCena(g: CanvasRenderingContext2D, quadro: Quadro): Partial<Record<IdObjeto, Caixa>> {
  const { caixas, tracos } = montar(quadro, null);
  pintar(g, quadro, tracos);
  return caixas;
}

/** Acende só o objeto apontado, numa segunda camada, sem redesenhar a ilha. */
export function desenharDestaque(g: CanvasRenderingContext2D, quadro: Quadro, id: IdObjeto | null): void {
  // a cada quadro do movimento não há destaque, e limpar é bem mais barato que reenviar a imagem
  if (!id) {
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    return;
  }
  pintar(g, quadro, montar(quadro, id).tracos);
}
