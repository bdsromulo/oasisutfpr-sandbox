# Sobre com a ilha em ASCII, plano de implementação (TASK-125)

> **Descartada pelo dono em 01/01/2027.** A ilha foi retirada do sandbox. Este documento fica só como registro.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** No beta e no computador, o Sobre vira uma ilha desenhada com caracteres, em que cada objeto abre uma seção.

**Architecture** O texto continua em `TelaSobre.tsx`, exposto como lista de seções. Uma pasta nova `src/ui/sobre-ilha/` separa a lógica sem DOM (pontos, câmera, clique), o desenho em canvas e o componente React. `SobreDoProjeto` escolhe entre a ilha e a tela atual, e a ilha entra por `import()`.

**Tech Stack** React 19, TypeScript, Tailwind v4, canvas 2D, `animejs` 5, Vitest em ambiente Node.

**Spec** `docs/superpowers/specs/2027-01-01-sobre-ilha-design.md`

## Global Constraints

- Partir de `sandbox/main`. A `main` local está atrasada.
- A ilha só aparece com `__OASIS_BETA__`, janela de 1024 px ou mais, ponteiro fino e sem `prefers-reduced-motion`. Fora disso, o Sobre de hoje, sem mudança.
- Nenhuma frase do Sobre muda. `TelaSobre` é chamada como função pelos testes e não pode usar hooks.
- Única dependência nova `animejs` (`^5.1.0`), fora do JavaScript inicial. Teto de 300 KiB gzip.
- Sem Three.js, sem CDN, sem rede.
- `tests/sobriedade-ui.test.ts` continua passando (sem emoji, degradê, blur, `transition-all`, escala no hover, peso 800/900).
- Código e comentários em português. Texto visível sem travessão.
- Commits só com a autoria do dono, sem `Co-Authored-By` nem crédito de IA.

## Review Focus

1. Janela encolhida abaixo de 1024 px, ou "reduzir movimento" ligado, com uma seção aberta. Volta o Sobre de hoje e o voltar do navegador continua coerente (Tasks 5 e 6).
2. O pedaço da ilha não carrega (sem rede ou site publicado de novo). Aparece o Sobre de hoje (Task 5).
3. Cliques seguidos em vários itens durante o movimento. A câmera termina no último escolhido (Task 6).
4. Troca de tema com a ilha aberta. Redesenha com cores legíveis no claro (Task 3).
5. Tela baixa, como 1366 por 650. A ilha cabe e o objeto em zoom não é cortado (Task 2).

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/ui/telas/TelaSobre.tsx` (modificar) | Exporta seções, capa, contato e fecho |
| `src/ui/telas/NavegacaoSecoes.tsx` (modificar) | Barra de seções reaproveitável |
| `src/ui/telas/SobreDoProjeto.tsx` (criar) | Escolhe ilha ou tela atual |
| `src/ui/sobre-ilha/motor.ts` (criar) | Pontos, câmera, clique, condição de exibição |
| `src/ui/sobre-ilha/desenho.ts` (criar) | Paletas e desenho no canvas |
| `src/ui/sobre-ilha/IlhaSobre.tsx` (criar) | Componente da ilha |
| `src/ui/App.tsx` (modificar, perto da linha 2170) | Usa `SobreDoProjeto` |

---

### Task 1: Seções do Sobre como dados

**Files**
- Modify: `src/ui/telas/TelaSobre.tsx`, `src/ui/telas/NavegacaoSecoes.tsx`, `Tasks.md`
- Test: `tests/sobre-secoes.test.ts`

**Interfaces**
- Produces
  - `interface SecaoDoSobre { numero: string; titulo: string; descricao: string; conteudo: ReactNode }`
  - `secoesDoSobre(props: { onAbrirGestaoInformacao: () => void }): SecaoDoSobre[]`
  - `Secao(props: { numero: string; titulo: string; descricao?: string; children: ReactNode })`
  - `CapaDoSobre(props: { compacta?: boolean })`, `CartaoDeContato()`, `Fecho()` (linha de projeto independente e Isaías)
  - `BarraDeSecoes(props: { rotulo: string; itens: ItemSecao[]; ativa: string | null; onEscolher: (id: string) => void; acao?: ReactNode })`

- [ ] **Step 1: Preparar a branch**

```powershell
git fetch sandbox main
```

```powershell
git worktree add .claude/worktrees/sobre-ilha -b task-125-sobre-ilha sandbox/main
```

Entrar na worktree, rodar `npm ci` e copiar a spec e este plano da checkout principal. Conferir que `TASK-125` está livre em `Tasks.md` e no backlog. Registrar a tarefa em `Tasks.md` e abrir a issue no backlog privado (etiquetas `site`, `fazendo`), seguindo o README de lá.

- [ ] **Step 2: Guardar o HTML atual para comparar**

Criar `tests/_sobre-antes.test.ts` temporário que grava `renderToStaticMarkup(TelaSobre({ onAbrirGestaoInformacao: () => undefined }))` em `sobre-antes.html` na raiz, e rodar com `npx vitest run tests/_sobre-antes.test.ts`.

- [ ] **Step 3: Escrever o teste que falha**

```ts
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { secoesDoSobre, TelaSobre } from "../src/ui/telas/TelaSobre";

