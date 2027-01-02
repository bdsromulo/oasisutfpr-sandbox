/**
 * A ilha do Sobre sem tela nem React: os pontos que a desenham, a câmera, o acerto
 * do clique e a regra de quando ela aparece. Fica separado para ter teste em Node.
 *
 * O mundo tem y para cima. A ilha é um disco de raio 11,6 centrado na origem.
 */

export type IdObjeto = "lago" | "bau" | "placa" | "poco" | "coroa" | "caminho";
export type Tom = "terra" | "sombra" | "planta" | "objeto" | "realce";

export interface Ponto {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  ch: string;
  tom: Tom;
  obj: IdObjeto | null;
  /** 0 a 9. Serve para desenhar só uma parte dos pontos sem sortear de novo. */
  ordem: number;
}

export interface Objeto {
  id: IdObjeto;
  /** número da seção do Sobre que o objeto abre */
  numero: string;
  nome: string;
  /** texto do menu e da etiqueta na ilha */
  rotulo: string;
  centro: [number, number, number];
  dist: number;
  pitch: number;
  yaw: number;
  /** altura do mundo em que a etiqueta é presa */
  alturaMarca: number;
}

export interface Vista {
  tx: number;
  ty: number;
  tz: number;
  dist: number;
  yaw: number;
  pitch: number;
  /** 0 no panorama, 1 no zoom de um objeto */
  abre: number;
}

export type Caixa = [number, number, number, number];

export const OBJETOS: readonly Objeto[] = [
  { id: "lago", numero: "01", nome: "Lago", rotulo: "A proposta", centro: [0, 0, -0.5], dist: 15, pitch: 0.75, yaw: 0, alturaMarca: 1.4 },
  { id: "bau", numero: "02", nome: "Baú", rotulo: "Dados locais", centro: [-7, 0.52, 2.4], dist: 8.84, pitch: 0.34, yaw: 0.45, alturaMarca: 1.35 },
  { id: "placa", numero: "03", nome: "Placa", rotulo: "Código aberto", centro: [7, 0.95, -2.8], dist: 9.5, pitch: 0.16, yaw: -0.2, alturaMarca: 2 },
  { id: "poco", numero: "04", nome: "Poço", rotulo: "Gestão da Informação", centro: [-6, 0.98, -4.6], dist: 10, pitch: 0.28, yaw: 0.25, alturaMarca: 2 },
  { id: "coroa", numero: "05", nome: "Coroa", rotulo: "Créditos", centro: [6.2, 0.6, 4.4], dist: 7.54, pitch: 0.35, yaw: -0.35, alturaMarca: 1.25 },
  { id: "caminho", numero: "06", nome: "Caminho de pedras", rotulo: "Roadmap", centro: [-1.4, 0.3, 7], dist: 21, pitch: 0.85, yaw: 0.3, alturaMarca: 1 },
];

export const PANORAMA: Vista = { tx: 0, ty: 0.2, tz: 0, dist: 37, yaw: 0, pitch: 0.56, abre: 0 };

/** Altura, em pixels, da área que mostra o objeto aproximado. */
export const ALTURA_DO_ZOOM = 340;

export const CONSULTA_TELA = "(min-width: 1024px) and (pointer: fine)";
export const CONSULTA_MOVIMENTO = "(prefers-reduced-motion: reduce)";

const LAGOA = { x: 0, z: -0.5, r: 2.3 };
const RAIO_DA_ILHA = 11.6;

/** Objetos desenhados grandes e encolhidos em torno do próprio pé. */
const ESCALAS: Partial<Record<IdObjeto, number>> = { bau: 0.52, placa: 0.5, poco: 0.5, coroa: 0.52 };

