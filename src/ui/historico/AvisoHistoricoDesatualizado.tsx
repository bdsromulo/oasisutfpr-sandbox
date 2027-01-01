import { useEffect, useRef, useState } from "react";
import type { HistoricoDesatualizado } from "../../domain/historico/desatualizado";
import { LeituraCancelada } from "../../domain/historico/semTexto";
import { formatarSemestre } from "../../domain/semestres";
import { Botao } from "../componentes";
import { useCamadaModal } from "../hooks/useCamadaModal";
import { IconUpload, IconWarning } from "../icons";
import { ModalComoGerarHistorico } from "../telas/ModalComoGerarHistorico";

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

/** De quando é o histórico guardado e o que mudou depois dele. */
export function textoDoAviso({ marco, data, origem }: HistoricoDesatualizado): { origem: string; mudanca: string } {
  const semestre = formatarSemestre(marco.semestre);
  return {
    origem: !data
      ? `O histórico que está no Oásis é de quando ${semestre} ainda estava em curso.`
      : origem === "emissao"
        ? `O histórico que está no Oásis foi emitido em ${dataBr(data)}.`
        : `O histórico que está no Oásis foi importado em ${dataBr(data)}.`,
    mudanca:
      marco.tipo === "fim"
        ? `O semestre ${semestre} já terminou. Sem as notas dele, as horas que faltam e as matérias liberadas podem aparecer erradas.`
        : `A matrícula de ${semestre} já terminou. Sem ela, as matérias em curso podem aparecer erradas.`,
  };
}

export function AvisoHistoricoDesatualizado(props: {
  aviso: HistoricoDesatualizado;
  modoApp: boolean;
  /** Lê e guarda o PDF. Lança erro com a mensagem para o aluno. */
  onArquivo: (arquivo: File) => Promise<void>;
  onContinuar: () => void;
  onAbrirConfiguracoes: () => void;
}) {
  const { aviso, onContinuar } = props;
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [comoAtualizar, setComoAtualizar] = useState(false);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const painelRef = useRef<HTMLDivElement>(null);
  // Durante a leitura o voltar não fecha, para o PDF não entrar depois de um "continuar".
  useCamadaModal(true, () => !lendo && onContinuar(), "historicoDesatualizado");
  useCamadaModal(comoAtualizar, () => setComoAtualizar(false), "historicoDesatualizadoComo");

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    return () => anterior?.focus?.();
  }, []);
  useEffect(() => {
    if (!comoAtualizar) painelRef.current?.focus();
  }, [comoAtualizar]);

  async function escolher(arquivo: File) {
    setErro(null);
    setLendo(true);
    try {
      await props.onArquivo(arquivo);
    } catch (e) {
      if (!(e instanceof LeituraCancelada)) setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setLendo(false);
    }
  }

  if (comoAtualizar) {
    return (
      <ModalComoGerarHistorico
        aberto
        onFechar={() => setComoAtualizar(false)}
        noOasis={{ modoApp: props.modoApp, onAbrirConfiguracoes: props.onAbrirConfiguracoes }}
      />
    );
  }

  const texto = textoDoAviso(aviso);
  return (
    <div className="janela-app fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-historico-desatualizado"
        aria-describedby="texto-historico-desatualizado"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          const botoes = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled])")];
          const ponta = e.shiftKey ? botoes[0] : botoes.at(-1);
          if (!ponta || (document.activeElement !== ponta && document.activeElement !== e.currentTarget)) return;
          e.preventDefault();
          (e.shiftKey ? botoes.at(-1) : botoes[0])?.focus();
        }}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl outline-none sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2
          id="titulo-historico-desatualizado"
          className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100"
        >
          Seu histórico está desatualizado
        </h2>
        <div
          id="texto-historico-desatualizado"
          className="mt-2 space-y-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300"
        >
          <p>{texto.origem}</p>
          <p>{texto.mudanca}</p>
        </div>

        {erro && (
          <p
            role="alert"
            className="mt-4 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-200"
          >
            <IconWarning className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{erro}</span>
          </p>
        )}

        <input
          ref={arquivoRef}
          type="file"
          accept="application/pdf"
          aria-label="PDF do histórico atualizado"
          className="hidden"
          onChange={(e) => {
            const arquivo = e.target.files?.[0];
            // Sem isto, escolher o mesmo arquivo de novo não dispara nada.
            e.currentTarget.value = "";
            if (arquivo) void escolher(arquivo);
          }}
        />
        <div className="mt-5 flex flex-col gap-2">
          <Botao variante="primario" classe="min-h-11" desabilitado={lendo} onClick={() => arquivoRef.current?.click()}>
            <IconUpload className="h-4 w-4 shrink-0" />
            <span aria-live="polite">{lendo ? "Lendo o PDF" : "Atualizar histórico"}</span>
          </Botao>
          <Botao classe="min-h-11" desabilitado={lendo} onClick={() => setComoAtualizar(true)}>
            Não sei atualizar meu histórico
          </Botao>
          <Botao classe="min-h-11" desabilitado={lendo} onClick={onContinuar}>
            Continuar mesmo assim
          </Botao>
        </div>
      </div>
    </div>
  );
}