const nada = { onAbrirGestaoInformacao: () => undefined };

describe("seções do Sobre", () => {
  it("expõe as seis seções na ordem da tela", () => {
    expect(secoesDoSobre(nada).map((s) => `${s.numero} ${s.titulo}`)).toEqual([
      "01 A proposta do site",
      "02 Política de dados locais",
      "03 Projeto de código aberto",
      "04 Gestão da Informação do projeto",
      "05 Créditos",
      "06 Roadmap",
    ]);
  });

  it("a tela atual continua com as seis âncoras", () => {
    const html = renderToStaticMarkup(TelaSobre(nada));
    for (const n of ["01", "02", "03", "04", "05", "06"]) expect(html).toContain(`id="sobre-${n}"`);
  });
});
```

- [ ] **Step 4: Rodar e ver falhar** com `npx vitest run tests/sobre-secoes.test.ts`. Esperado `secoesDoSobre is not a function`.

- [ ] **Step 5: Refatorar**

Mover o conteúdo de cada `<Secao>` para `secoesDoSobre`, sem tocar no texto. `TelaSobre` passa a mapear a lista. O menu mantém os rótulos curtos de `SECOES` ("Código aberto", "Gestão da Informação"), diferentes dos títulos das seções. `MenuSecoes` passa a desenhar com `BarraDeSecoes`. `CapaDoSobre` sem `compacta` gera o mesmo HTML de hoje. Com `compacta`, sai o selo, título e epígrafe ficam lado a lado, o parágrafo continua embaixo e o espaçamento é `p-4`. `BarraDeSecoes` não desenha o número quando ele é vazio.

- [ ] **Step 6: Comparar o HTML**

Repetir o Step 2 gravando em `sobre-depois.html` e rodar `git diff --no-index sobre-antes.html sobre-depois.html`. Esperado nenhuma diferença. Apagar o teste temporário e os dois HTML.

- [ ] **Step 7: Rodar a suíte** com `npm test`. Esperado tudo passando, inclusive os cinco testes que leem `TelaSobre`.

- [ ] **Step 8: Commit** `refactor(sobre): seções como lista, sem mudança na tela (TASK-125)`

---

### Task 2: Motor da ilha

**Files**
- Create: `src/ui/sobre-ilha/motor.ts`
- Test: `tests/sobre-ilha-motor.test.ts`

**Interfaces**
- Consumes: nada
- Produces

```ts
export type IdObjeto = "lago" | "bau" | "placa" | "poco" | "coroa" | "caminho";
export type Tom = "terra" | "sombra" | "planta" | "objeto" | "realce";
export interface Ponto { x: number; y: number; z: number; nx: number; ny: number; nz: number; ch: string; tom: Tom; obj: IdObjeto | null; ordem: number }
export interface Objeto { id: IdObjeto; numero: string; nome: string; rotulo: string; centro: [number, number, number]; dist: number; pitch: number; yaw: number; alturaMarca: number }
export interface Vista { tx: number; ty: number; tz: number; dist: number; yaw: number; pitch: number; abre: number }
export type Caixa = [number, number, number, number];
export const OBJETOS: readonly Objeto[];
export const PANORAMA: Vista;
export const ALTURA_DO_ZOOM = 340;
export function criarIlha(): Ponto[];
export function vistaDe(numero: string | null): Vista;
export function projetar(v: Vista, x: number, y: number, z: number, largura: number, altura: number): { x: number; y: number; prof: number; escala: number };
export function alturaDoPalco(alturaDaJanela: number): number; // min(620, max(440, h - 260))
export function objetoNoPonto(caixas: Partial<Record<IdObjeto, Caixa>>, x: number, y: number, folga?: number): IdObjeto | null; // folga 14
export function podeMostrarIlha(beta: boolean, combina: (consulta: string) => boolean): boolean;
export const CONSULTA_TELA = "(min-width: 1024px) and (pointer: fine)";
export const CONSULTA_MOVIMENTO = "(prefers-reduced-motion: reduce)";
```

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { describe, expect, it } from "vitest";
import { secoesDoSobre } from "../src/ui/telas/TelaSobre";
import * as m from "../src/ui/sobre-ilha/motor";

const ilha = m.criarIlha();

describe("pontos da ilha", () => {
  it("é a mesma em toda visita", () => expect(m.criarIlha()).toEqual(ilha));
  it("tem um objeto para cada seção do Sobre", () => {
    const secoes = secoesDoSobre({ onAbrirGestaoInformacao: () => undefined });
    expect(m.OBJETOS.map((o) => o.numero)).toEqual(secoes.map((s) => s.numero));
    for (const o of m.OBJETOS) expect(ilha.filter((p) => p.obj === o.id).length, o.id).toBeGreaterThanOrEqual(500);
  });
  it("não põe terra dentro da lagoa nem fora da ilha", () => {
    for (const p of ilha.filter((p) => p.tom === "terra")) {
      expect(Math.hypot(p.x, p.z + 0.5)).toBeGreaterThanOrEqual(2.7);
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(11.6);
    }
  });
});

describe("câmera", () => {
  it("volta ao panorama sem seção", () => expect(m.vistaDe(null)).toEqual(m.PANORAMA));
  it("centra o objeto na área de zoom", () => {
    for (const o of m.OBJETOS) {
      const p = m.projetar(m.vistaDe(o.numero), ...o.centro, 1120, 600);
      expect(p.x).toBeCloseTo(560, 0);
      expect(p.y).toBeCloseTo(m.ALTURA_DO_ZOOM / 2, 0);
    }
  });
  it.each([[992, 440], [1120, 620]])("não corta o objeto em zoom com %i por %i", (largura, altura) => {
    for (const o of m.OBJETOS) {
      const ys = ilha.filter((p) => p.obj === o.id).map((p) => m.projetar(m.vistaDe(o.numero), p.x, p.y, p.z, largura, altura).y);
      expect(Math.min(...ys), o.id).toBeGreaterThanOrEqual(0);
      expect(Math.max(...ys), o.id).toBeLessThanOrEqual(m.ALTURA_DO_ZOOM);
    }
  });
  it("mostra todos os objetos no panorama de uma tela baixa", () => {
    const altura = m.alturaDoPalco(650);
    expect(altura).toBe(440);
    for (const o of m.OBJETOS) {
      const p = m.projetar(m.PANORAMA, ...o.centro, 992, altura);
      expect(p.x > 0 && p.x < 992 && p.y > 0 && p.y < altura, o.id).toBe(true);
    }
  });
});

describe("clique e exibição", () => {
  it("acerta o objeto com 14 px de folga", () => {
    expect(m.objetoNoPonto({ bau: [100, 100, 140, 130] }, 150, 120)).toBe("bau");
    expect(m.objetoNoPonto({ bau: [100, 100, 140, 130] }, 160, 120)).toBeNull();
  });
  it.each([
    [true, true, false, true],
    [false, true, false, false],
    [true, false, false, false],
    [true, true, true, false],
  ])("beta %s, computador %s, menos movimento %s", (beta, tela, menos, esperado) => {
    const combina = (q: string) => (q === m.CONSULTA_TELA ? tela : menos);
    expect(m.podeMostrarIlha(beta, combina)).toBe(esperado);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar** com `npx vitest run tests/sobre-ilha-motor.test.ts`. Esperado módulo inexistente.

- [ ] **Step 3: Implementar `motor.ts`**

Gerador com semente 23 (mulberry32). Projeção nesta ordem. Transladar pelo alvo, girar em `yaw` no eixo y, inclinar em `pitch`, `escala = 1250 * (largura / 1200) / (dist - prof)`, `x = largura/2 + a*escala`, `y = meioY - b*escala`, com `meioY = (altura/2 - 30) * (1 - abre) + (ALTURA_DO_ZOOM/2) * abre`.

`PANORAMA` é alvo (0, 0.2, 0), dist 37, yaw 0, pitch 0.56, abre 0. `vistaDe(numero)` usa o `centro` do objeto como alvo, com `abre` 1.

| id | nº | nome | centro | dist | pitch | yaw | alturaMarca |
|---|---|---|---|---|---|---|---|
| lago | 01 | Lago | (0, 0, -0.5) | 15 | 0.75 | 0 | 1.4 |
| bau | 02 | Baú | (-7, 0.52, 2.4) | 8.84 | 0.34 | 0.45 | 1.35 |
| placa | 03 | Placa | (7, 0.95, -2.8) | 9.5 | 0.16 | -0.2 | 2 |
| poco | 04 | Poço | (-6, 0.98, -4.6) | 10 | 0.28 | 0.25 | 2 |
| coroa | 05 | Coroa | (6.2, 0.6, 4.4) | 7.54 | 0.35 | -0.35 | 1.25 |
| caminho | 06 | Caminho de pedras | (-1.4, 0.3, 7) | 21 | 0.85 | 0.3 | 1 |

`rotulo`, usado no menu e nas etiquetas da ilha, na ordem: A proposta, Dados locais, Código aberto, Gestão da Informação, Créditos, Roadmap. `nome` é o do objeto e entra no `aria-label` da etiqueta. O menu da tela atual não muda.

Geometria, com a quantidade de pontos e os caracteres. Baú, placa, poço e coroa são desenhados no tamanho abaixo e depois encolhidos em torno de (cx, 0, cz) por 0.52, 0.5, 0.5 e 0.52.

| Parte | Forma | Pontos | Caracteres |
|---|---|---|---|
| terra | disco raio 11.6, y ±0.05, sem a lagoa (raio 2.7) | 6200 | `. . : · , '` |
| sombra | cone invertido, `h = 1 - √u`, raio `11.6(1-h)(1 + 0.07 sin(7a + 22h))`, `y = -7h - 0.2` | 3400 | `/ \ : \| ;` |
| planta, palmeiras em (x, z, altura, inclinação) (-2.6,-8,4.6,-0.9) (2.6,-8.4,3.6,0.8) (9.6,1.4,3.4,0.9) (-10,-1.2,3,-0.7) | tronco afinando e 8 folhas em arco de comprimento 2.6 | 110 e 380 cada | `\| [ ]` e `{ } ( ) < >` |
| lago | água raio 2.3 com ondas `0.08 sin(4.5d)`, borda de pedras (realce) | 2300 e 420 | `~ ~ ≈ -` e `o 0 @` |
| baú | corpo 3 × 1.2 × 1.9, fresta até a altura 1.4, tampa em meio cilindro raio 0.81, cintas em `\|x\| = 0.93` (realce), aro da tampa e fecho (realce) | 1300, 240 e 90 | `= - # ~`, `\|`, `=`, `@` |
| placa | poste de altura 1.6, quadro x ±2 e y de 1.5 a 3.7, moldura, sinal `</>` (realce) pelos segmentos (-0.75,3.2 a -1.5,2.6), (-1.5,2.6 a -0.75,2), (0.75,3.2 a 1.5,2.6), (1.5,2.6 a 0.75,2), (0.3,3.35 a -0.3,1.85) | 220, 520, 150 e 600 | `\| !`, `. :`, `= \|`, `# < > /` |
| poço | parede raio 1.35 e altura 1.2, água, dois esteios até 3, telhado de duas águas de 2.9 a 3.9 | 700, 160, 200 e 620 | `# =`, `~`, `\|`, `/ \ ^` |
| coroa | aro raio 1.35 com 6 pontas, topo `0.75 + fase^1.6 × 1.15`, 6 bolas (realce) na altura 2.05 | 1300 e 6 × 40 | `= # $ + *` e `@` |
| caminho | 10 pedras raio 0.34, `k = m/9`, `x = -3.6 + 1.5 sin(4.4k) + 2.6k`, `z = 10.2 - 6.4k`, altura 0.25 | 110 cada | `# = @` nas 7 primeiras, `: .` nas demais |

