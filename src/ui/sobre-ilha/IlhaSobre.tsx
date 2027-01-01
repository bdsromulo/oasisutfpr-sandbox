/**
 * O Sobre em forma de ilha: cada objeto colorido abre uma seção. O desenho é
 * imperativo (canvas e estilos mexidos por referência) para que os quadros da
 * animação não passem pelo React. O estado do React é só a seção aberta.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { animate, type JSAnimation } from "animejs";
import { Botao } from "../componentes";
import { escDaCamada, useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { BotaoFaleConosco } from "../telas/Contato";
import { BarraDeSecoes } from "../telas/NavegacaoSecoes";
import { CapaDoSobre, CartaoDeContato, Fecho, Secao, secoesDoSobre } from "../telas/TelaSobre";
import { desenharCena, desenharDestaque, PALETA_CLARA, PALETA_ESCURA, type Quadro } from "./desenho";
import {
  ALTURA_DO_ZOOM,
  alturaDoPalco,
  criarIlha,
  objetoNoPonto,
  OBJETOS,
  PANORAMA,
  projetar,
  rolagemDaIlha,
  vistaDe,
  type Caixa,
  type IdObjeto,
  type Ponto,
  type Vista,
} from "./motor";

const ITENS = [
  { id: "ilha", numero: "", titulo: "Ilha" },
  ...OBJETOS.map((o) => ({ id: o.numero, numero: o.numero, titulo: o.rotulo })),
];

const DURACAO = 1100;
/** Quadro mais lento que isto faz o terreno ser desenhado pela metade até a câmera parar. */
const QUADRO_LENTO = 33;

const apagadas = () => Object.fromEntries(OBJETOS.map((o) => [o.id, 0])) as Record<IdObjeto, number>;

