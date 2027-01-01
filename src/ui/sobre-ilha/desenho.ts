/**
 * Desenho da ilha em canvas, um caractere por ponto. Não guarda estado além dos
 * caracteres já rasterizados. A escala da tela fica por conta de quem chama.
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

/** Terra em branco e cinza. Só o que é clicável tem cor. */
export const PALETA_ESCURA: Paleta = {
  fundo: "#09090b",
  terra: "#f4f4f5",
  sombra: "#7a7a83",
  planta: "#d4d4d8",
  objeto: { lago: "#52b6ee", bau: "#fecd0f", placa: "#5fd08a", poco: "#f2994a", coroa: "#f2545b", caminho: "#c4a3f7" },
  realce: { lago: "#b9e0f7", bau: "#fff0b0", placa: "#c7f5da", poco: "#ffd3a8", coroa: "#ffc2c5", caminho: "#e4d6fb" },
};

export const PALETA_CLARA: Paleta = {
  fundo: "#fafafa",
  terra: "#52525b",
  sombra: "#a1a1aa",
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
  /** desenha o terreno pela metade, para aliviar a máquina durante o movimento */
  meia: boolean;
}

const LADO = 32;
const atlas = new Map<string, HTMLCanvasElement>();

/** `fillText` é caro. Cada caractere de cada cor é rasterizado uma vez só. */
function letra(ch: string, cor: string): HTMLCanvasElement {
  const chave = ch + cor;
  let tela = atlas.get(chave);
  if (!tela) {
    tela = document.createElement("canvas");
    tela.width = LADO;
    tela.height = LADO;
    const g = tela.getContext("2d")!;
    g.font = `700 30px ui-monospace, "Cascadia Mono", Consolas, monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = cor;
    g.fillText(ch, LADO / 2, 17);
    atlas.set(chave, tela);
  }
  return tela;
}

interface Traco {
  ch: string;
  cor: string;
  x: number;
  y: number;
  prof: number;
  tamanho: number;
  opacidade: number;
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
      if (obj !== "lago" && p.ordem >= 4 + 6 * vista.abre) continue;
    } else if (meia && p.ordem % 2) {
      continue;
    }
    if (x < -20 || x > largura + 20 || y < -20 || y > altura + 20) continue;

    // no zoom, o que não é o objeto escolhido quase some
    const presenca = obj ? 1 - vista.abre + vista.abre * luz[obj] : 1 - 0.93 * vista.abre;
    if (presenca < 0.05) continue;
    const n = girar(p.nx, p.ny, p.nz);
    const claridade = Math.max(0, n[0] * -0.35 + n[1] * 0.7 + n[2] * 0.62);
    const base = obj ? 0.72 : p.tom === "terra" ? 0.34 : 0.5;
    const k = !obj ? 0.34 : obj === "lago" ? 0.3 : 0.23;
    tracos.push({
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

function pintar(g: CanvasRenderingContext2D, quadro: Quadro, tracos: Traco[]) {
  g.clearRect(0, 0, quadro.largura, quadro.altura);
  for (const t of tracos) {
    g.globalAlpha = t.opacidade;
    g.drawImage(letra(t.ch, t.cor), t.x - t.tamanho / 2, t.y - t.tamanho / 2, t.tamanho, t.tamanho);
  }
  g.globalAlpha = 1;
}

/** Desenha o quadro inteiro e devolve a caixa de cada objeto, para o clique. */
export function desenharCena(g: CanvasRenderingContext2D, quadro: Quadro): Partial<Record<IdObjeto, Caixa>> {
  const { caixas, tracos } = montar(quadro, null);
  pintar(g, quadro, tracos);
  return caixas;
}

/** Acende só o objeto apontado, numa segunda camada, sem redesenhar a ilha. */
export function desenharDestaque(g: CanvasRenderingContext2D, quadro: Quadro, id: IdObjeto | null): void {
  pintar(g, quadro, id ? montar(quadro, id).tracos : []);
}