`ordem` é o índice do ponto módulo 10.

- [ ] **Step 4: Rodar os testes.** Esperado passar. Se o teste de corte falhar para um objeto, aumentar só o `dist` dele e atualizar a tabela.

- [ ] **Step 5: Commit** `feat(sobre): geometria, câmera e clique da ilha (TASK-125)`

---

### Task 3: Desenho e paletas

**Files**
- Create: `src/ui/sobre-ilha/desenho.ts`
- Test: `tests/sobre-ilha-desenho.test.ts`

**Interfaces**
- Consumes: tipos e `projetar` de `motor.ts`
- Produces

```ts
export interface Paleta { fundo: string; terra: string; sombra: string; planta: string; objeto: Record<IdObjeto, string>; realce: Record<IdObjeto, string> }
export const PALETA_ESCURA: Paleta;
export const PALETA_CLARA: Paleta;
export interface Quadro { pontos: Ponto[]; vista: Vista; luz: Record<IdObjeto, number>; paleta: Paleta; largura: number; altura: number; meia: boolean }
export function desenharCena(g: CanvasRenderingContext2D, quadro: Quadro): Partial<Record<IdObjeto, Caixa>>;
export function desenharDestaque(g: CanvasRenderingContext2D, quadro: Quadro, id: IdObjeto | null): void;
```