export function IlhaSobre(props: { onAbrirGestaoInformacao: () => void }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const secao = secoesDoSobre(props).find((s) => s.numero === aberta);

  const moldura = useRef<HTMLDivElement>(null);
  const cena = useRef<HTMLCanvasElement>(null);
  const destaque = useRef<HTMLCanvasElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const etiquetas = useRef<Partial<Record<IdObjeto, HTMLButtonElement | null>>>({});

  const motor = useRef({
    pontos: [] as Ponto[],
    vista: { ...PANORAMA } as Vista,
    luz: apagadas(),
    largura: 0,
    altura: 600,
    caixas: {} as Partial<Record<IdObjeto, Caixa>>,
    sobre: null as IdObjeto | null,
    meia: false,
    mostrada: null as string | null,
    animacoes: [] as JSAnimation[],
  });

  const quadroAtual = useCallback((): Quadro => {
    const m = motor.current;
    const escuro = document.documentElement.classList.contains("dark");
    return {
      pontos: m.pontos,
      vista: m.vista,
      luz: m.luz,
      paleta: escuro ? PALETA_ESCURA : PALETA_CLARA,
      largura: m.largura,
      altura: m.altura,
      meia: m.meia,
    };
  }, []);

  const acender = useCallback(
    (id: IdObjeto | null) => {
      const m = motor.current;
      const g = destaque.current?.getContext("2d");
      if (!g || !m.largura) return;
      m.sobre = id;
      desenharDestaque(g, quadroAtual(), m.vista.abre === 0 ? id : null);
    },
    [quadroAtual],
  );

  const desenhar = useCallback(() => {
    const m = motor.current;
    const g = cena.current?.getContext("2d");
    if (!g || !m.largura) return;
    const quadro = quadroAtual();
    m.caixas = desenharCena(g, quadro);
    acender(m.sobre);

    const { abre } = m.vista;
    // a moldura encolhe até a área do zoom, e o texto sobe junto
    moldura.current!.style.height = `${m.altura + (ALTURA_DO_ZOOM - m.altura) * abre}px`;
    for (const o of OBJETOS) {
      const etiqueta = etiquetas.current[o.id];
      if (!etiqueta) continue;
      const p = projetar(m.vista, o.centro[0], o.alturaMarca + 0.7, o.centro[2], m.largura, m.altura);
      etiqueta.style.left = `${p.x}px`;
      etiqueta.style.top = `${p.y - 12}px`;
      etiqueta.style.opacity = String(Math.max(0, 1 - 3 * abre));
      etiqueta.style.visibility = abre > 0.2 ? "hidden" : "visible";
      etiqueta.style.borderColor = quadro.paleta.objeto[o.id];
      (etiqueta.firstElementChild as HTMLElement).style.color = quadro.paleta.objeto[o.id];
    }
  }, [acender, quadroAtual]);

  const mostrarDesenho = useCallback((comSecao: boolean) => {
    const palco = moldura.current!;
    const menu = palco.previousElementSibling as HTMLElement;
    const { top } = palco.getBoundingClientRect();
    // o menu é fixo, então a posição natural dele é medida a partir do palco
    const parado = parseFloat(getComputedStyle(menu).top) || 0;
    const ateOTopo = top - menu.offsetHeight - parseFloat(getComputedStyle(palco).marginTop) - parado;
    const sobra = top + motor.current.altura - window.innerHeight;
    const rolagem = rolagemDaIlha(ateOTopo, sobra, comSecao);
    if (Math.abs(rolagem) > 1) window.scrollBy({ top: rolagem, behavior: "smooth" });
  }, []);

  // montagem: gera a ilha, mede a tela e acompanha tamanho e tema
  useEffect(() => {
    const m = motor.current;
    m.pontos = criarIlha();

    const ajustar = () => {
      const largura = moldura.current!.clientWidth;
      const altura = alturaDoPalco(window.innerHeight);
      if (largura === m.largura && altura === m.altura) return;
      m.largura = largura;
      m.altura = altura;
      const escala = Math.min(window.devicePixelRatio || 1, 1.5);
      for (const tela of [cena.current!, destaque.current!]) {
        tela.width = Math.round(largura * escala);
        tela.height = Math.round(altura * escala);
        tela.style.width = `${largura}px`;
        tela.style.height = `${altura}px`;
      }
      desenhar();
    };
    ajustar();
    // no quadro seguinte, depois de a página terminar de se montar
    const aoAbrir = requestAnimationFrame(() => mostrarDesenho(false));

    // a moldura muda de altura a cada quadro da animação, e `ajustar` ignora isso
    const tamanho = new ResizeObserver(ajustar);
    tamanho.observe(moldura.current!);
    window.addEventListener("resize", ajustar);
    const tema = new MutationObserver(desenhar);
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      cancelAnimationFrame(aoAbrir);
      tamanho.disconnect();
      tema.disconnect();
      window.removeEventListener("resize", ajustar);
      m.animacoes.forEach((a) => a.pause());
      m.largura = 0;
    };
  }, [desenhar, mostrarDesenho]);

  // leva a câmera até a seção escolhida
  useEffect(() => {
    const m = motor.current;
    if (m.mostrada === aberta) return;
    const anterior = OBJETOS.find((o) => o.numero === m.mostrada);
    m.mostrada = aberta;
    m.sobre = null;
    m.animacoes.forEach((a) => a.pause());

    const quadro = () => {
      const inicio = performance.now();
      desenhar();
      if (performance.now() - inicio > QUADRO_LENTO) m.meia = true;
    };
    const chegar = () => {
      m.meia = false;
      desenhar();
      // a etiqueta só aceita foco depois de voltar a ficar visível
      if (!aberta && anterior) etiquetas.current[anterior.id]?.focus({ preventScroll: true });
    };
    const ritmo = { duration: DURACAO, ease: "inOutCubic" } as const;
    m.animacoes = [animate(m.vista, { ...vistaDe(aberta), ...ritmo, onUpdate: quadro, onComplete: chegar })];
    if (aberta) {
      const alvo = Object.fromEntries(OBJETOS.map((o) => [o.id, o.numero === aberta ? 1 : 0]));
      m.animacoes.push(animate(m.luz, { ...alvo, ...ritmo }));
      painel.current?.focus({ preventScroll: true });
    }

    mostrarDesenho(aberta !== null);
  }, [aberta, desenhar, mostrarDesenho]);

  const voltar = useCallback(() => setAberta(null), []);
  const ehTopo = useCamadaHistorico(aberta !== null, voltar, "ilhaSecao");
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => escDaCamada(e, ehTopo, voltar);
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [ehTopo, voltar]);

  const abrir = (id: IdObjeto) => setAberta(OBJETOS.find((o) => o.id === id)!.numero);
  const sobOCursor = (e: React.MouseEvent<HTMLCanvasElement>) =>
    aberta === null ? objetoNoPonto(motor.current.caixas, e.nativeEvent.offsetX, e.nativeEvent.offsetY) : null;

  return (
    <div className="space-y-6">
      <CapaDoSobre compacta />

      <BarraDeSecoes
        rotulo="Seções desta página"
        itens={ITENS}
        ativa={aberta ?? "ilha"}
        onEscolher={(id) => setAberta(id === "ilha" ? null : id)}
        acao={<BotaoFaleConosco compacto />}
      />

      <div ref={moldura} className="relative h-[600px] overflow-hidden">
        <canvas
          aria-hidden="true"
          ref={cena}
          className="absolute left-0 top-0"
          onMouseMove={(e) => {
            const id = sobOCursor(e);
            e.currentTarget.style.cursor = id ? "pointer" : "default";
            if (id !== motor.current.sobre) acender(id);
          }}
          onMouseLeave={() => acender(null)}
          onClick={(e) => {
            const id = sobOCursor(e);
            if (id) abrir(id);
          }}
        />
        <canvas aria-hidden="true" ref={destaque} className="pointer-events-none absolute left-0 top-0" />
        {OBJETOS.map((o) => (
          <button
            key={o.id}
            type="button"
            ref={(el) => {
              etiquetas.current[o.id] = el;
            }}
            aria-label={`${o.numero} ${o.rotulo}, ${o.nome}`}
            className="invisible absolute flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border bg-white px-2.5 py-1.5 font-display text-xs font-bold text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100"
            onClick={() => abrir(o.id)}
            onMouseEnter={() => acender(o.id)}
            onMouseLeave={() => acender(null)}
            onFocus={() => acender(o.id)}
            onBlur={() => acender(null)}
          >
            <span className="font-mono">{o.numero}</span>
            <span>{o.rotulo}</span>
          </button>
        ))}
      </div>

      {secao && (
        <div ref={painel} tabIndex={-1} className="space-y-4 outline-none">
          <Secao numero={secao.numero} titulo={secao.titulo} descricao={secao.descricao}>
            {secao.conteudo}
          </Secao>
          <Botao variante="sutil" onClick={voltar}>
            Voltar à ilha
          </Botao>
        </div>
      )}

      <CartaoDeContato />

      <Fecho />
    </div>
  );
}
