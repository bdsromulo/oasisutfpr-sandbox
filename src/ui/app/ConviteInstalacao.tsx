import { useState, type ReactNode } from "react";
import { Botao } from "../componentes";
import { useCamadaModal } from "../hooks/useCamadaModal";
import { IconCopy, IconDownload, IconX, LogoUTFPR } from "../icons";
import { dispensarConvite, instalarDireto, useInstalacao, type Aparelho } from "./instalacao";

function IconeCompartilhar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="inline h-5 w-5 align-[-0.3em]">
      <path d="M12 14V3.5M8.5 6.5 12 3l3.5 3.5M8 10H6.5A1.5 1.5 0 0 0 5 11.5v7A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" />
    </svg>
  );
}

const forte = (texto: string) => <strong className="font-semibold">{texto}</strong>;

/** Passos de cada navegador. Os nomes dos botões do iPhone são os do manual da Apple. */
export function passosDaInstalacao({ sistema, navegador }: Aparelho): ReactNode[] {
  if (navegador === "embutido") {
    return [
      <>Abra o menu desta janela, nos três pontos.</>,
      <>Toque em {forte(sistema === "ios" ? "Abrir no navegador externo" : "Abrir no Chrome")}, ou na opção parecida.</>,
      <>No navegador, toque em {forte("Instalar")} de novo.</>,
    ];
  }
  if (sistema === "ios") {
    return [
      navegador === "safari" ? (
        <>Toque em {forte("Compartilhar")} <IconeCompartilhar />. Se ele não estiver na barra, toque antes no botão de menu ao lado do endereço.</>
      ) : (
        <>Toque em {forte("Compartilhar")} <IconeCompartilhar />, na barra do endereço ou no menu do navegador.</>
      ),
      <>Role a lista e toque em {forte("Adicionar à Tela de Início")}.</>,
      <>Deixe ligada a opção {forte("Abrir como App da Web")}, se ela aparecer, e toque em {forte("Adicionar")}.</>,
    ];
  }
  return [
    <>Abra o menu do navegador, nos três pontos.</>,
    <>Toque em {forte("Instalar app")} ou {forte("Adicionar à tela inicial")}.</>,
    <>Confirme em {forte("Instalar")}.</>,
  ];
}

function GuiaInstalacao(props: { aparelho: Aparelho; onFechar: () => void; onBaixarDados: (() => void) | null }) {
  const [copiado, setCopiado] = useState(false);
  useCamadaModal(true, props.onFechar, "guiaInstalacao");
  const { sistema, navegador } = props.aparelho;
  const embutido = navegador === "embutido";

  async function copiar() {
    try {
      await navigator.clipboard.writeText(window.location.origin + import.meta.env.BASE_URL);
      setCopiado(true);
    } catch {
      // Sem permissão. O menu da janela continua sendo o caminho.
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-instalar"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && props.onFechar()}
    >
      <div className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-zinc-900 shadow-2xl sm:max-w-md sm:rounded-2xl dark:bg-zinc-900 dark:text-zinc-100">
        <div className="flex items-start justify-between gap-3">
          <h2 id="titulo-instalar" className="pt-2 font-display text-lg font-semibold">
            {embutido ? "Abra no navegador para instalar" : "Instalar o Oásis"}
          </h2>
          <button type="button" onClick={props.onFechar} aria-label="Fechar" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-600 active:bg-zinc-100 dark:text-zinc-300 dark:active:bg-zinc-800">
            <IconX className="h-5 w-5" />
          </button>
        </div>
        {embutido && (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
            Este link abriu dentro de outro aplicativo, e daqui o celular não deixa instalar.
          </p>
        )}
        <ol className="mt-4 space-y-4">
          {passosDaInstalacao(props.aparelho).map((passo, i) => (
            <li key={i} className="flex gap-3 text-sm leading-relaxed">
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold dark:bg-zinc-800">{i + 1}</span>
              <span>{passo}</span>
            </li>
          ))}
        </ol>
        {embutido && (
          <Botao onClick={copiar} classe="mt-5 w-full">
            <IconCopy className="h-4 w-4" />
            {copiado ? "Endereço copiado" : "Copiar o endereço"}
          </Botao>
        )}
        {sistema === "ios" && !embutido && (
          <div className="mt-5 border-t border-zinc-200 pt-4 text-sm text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
            {props.onBaixarDados ? (
              <>
                <p>
                  No iPhone, o aplicativo não enxerga o que está salvo no navegador. Baixe o savefile agora e
                  escolha {forte("Importar savefile")} na primeira abertura do aplicativo.
                </p>
                <Botao onClick={props.onBaixarDados} classe="mt-3 w-full">
                  <IconDownload className="h-4 w-4" />
                  Baixar savefile
                </Botao>
              </>
            ) : (
              <p>No iPhone, o aplicativo não enxerga o que está salvo no navegador. Importe o histórico já dentro dele.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Junta o toque em instalar com o passo a passo, para o cartão e o menu fazerem o mesmo. */
export function useInstalarApp(onBaixarDados: (() => void) | null) {
  const instalacao = useInstalacao();
  const [guiaAberto, setGuiaAberto] = useState(false);
  const instalar = async () => {
    if (!(await instalarDireto())) setGuiaAberto(true);
  };
  return {
    disponivel: instalacao.aparelho !== null,
    convidar: instalacao.convidar,
    instalar,
    guia:
      guiaAberto && instalacao.aparelho ? (
        <GuiaInstalacao aparelho={instalacao.aparelho} onFechar={() => setGuiaAberto(false)} onBaixarDados={onBaixarDados} />
      ) : null,
  };
}

export function CartaoInstalar(props: { onInstalar: () => void }) {
  return (
    <section aria-labelledby="titulo-convite-app" className="mb-5 flex items-center gap-3 rounded-xl border border-zinc-200 bg-white py-2 pr-1 pl-3 dark:border-zinc-800 dark:bg-zinc-900">
      <LogoUTFPR className="h-9 w-9 shrink-0" />
      <div className="min-w-0 flex-1">
        <h2 id="titulo-convite-app" className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">Oásis no celular</h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">Instale o aplicativo, grátis e sem loja.</p>
      </div>
      <Botao variante="escuro" onClick={props.onInstalar}>Instalar</Botao>
      <button type="button" onClick={dispensarConvite} aria-label="Dispensar o convite" className="flex h-11 w-9 shrink-0 cursor-pointer items-center justify-center text-zinc-500 dark:text-zinc-400">
        <IconX className="h-4 w-4" />
      </button>
    </section>
  );
}