- [ ] **Step 1: Escrever o teste que falha**

```ts
import { describe, expect, it } from "vitest";
import { OBJETOS } from "../src/ui/sobre-ilha/motor";
import { PALETA_CLARA, PALETA_ESCURA } from "../src/ui/sobre-ilha/desenho";

const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
};

describe.each([["escuro", PALETA_ESCURA], ["claro", PALETA_CLARA]])("paleta do tema %s", (_, paleta) => {
  it("deixa cada objeto visível sobre o fundo", () => {
    for (const { id } of OBJETOS) expect(contraste(paleta.objeto[id], paleta.fundo), id).toBeGreaterThanOrEqual(3);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar** com `npx vitest run tests/sobre-ilha-desenho.test.ts`.

- [ ] **Step 3: Implementar `desenho.ts`**

Fundo escuro `#09090b` e claro `#fafafa`. Cores de objeto na tabela da spec. No escuro, terra `#f4f4f5`, sombra `#7a7a83`, planta `#d4d4d8`. No claro, `#52525b`, `#a1a1aa`, `#3f3f46`. O realce é um tom mais claro do objeto no escuro e mais escuro no claro.

Cada par de caractere e cor vira um canvas pequeno guardado num `Map`, com fonte `ui-monospace, "Cascadia Mono", Consolas, monospace`. O fundo do canvas fica transparente. Regras por ponto:

