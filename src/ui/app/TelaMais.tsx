import type { ReactNode } from "react";
import { AbasSegmentadas, Chevron } from "../componentes";
import { IconBell, IconBookOpen, IconFolders, IconHelp, IconPlus, IconReportar, IconSair, IconSettings, IconShieldLock, IconUser } from "../icons";
import { linkDeEnvio } from "../rotaDeEnvio";
import type { TemaPreferido } from "../MenuMobile";

const LINHA =
  "flex min-h-13 w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left text-sm text-zinc-900 transition-colors active:bg-zinc-100 dark:text-zinc-100 dark:active:bg-zinc-800";

function Conteudo(props: { icone: ReactNode; rotulo: string; detalhe?: string; novo?: boolean }) {
  return (
    <>
      <span className="shrink-0 text-zinc-600 dark:text-zinc-300">{props.icone}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{props.rotulo}</span>
        {props.detalhe && <span className="block text-xs text-zinc-500 dark:text-zinc-400">{props.detalhe}</span>}
      </span>
      {props.novo && (
        <span className="shrink-0 text-xs font-medium text-zinc-700 dark:text-zinc-200">
          <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-utfpr-500" />
          Novo
        </span>
      )}
      <Chevron aberto={false} classe="-rotate-90 text-zinc-400" />
    </>
  );
}

export function LinhaDoApp(props: {
  icone: ReactNode;
  rotulo: string;
  detalhe?: string;
  novo?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  if (props.href) return <a href={props.href} className={LINHA}><Conteudo {...props} /></a>;
  return <button type="button" onClick={props.onClick} className={LINHA}><Conteudo {...props} /></button>;
}

function Grupo(props: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-1.5 px-1 text-sm font-medium text-zinc-600 dark:text-zinc-400">{props.titulo}</h2>
      <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
        {props.children}
      </div>
    </section>
  );
}

/** Última aba do aplicativo (TASK-122). Reúne o que no site fica no cabeçalho, no menu e no rodapé. */
export function TelaMais(props: {
  /** Nulo na página inicial, antes de escolher curso ou importar o histórico. */
  conta: { nome: string; detalhe: string } | null;
  tema: TemaPreferido;
  onMudarTema: (t: TemaPreferido) => void;
  novidadePorLer: boolean;
  /** Ausente quando Semestres arquivados já é uma aba. */
  onAbrirArquivados?: () => void;
  onAbrirConfiguracoes: () => void;
  onAbrirNovidades: () => void;
  onAbrirComoUsar: () => void;
  onAbrirSobre: () => void;
  onSair: () => void;
  /** Linha do reporte. Vem pronta porque guarda o próprio formulário. */
  reporte: ReactNode;
  avisoDeTeste: ReactNode;
}) {
  const icone = "h-5 w-5";
  return (
    <div className="space-y-6">
      {props.conta && (
        <Grupo titulo="Seu curso">
          <LinhaDoApp
            icone={<IconUser className={icone} />}
            rotulo={props.conta.nome}
            detalhe={props.conta.detalhe}
            onClick={props.onAbrirConfiguracoes}
          />
          {props.onAbrirArquivados && (
            <LinhaDoApp
              icone={<IconFolders className={icone} />}
              rotulo="Semestres arquivados"
              detalhe="Turmas desde 2018"
              onClick={props.onAbrirArquivados}
            />
          )}
        </Grupo>
      )}

      <section>
        <h2 className="mb-1.5 px-1 text-sm font-medium text-zinc-600 dark:text-zinc-400">Aparência</h2>
        <AbasSegmentadas
          rotulo="Aparência"
          valor={props.tema}
          onMudar={props.onMudarTema}
          opcoes={[
            { id: "sistema", rotulo: "Sistema" },
            { id: "claro", rotulo: "Claro" },
            { id: "escuro", rotulo: "Escuro" },
          ]}
        />
      </section>

      <Grupo titulo="Aplicativo">
        {props.conta && (
          <>
            <LinhaDoApp
              icone={<IconSettings className={icone} />}
              rotulo="Configurações"
              detalhe="Histórico, savefile e dados salvos"
              onClick={props.onAbrirConfiguracoes}
            />
            <LinhaDoApp
              icone={<IconBell className={icone} />}
              rotulo="Novidades"
              novo={props.novidadePorLer}
              onClick={props.onAbrirNovidades}
            />
          </>
        )}
        <LinhaDoApp icone={<IconHelp className={icone} />} rotulo="Como usar" onClick={props.onAbrirComoUsar} />
        <LinhaDoApp icone={<IconBookOpen className={icone} />} rotulo="Sobre o projeto" onClick={props.onAbrirSobre} />
      </Grupo>

      <Grupo titulo="Fale com o Oásis">
        {props.reporte}
        <LinhaDoApp icone={<IconPlus className={icone} />} rotulo="Enviar um curso" href={linkDeEnvio()} />
        <LinhaDoApp
          icone={<IconShieldLock className={icone} />}
          rotulo="Política de privacidade"
          href={`${import.meta.env.BASE_URL}privacidade/`}
        />
      </Grupo>

      {props.avisoDeTeste}

      {/* Vermelho a pedido do dono (TASK-121). Fica no fim, longe das linhas de uso diário. */}
      {props.conta && (
        <button
          type="button"
          onClick={props.onSair}
          className="flex min-h-13 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-medium text-red-700 transition-colors active:bg-red-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-red-300 dark:active:bg-red-950/50"
        >
          <IconSair className={icone} />
          Sair do Oásis
        </button>
      )}

      <p className="px-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
        Projeto acadêmico independente, feito por e para estudantes da UTFPR. Não é um aplicativo
        oficial, então confira seus dados no Portal do Aluno. Versão {__OASIS_VERSAO__}.
      </p>
    </div>
  );
}

/** Ícone da linha de reporte, para Contato.tsx usar o mesmo tamanho das outras. */
export const iconeDoReporte = <IconReportar className="h-5 w-5" />;
