import { useEffect, useRef } from "react";
import { Botao } from "../componentes";
import { useCamadaModal } from "../hooks/useCamadaModal";
import { IconSair, IconTrash } from "../icons";

/**
 * Sair do Oásis. Não há conta nem servidor, então sair é esconder a sessão deste
 * navegador ou apagá-la. O guia de interface prefere "Desfazer" a confirmar, e aqui a
 * confirmação foi pedida pelo dono, porque apagar tudo não tem volta.
 */

const OPCAO =
  "flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-colors";

export function ModalSair(props: {
  aberto: boolean;
  /** Na tela de quem já saiu só resta apagar ou cancelar. */
  jaSaiu: boolean;
  temHistorico: boolean;
  /** No modo privado o histórico não sobrevive ao fechamento da aba. */
  privado: boolean;
  onSair: () => void;
  onApagar: () => void;
  onFechar: () => void;
}) {
  const { aberto, jaSaiu, temHistorico, onFechar } = props;
  const cancelarRef = useRef<HTMLDivElement>(null);
  useCamadaModal(aberto, onFechar, "modalSair");

  // O foco começa em Cancelar, para um Enter repetido não apagar nada, e volta a quem abriu.
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement;
    cancelarRef.current?.querySelector("button")?.focus();
    return () => {
      if (anterior instanceof HTMLElement && anterior.isConnected) anterior.focus();
    };
  }, [aberto]);

  if (!aberto) return null;

  const dados = temHistorico ? "Seu histórico e suas grades" : "Suas grades";
  return (
    <div
      className="janela-app fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-sair"
      onClick={onFechar}
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="titulo-sair" className="font-display text-lg font-bold text-zinc-900 dark:text-white">
          {jaSaiu ? "Apagar tudo?" : "Sair do Oásis?"}
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {jaSaiu
            ? "Os dados guardados neste navegador serão removidos."
            : "Escolha o que fazer com o que está salvo neste navegador."}
        </p>
        <div className="mt-4 space-y-2">
          {!jaSaiu && (
            <button
              type="button"
              onClick={props.onSair}
              className={`${OPCAO} border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800`}
            >
              <IconSair className="mt-0.5 h-5 w-5 shrink-0 text-zinc-600 dark:text-zinc-300" />
              <span>
                <span className="block text-sm font-semibold text-zinc-900 dark:text-white">Sair</span>
                <span className="block text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {dados} ficam guardados aqui para você continuar depois.
                  {temHistorico && props.privado &&
                    " Com o modo privado ligado, o histórico some quando você fechar a aba."}
                </span>
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={props.onApagar}
            className={`${OPCAO} border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/40`}
          >
            <IconTrash className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              <span className="block text-sm font-semibold">{jaSaiu ? "Apagar tudo" : "Sair e apagar tudo"}</span>
              <span className="block text-xs leading-relaxed">
                Remove {temHistorico ? "histórico, grades" : "grades"} e preferências. Não tem como desfazer.
                {!jaSaiu && " Use em computador compartilhado."}
              </span>
            </span>
          </button>
        </div>
        <div ref={cancelarRef}>
          <Botao onClick={onFechar} classe="mt-4 min-h-11 w-full">
            Cancelar
          </Botao>
        </div>
      </div>
    </div>
  );
}

/**
 * O que aparece para quem saiu sem apagar. O check-in fica fora daqui de propósito.
 * Um histórico importado nesta hora herdaria as grades de quem saiu.
 */
export function TelaSaida(props: { onContinuar: () => void; onApagar: () => void }) {
  return (
    <div className="mx-auto max-w-md space-y-4 pt-8 text-center">
      <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">Você saiu</h2>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Seus dados continuam guardados neste navegador. Para usar outro histórico ou outro curso, apague tudo antes.
      </p>
      <div className="flex flex-col gap-2">
        <Botao variante="primario" onClick={props.onContinuar} classe="min-h-11">
          Continuar de onde parei
        </Botao>
        <Botao variante="perigo" onClick={props.onApagar} classe="min-h-11">
          <IconTrash className="h-4 w-4 shrink-0" />
          Apagar tudo e recomeçar
        </Botao>
      </div>
    </div>
  );
}