- Ordenar por profundidade. Descartar `prof > dist - 2`.
- Tamanho `min(18, escala × k)`, com `k` 0.34 no terreno, 0.3 no lago e 0.23 nos outros objetos.
- Luz `max(0, n · (-0.35, 0.7, 0.62))` com a normal já girada.
- Opacidade `min(1, base + luz × 0.45) × presença`, `base` 0.72 em objeto, 0.34 em terra e 0.5 no resto.
- Presença `1 - abre + abre × luz[id]` em objeto e `1 - 0.93 × abre` no resto. Abaixo de 0.05 não desenha.
- Objetos fora o lago desenham só `ordem < 4 + 6 × abre`.
- Com `meia`, terreno desenha só `ordem` par.

`desenharDestaque` limpa a segunda camada e redesenha só o objeto `id`, com tamanho 1.2 vez e opacidade somada de 0.4. A caixa devolvida por `desenharCena` considera todos os pontos do objeto.

- [ ] **Step 4: Rodar os testes** e `npx vitest run tests/sobriedade-ui.test.ts`. Esperado passar.

- [ ] **Step 5: Commit** `feat(sobre): desenho da ilha nos dois temas (TASK-125)`

---

### Task 4: Componente da ilha

**Files**
- Create: `src/ui/sobre-ilha/IlhaSobre.tsx`
- Modify: `package.json`, `package-lock.json`
- Test: `tests/sobre-ilha-tela.test.ts`