/** mulberry32: com semente fixa, a ilha é a mesma em toda visita. */
function sorteador(semente: number): () => number {
  let a = semente;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function criarIlha(): Ponto[] {
  const acaso = sorteador(23);
  const entre = (a: number, b: number) => a + acaso() * (b - a);
  const um = (texto: string) => texto[Math.floor(acaso() * texto.length)];
  const VOLTA = Math.PI * 2;
  const pontos: Ponto[] = [];

  /** O pé é o ponto em torno do qual o objeto encolhe. */
  function criar(
    obj: IdObjeto | null,
    tom: Tom,
    x: number,
    y: number,
    z: number,
    ch: string,
    normal: [number, number, number] = [0, 1, 0],
  ) {
    const k = obj ? ESCALAS[obj] : undefined;
    if (obj && k) {
      const [cx, , cz] = OBJETOS.find((o) => o.id === obj)!.centro;
      x = cx + (x - cx) * k;
      z = cz + (z - cz) * k;
      y *= k;
    }
    const [nx, ny, nz] = normal;
    pontos.push({ obj, tom, x, y, z, ch, nx, ny, nz, ordem: pontos.length % 10 });
  }
  const centroDe = (id: IdObjeto) => OBJETOS.find((o) => o.id === id)!.centro;

  // terra em grade regular, sem a lagoa: lê como superfície, e não como chuvisco
  const PASSO = 0.44;
  for (let linha = 0; linha * PASSO * 0.866 <= 2 * RAIO_DA_ILHA; linha++) {
    const z = -RAIO_DA_ILHA + linha * PASSO * 0.866;
    for (let x = -RAIO_DA_ILHA + (linha % 2) * (PASSO / 2); x <= RAIO_DA_ILHA; x += PASSO) {
      if (Math.hypot(x, z) > RAIO_DA_ILHA - 0.3 || Math.hypot(x - LAGOA.x, z - LAGOA.z) < LAGOA.r + 0.4) continue;
      criar(null, "terra", x, 0, z, "·");
    }
  }
  // a beira, que dá o contorno da ilha
  for (let i = 0; i < 260; i++) {
    const a = (i / 260) * VOLTA;
    criar(null, "sombra", Math.cos(a) * RAIO_DA_ILHA, 0, Math.sin(a) * RAIO_DA_ILHA, "=");
  }
  // o lado de baixo da ilha, um cone em camadas
  for (let camada = 1; camada <= 9; camada++) {
    const h = (camada / 10) ** 1.4;
    const raio = RAIO_DA_ILHA * (1 - h);
    const quantos = Math.round(raio * 11);
    for (let i = 0; i < quantos; i++) {
      const a = ((i + (camada % 2) / 2) / quantos) * VOLTA;
      const d = raio * (1 + 0.05 * Math.sin(a * 7 + h * 22));
      criar(null, "sombra", Math.cos(a) * d, -h * 7 - 0.2, Math.sin(a) * d, "|", [Math.cos(a), -0.2, Math.sin(a)]);
    }
  }
  // palmeiras: x, z, altura, inclinação
  for (const [px, pz, alt, incl] of [[-2.6, -8, 4.6, -0.9], [2.6, -8.4, 3.6, 0.8], [9.6, 1.4, 3.4, 0.9], [-10, -1.2, 3, -0.7]]) {
    for (let i = 0; i < 110; i++) {
      const k = acaso();
      const a = entre(0, VOLTA);
      const d = 0.24 - k * 0.08;
      criar(null, "planta", px + incl * k * k + Math.cos(a) * d, k * alt, pz + Math.sin(a) * d, um("|[]"), [Math.cos(a), 0, Math.sin(a)]);
    }
    for (let i = 0; i < 380; i++) {
      const a = (Math.floor(acaso() * 8) / 8) * VOLTA + alt;
      const k = acaso();
      const largura = (1 - k) * 0.4 + 0.04;
      const l = entre(-largura, largura);
      const q = k * 2.6;
      criar(
        null,
        "planta",
        px + incl + Math.cos(a) * q - Math.sin(a) * l,
        alt + Math.sin(q) * 0.8 - k * 0.9,
        pz + Math.sin(a) * q + Math.cos(a) * l,
        um("{}()<>"),
      );
    }
  }

  // 01 lago
  for (let i = 0; i < 2300; i++) {
    const a = entre(0, VOLTA);
    const d = Math.sqrt(acaso()) * LAGOA.r;
    criar("lago", "objeto", LAGOA.x + Math.cos(a) * d, 0.08 + Math.sin(d * 4.5) * 0.08, LAGOA.z + Math.sin(a) * d, um("~~≈-"));
  }
  for (let i = 0; i < 420; i++) {
    const a = entre(0, VOLTA);
    criar(
      "lago",
      "realce",
      LAGOA.x + Math.cos(a) * (LAGOA.r + entre(0, 0.3)),
      entre(0, 0.25),
      LAGOA.z + Math.sin(a) * (LAGOA.r + entre(0, 0.3)),
      um("o0@"),
    );
  }

  // 02 baú
  {
    const [cx, , cz] = centroDe("bau");
    const L = 1.5;
    const A = 1.4;
    const P = 0.95;
    const cinta = (x: number) => Math.abs(Math.abs(x) - L * 0.62) < 0.13;
    for (let i = 0; i < 1300; i++) {
      const face = i % 5;
      const x = entre(-L, L);
      const y = entre(0, A - 0.2);
      const z = entre(-P, P);
      if (face < 2) {
        const f = face ? 1 : -1;
        criar("bau", cinta(x) ? "realce" : "objeto", cx + x, y, cz + f * P, cinta(x) ? "|" : um("==-"), [0, 0, f]);
      } else if (face === 2) {
        const f = i % 2 ? 1 : -1;
        criar("bau", "objeto", cx + f * L, y, cz + z, um("=#"), [f, 0, 0]);
      } else {
        const a = entre(0, Math.PI);
        criar(
          "bau",
          cinta(x) ? "realce" : "objeto",
          cx + x,
          A + Math.sin(a) * P * 0.85,
          cz + Math.cos(a) * P,
          cinta(x) ? "|" : um("~-="),
          [0, Math.sin(a), Math.cos(a)],
        );
      }
    }
    for (let i = 0; i < 240; i++) {
      const f = i % 2 ? 1 : -1;
      criar("bau", "realce", cx + entre(-L, L), A + 0.04, cz + f * (P + 0.03), "=", [0, 0, f]);
    }
    for (let i = 0; i < 90; i++) {
      criar("bau", "realce", cx + entre(-0.22, 0.22), A - 0.25 + entre(-0.28, 0.2), cz + P + 0.08, "@", [0, 0, 1]);
    }
  }

  // 03 placa </>
  {
    const [cx, , cz] = centroDe("placa");
    const frente: [number, number, number] = [0, 0, 1];
    for (let i = 0; i < 220; i++) criar("placa", "objeto", cx + entre(-0.14, 0.14), entre(0, 1.6), cz + entre(-0.14, 0.14), um("|!"), frente);
    for (let i = 0; i < 520; i++) criar("placa", "objeto", cx + entre(-2, 2), entre(1.5, 3.7), cz, um(".:"), frente);
    for (let i = 0; i < 150; i++) {
      criar("placa", "objeto", cx + entre(-2, 2), i % 2 ? 1.5 : 3.7, cz + 0.05, "=", frente);
      criar("placa", "objeto", cx + (i % 2 ? 2 : -2), entre(1.5, 3.7), cz + 0.05, "|", frente);
    }
    const tracos = [[-0.75, 3.2, -1.5, 2.6], [-1.5, 2.6, -0.75, 2], [0.75, 3.2, 1.5, 2.6], [1.5, 2.6, 0.75, 2], [0.3, 3.35, -0.3, 1.85]];
    for (let i = 0; i < 600; i++) {
      const [x1, y1, x2, y2] = tracos[i % 5];
      const k = acaso();
      criar("placa", "realce", cx + x1 + (x2 - x1) * k + entre(-0.09, 0.09), y1 + (y2 - y1) * k + entre(-0.07, 0.07), cz + 0.15, um("#<>/"), frente);
    }
  }

  // 04 poço
  {
    const [cx, , cz] = centroDe("poco");
    for (let i = 0; i < 700; i++) {
      const a = entre(0, VOLTA);
      const y = entre(0, 1.2);
      criar("poco", "objeto", cx + Math.cos(a) * 1.35, y, cz + Math.sin(a) * 1.35, Math.floor(y * 4) % 2 ? "#" : "=", [Math.cos(a), 0, Math.sin(a)]);
    }
    for (let i = 0; i < 160; i++) {
      const a = entre(0, VOLTA);
      const d = entre(0, 1.2);
      criar("poco", "realce", cx + Math.cos(a) * d, 1, cz + Math.sin(a) * d, "~");
    }
    for (let i = 0; i < 200; i++) {
      criar("poco", "realce", cx + (i % 2 ? 1.2 : -1.2) + entre(-0.09, 0.09), entre(1.2, 3), cz + entre(-0.09, 0.09), "|", [0, 0, 1]);
    }
    for (let i = 0; i < 620; i++) {
      const f = i % 2 ? 1 : -1;
      const k = acaso();
      criar("poco", "objeto", cx + entre(-1.7, 1.7), 3.9 - k, cz + f * k * 1.3, um("/\\^"), [0, 0.8, f * 0.6]);
    }
  }

  // 05 coroa caída no chão
  {
    const [cx, , cz] = centroDe("coroa");
    const R = 1.35;
    for (let i = 0; i < 1300; i++) {
      const a = entre(0, VOLTA);
      const fase = Math.abs((((a / VOLTA) * 6) % 1) - 0.5) * 2;
      const topo = 0.75 + Math.pow(fase, 1.6) * 1.15;
      const y = entre(0.1, topo);
      criar("coroa", "objeto", cx + Math.cos(a) * R, y, cz + Math.sin(a) * R, y < 0.35 || y > topo - 0.13 ? "=" : um("#$+*"), [Math.cos(a), 0.15, Math.sin(a)]);
    }
    for (let j = 0; j < 6; j++) {
      for (let i = 0; i < 40; i++) {
        const a = (j / 6) * VOLTA;
        criar(
          "coroa",
          "realce",
          cx + Math.cos(a) * R + entre(-0.17, 0.17),
          2.05 + entre(-0.17, 0.17),
          cz + Math.sin(a) * R + entre(-0.17, 0.17),
          "@",
          [Math.cos(a), 0.6, Math.sin(a)],
        );
      }
    }
  }

  // 06 caminho de pedras: as sete primeiras já percorridas, as outras por vir
  for (let m = 0; m < 10; m++) {
    const k = m / 9;
    const cx = -3.6 + Math.sin(k * 4.4) * 1.5 + k * 2.6;
    const cz = 10.2 - k * 6.4;
    for (let i = 0; i < 110; i++) {
      const a = entre(0, VOLTA);
      const d = Math.sqrt(acaso()) * 0.34;
      criar("caminho", "objeto", cx + Math.cos(a) * d, 0.25, cz + Math.sin(a) * d, m < 7 ? um("#=@") : um(":."));
    }
  }

  return pontos;
}

export function vistaDe(numero: string | null): Vista {
  const o = OBJETOS.find((obj) => obj.numero === numero);
  if (!o) return { ...PANORAMA };
  const [tx, ty, tz] = o.centro;
  return { tx, ty, tz, dist: o.dist, yaw: o.yaw, pitch: o.pitch, abre: 1 };
}

/**
 * Projeção de uma vista já calculada, para não refazer senos e cossenos a cada
 * um dos milhares de pontos de um quadro.
 */
export function criarProjetor(v: Vista, largura: number, altura: number) {
  const cg = Math.cos(v.yaw);
  const sg = Math.sin(v.yaw);
  const ci = Math.cos(v.pitch);
  const si = Math.sin(v.pitch);
  const meioY = (altura / 2 - 30) * (1 - v.abre) + (ALTURA_DO_ZOOM / 2) * v.abre;
  const foco = (1250 * largura) / 1200;

  const girar = (x: number, y: number, z: number): [number, number, number] => {
    const x1 = x * cg - z * sg;
    const z1 = x * sg + z * cg;
    return [x1, y * ci - z1 * si, y * si + z1 * ci];
  };
  const projetar = (x: number, y: number, z: number) => {
    const [a, b, prof] = girar(x - v.tx, y - v.ty, z - v.tz);
    const escala = foco / (v.dist - prof);
    return { x: largura / 2 + a * escala, y: meioY - b * escala, prof, escala };
  };
  return { girar, projetar };
}

export function projetar(v: Vista, x: number, y: number, z: number, largura: number, altura: number) {
  return criarProjetor(v, largura, altura).projetar(x, y, z);
}

/** Altura do palco no panorama, para caber numa tela baixa sem ficar enorme numa alta. */
export function alturaDoPalco(alturaDaJanela: number): number {
  return Math.min(620, Math.max(440, alturaDaJanela - 260));
}

/**
 * Quanto rolar a página para o desenho aparecer. Com uma seção aberta o menu vai
 * ao topo, para o texto caber embaixo do desenho. No panorama rola só o que falta
 * para a ilha inteira caber, sem passar do menu.
 */
export function rolagemDaIlha(menuAteOTopo: number, sobraEmbaixo: number, comSecao: boolean): number {
  if (comSecao || menuAteOTopo < 0) return menuAteOTopo;
  return Math.max(0, Math.min(sobraEmbaixo, menuAteOTopo));
}

export function objetoNoPonto(
  caixas: Partial<Record<IdObjeto, Caixa>>,
  x: number,
  y: number,
  folga = 14,
): IdObjeto | null {
  for (const { id } of OBJETOS) {
    const c = caixas[id];
    if (c && x >= c[0] - folga && x <= c[2] + folga && y >= c[1] - folga && y <= c[3] + folga) return id;
  }
  return null;
}

export function podeMostrarIlha(beta: boolean, combina: (consulta: string) => boolean): boolean {
  return beta && combina(CONSULTA_TELA) && !combina(CONSULTA_MOVIMENTO);
}