**Interfaces**
- Consumes: Tasks 1 a 3, `useCamadaHistorico` e `escDaCamada` de `../hooks/useCamadaHistorico`, `BotaoFaleConosco`, `Botao`
- Produces: `IlhaSobre(props: { onAbrirGestaoInformacao: () => void })`

- [ ] **Step 1: Instalar** com `npm install animejs@^5.1.0`.

- [ ] **Step 2: Escrever o teste que falha**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IlhaSobre } from "../src/ui/sobre-ilha/IlhaSobre";

const html = renderToStaticMarkup(createElement(IlhaSobre, { onAbrirGestaoInformacao: () => undefined }));

describe("ilha do Sobre", () => {
  it("oferece cada seção no menu e numa etiqueta clicável", () => {
    for (const nome of ["A proposta", "Dados locais", "Código aberto", "Gestão da Informação", "Créditos", "Roadmap"])
      expect(html.split(`>${nome}<`).length - 1, nome).toBe(2);
    expect(html).toContain(">Ilha<");
  });
  it("esconde o desenho do leitor de tela e mantém capa, contato e fecho", () => {
    expect(html).toContain('<canvas aria-hidden="true"');
    expect(html).toContain("Provérbios 21:5");
    expect(html).toContain("Achou um erro?");
    expect(html).toContain("Isaías 41:18");
  });
});
```

- [ ] **Step 3: Rodar e ver falhar** com `npx vitest run tests/sobre-ilha-tela.test.ts`.

- [ ] **Step 4: Implementar o componente**

Estrutura de cima para baixo: `CapaDoSobre compacta`, `BarraDeSecoes` (item "Ilha" com `numero` vazio, `acao` com `BotaoFaleConosco compacto`), palco com dois canvases e seis botões de etiqueta, painel com `Secao` e o botão "Voltar à ilha", `CartaoDeContato`, `Fecho`.

O estado React é só a seção aberta (`string | null`). Vista e luzes ficam em `useRef`, animadas com `animate` do `animejs` (1100 ms, `inOutCubic`), redesenhando em `onUpdate`. Antes de animar, pausar a animação anterior. Etiquetas são movidas por `ref`, com opacidade `max(0, 1 - 3 × abre)` e `visibility: hidden` quando `abre > 0.2`.

- O painel e o botão "Voltar à ilha" só existem com seção aberta.
- A altura é medida num efeito, porque o teste renderiza sem `window`. Antes da medida vale 600.
- Palco com altura `alturaDoPalco(window.innerHeight)`, que vai a `ALTURA_DO_ZOOM` junto com `abre`. O canvas não muda de tamanho durante o movimento. A escala dele é `min(devicePixelRatio, 1.5)`.
- Um quadro acima de 33 ms liga `meia` até o fim do movimento, que redesenha completo.
- Passar o cursor chama só `desenharDestaque`. Clique usa `objetoNoPonto`, só no panorama.
- `useCamadaHistorico(aberta !== null, voltar, "ilhaSecao")`, com Esc por `escDaCamada`.
- Ao abrir, focar o painel (`tabIndex={-1}`, `preventScroll`). Ao voltar, focar a etiqueta do objeto anterior. Se a página estiver rolada abaixo do menu, rolar até ele.
- `ResizeObserver` recalcula a largura. `MutationObserver` na classe de `document.documentElement` troca a paleta.

- [ ] **Step 5: Rodar** `npm test`. Esperado passar.

- [ ] **Step 6: Commit** `feat(sobre): ilha clicável com zoom por seção (TASK-125)`

---

### Task 5: Escolha da tela e publicação no app

**Files**
- Create: `src/ui/telas/SobreDoProjeto.tsx`
- Modify: `src/ui/App.tsx` (import na linha 115 e uso perto da 2170)
- Test: `tests/sobre-do-projeto.test.ts`

**Interfaces**
- Consumes: `IlhaSobre`, `TelaSobre`, `podeMostrarIlha`, `CONSULTA_TELA`, `CONSULTA_MOVIMENTO`
- Produces: `SobreDoProjeto(props: { onAbrirGestaoInformacao: () => void })`, `class BordaDaIlha extends Component<{ reserva: ReactNode; children: ReactNode }, { falhou: boolean }>`

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BordaDaIlha, SobreDoProjeto } from "../src/ui/telas/SobreDoProjeto";

describe("escolha do Sobre", () => {
  it("antes de conhecer o aparelho mostra a tela atual", () => {
    const html = renderToStaticMarkup(createElement(SobreDoProjeto, { onAbrirGestaoInformacao: () => undefined }));
    expect(html).toContain('id="sobre-01"');
    expect(html).not.toContain("<canvas");
  });

  it("se a ilha não carregar, mostra a reserva", () => {
    expect(BordaDaIlha.getDerivedStateFromError()).toEqual({ falhou: true });
    const borda = new BordaDaIlha({ reserva: "tela atual", children: "ilha" });
    borda.state = { falhou: true };
    expect(borda.render()).toBe("tela atual");
  });
});
```

- [ ] **Step 2: Rodar e ver falhar** com `npx vitest run tests/sobre-do-projeto.test.ts`.

- [ ] **Step 3: Implementar**

`const IlhaSobre = __OASIS_BETA__ ? lazy(...) : null`, para o build de produção não emitir o pedaço. As duas consultas entram por `useSyncExternalStore`, com `false` no servidor. Enquanto carrega, `CarregadorPontos` com o rótulo "Carregando a ilha". Em erro, `TelaSobre`. No `App.tsx`, trocar `<TelaSobre ...>` por `<SobreDoProjeto ...>` com as mesmas props.

- [ ] **Step 4: Rodar** `npm test`. Esperado passar.

- [ ] **Step 5: Conferir o build de produção** com `npm run build`. Esperado teto respeitado e nenhum arquivo `IlhaSobre-*.js` em `dist/assets`.

- [ ] **Step 6: Conferir o build de beta** com `$env:OASIS_BETA="1"; npm run build`. Esperado um arquivo `IlhaSobre-*.js` à parte e a entrada abaixo de 300 KiB. Depois limpar com `Remove-Item Env:OASIS_BETA`.

- [ ] **Step 7: Commit** `feat(sobre): ilha no beta para computador (TASK-125)`

---

### Task 6: Conferência no navegador e entrega

**Files**
- Modify: `Tasks.md`

- [ ] **Step 1: Abrir o beta local** com `$env:OASIS_BETA="1"; npm run dev`.

- [ ] **Step 2: Conferir em 1366 × 650 e 1920 × 1080, nos dois temas**
  - Panorama com os seis objetos coloridos e as etiquetas sem sobreposição.
  - Clique no objeto, na etiqueta e no menu. Botão "Abrir Gestão da Informação" e links de créditos funcionando.
  - Cinco cliques seguidos em itens diferentes terminam no último.
  - Tab e Enter nas etiquetas e no menu. Esc e voltar do navegador levam ao panorama, e o segundo voltar sai do Sobre.
  - Trocar o tema com uma seção aberta.
  - Com a seção aberta, reduzir a janela para 900 px. Aparece o Sobre de hoje e o voltar continua coerente.
  - Em 390 px e com "reduzir movimento", o Sobre de hoje.

- [ ] **Step 3: Medir** com a CPU limitada a 6 vezes no DevTools, aba Performance. Anotar o quadro mais longo no zoom e no cursor sobre um objeto. Se passar de 100 ms, reduzir terra e sombra pela metade em `motor.ts` e medir de novo. Registrar os dois números em `Tasks.md`.

- [ ] **Step 4: Rodar** `npm test` e `npm run build`, marcar a TASK-125 em `Tasks.md` e comentar na issue o que foi feito e o que falta.

- [ ] **Step 5: Commit** `docs(sobre): medição e estado da ilha (TASK-125)`

- [ ] **Step 6: Pedir o aval do dono para publicar no sandbox.** Com o ok, fazer o merge em `sandbox/main`, dar push e conferir o site em https://bdsromulo.github.io/oasisutfpr-sandbox/. Nada vai para `origin`.
