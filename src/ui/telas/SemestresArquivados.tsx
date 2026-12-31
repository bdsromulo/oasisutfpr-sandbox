// Turmas de 2018/1 até o semestre anterior ao do seletor, só para consulta (TASK-115).
//
// Mesmos cartões e filtros das matérias abertas, sem adicionar, espiar nem planejar. Esta tela
// não recebe a seleção nem o perfil, e nada do que é aberto aqui chega ao Planejamento, à
// Sugestão de Grade ou ao Simulador.
import { useEffect, useId, useMemo, useState } from "react";
import type { DadosCurso } from "../../domain/dadosCurso";
import {
  carregarIndiceArquivado,
  carregarOfertaArquivada,
  cursoNoPortal,
  cursosArquivados,
  materiasArquivadas,
  rotuloDoEnquadramento,
  semestreMaisProximo,
  type CursoNoPortal,
  type IndiceArquivado,
  type MateriaArquivada,
  type OpcaoDeCurso,
  type ViaDaMatriz,
} from "../../domain/ofertas/arquivadas";
import { formatarSemestre } from "../../domain/semestres";
import type { OfertaSemestre } from "../../domain/tipos";
import { normalizarBusca } from "../comandos";
import { Badge, Botao, CarregadorPontos, Card, Chevron } from "../componentes";
import { nomeLegivel } from "../textos";
import { BarraDaLista, compararPorOrdem } from "./BarraDaLista";
import { FiltroHorario, useFiltroHorario } from "./FiltroHorario";
import { LinhaTurma } from "./LinhaTurma";
import { ofertaCorrespondeBusca, vagasDaTurma } from "./TurmasDoCurso";

/** O que está aberto. Vive no App, para a pessoa voltar de outra aba no mesmo lugar. */
export interface ConsultaArquivada {
  semestre: string;
  codigo: string;
}

const CAMPO =
  "min-h-11 w-full cursor-pointer rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";
const ROTULO = "mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300";

const ETIQUETA_DA_VIA: Record<Exclude<ViaDaMatriz, "propria">, string> = {
  equivalente: "equivale a",
  grupo: "parte de",
  nome: "mesmo nome de",
};

function explicarVia(m: MateriaArquivada, matriz: number): string | null {
  if (!m.naMatriz || m.naMatriz.via === "propria") return null;
  const antigo = m.oferta.codigo;
  const { codigo, nome } = m.naMatriz.disciplina;
  const atual = `${codigo}, ${nomeLegivel(nome)}`;
  if (m.naMatriz.via === "equivalente") return `Na matriz ${matriz}, ${antigo} vale como ${atual}.`;
  if (m.naMatriz.via === "grupo") return `Na matriz ${matriz}, ${antigo} vale como ${atual}, junto com outras matérias.`;
  return `A matriz ${matriz} não cita ${antigo}. O nome é o mesmo de ${atual}, mas a equivalência não está declarada.`;
}

function CartaoArquivado({ materia: m, turmas, matriz, fonte }: {
  materia: MateriaArquivada;
  turmas: MateriaArquivada["oferta"]["turmas"];
  /** número da matriz usada na leitura. Nulo quando não há matriz para comparar */
  matriz: number | null;
  fonte: string;
}) {
  const [aberta, setAberta] = useState(false);
  const { oferta: d, naMatriz } = m;
  const explicacao = matriz === null ? null : explicarVia(m, matriz);
  return (
    <Card classe="item-lista-longa overflow-hidden !p-0">
      <button
        type="button"
        aria-expanded={aberta}
        onClick={() => setAberta(!aberta)}
        className="flex min-h-11 w-full cursor-pointer items-start gap-3 p-4 text-left transition-colors focus-visible:-outline-offset-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            <span className="mr-1.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">{d.codigo}</span>
            {nomeLegivel(d.nome)}
          </span>
          <span className="mt-2 flex flex-wrap gap-1.5">
            {naMatriz && <Badge>{nomeLegivel(naMatriz.categoria)}</Badge>}
            {naMatriz && naMatriz.disciplina.periodo > 0 && <Badge>{naMatriz.disciplina.periodo}º período</Badge>}
            {naMatriz && naMatriz.via !== "propria" && (
              <Badge>
                {ETIQUETA_DA_VIA[naMatriz.via]} <span className="font-mono">{naMatriz.disciplina.codigo}</span>
              </Badge>
            )}
            {matriz !== null && !naMatriz && <Badge>fora da matriz {matriz}</Badge>}
            <Badge>{d.turmas.length} {d.turmas.length === 1 ? "turma" : "turmas"}</Badge>
            {m.carga !== null && <Badge>{m.carga.toLocaleString("pt-BR")}h</Badge>}
            {!!d.horas_semestrais_extensionistas && <Badge>extensionista</Badge>}
          </span>
        </span>
        <Chevron aberto={aberta} classe="mt-1 text-zinc-500 dark:text-zinc-400" />
      </button>

      {aberta && (
        <div className="space-y-2 border-t border-zinc-100 p-4 pt-3 dark:border-zinc-800">
          {explicacao && <p className="text-xs text-zinc-600 dark:text-zinc-400">{explicacao}</p>}
          <ul className="space-y-2">
            {turmas.map((t) => (
              <LinhaTurma
                key={t.codigo}
                disciplina={d}
                turma={t}
                marcada={false}
                modelo={naMatriz?.disciplina.modelo}
                fonte={fonte}
                detalhe={
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {[vagasDaTurma(t), rotuloDoEnquadramento(t.enquadramento)].filter(Boolean).join(", ")}
                  </p>
                }
              />
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

const TODAS = "todas";
const FORA = "fora";

/** A lista de um semestre, sem saber de onde a oferta veio. */
export function ListaArquivada({ oferta, curso, busca, onBuscar }: {
  oferta: OfertaSemestre;
  busca: string;
  onBuscar: (v: string) => void;
  /** curso cuja matriz lê os códigos antigos. Nulo quando não há matriz ou a relação é de outro curso */
  curso: DadosCurso | null;
}) {
  const [ordenacao, setOrdenacao] = useState("az");
  const [categoria, setCategoria] = useState(TODAS);
  const filtroHorario = useFiltroHorario();
  const { ativo: horarioFiltrado, turmaNoHorario } = filtroHorario;
  const matriz = curso?.matriz ?? null;

  const materias = useMemo(() => materiasArquivadas(oferta, matriz), [oferta, matriz]);
  const categorias = useMemo(
    () =>
      [...new Set(materias.flatMap((m) => (m.naMatriz ? [m.naMatriz.categoria] : [])))].sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      ),
    [materias],
  );
  const lista = useMemo(() => {
    const termo = normalizarBusca(busca);
    return materias
      .flatMap((m) => {
        const daCategoria =
          categoria === TODAS || (categoria === FORA ? !m.naMatriz : m.naMatriz?.categoria === categoria);
        // O código e o nome de hoje também acham a matéria antiga.
        const atual = m.naMatriz?.disciplina;
        const achou =
          ofertaCorrespondeBusca(m.oferta, busca) ||
          (!!atual && normalizarBusca(`${atual.codigo} ${atual.nome}`).includes(termo));
        const turmas = daCategoria && achou ? m.oferta.turmas.filter(turmaNoHorario) : [];
        return turmas.length > 0 ? [{ materia: m, turmas, nome: m.oferta.nome, carga: m.carga ?? 0 }] : [];
      })
      .sort((a, b) => compararPorOrdem(ordenacao, a, b));
  }, [materias, busca, categoria, turmaNoHorario, ordenacao]);

  return (
    <div className="space-y-4">
      <BarraDaLista
        busca={busca}
        onBuscar={onBuscar}
        ordenacao={ordenacao}
        onOrdenar={setOrdenacao}
        filtrando={horarioFiltrado || categoria !== TODAS}
        total={lista.length}
      >
        {matriz && (
          <label className="block sm:max-w-xs">
            <span className={ROTULO}>Na matriz {matriz.matriz}</span>
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={CAMPO}>
              <option value={TODAS}>Todas as matérias</option>
              {categorias.map((c) => (
                <option key={c} value={c}>{nomeLegivel(c)}</option>
              ))}
              <option value={FORA}>Fora da matriz</option>
            </select>
          </label>
        )}
        <FiltroHorario filtro={filtroHorario} />
      </BarraDaLista>

      {lista.length === 0 && (
        <Card classe="text-sm text-zinc-700 dark:text-zinc-300">Nenhuma matéria com esta busca e estes filtros.</Card>
      )}
      <div className="space-y-3">
        {lista.map(({ materia, turmas }) => (
          <CartaoArquivado
            key={materia.oferta.codigo}
            materia={materia}
            turmas={turmas}
            matriz={matriz?.matriz ?? null}
            fonte={oferta.fonte}
          />
        ))}
      </div>
    </div>
  );
}

/** Curso que não abriu turma no semestre escolhido. */
export function SemTurmasNoSemestre({ curso, semestre, semestres, onVer }: {
  curso: OpcaoDeCurso;
  semestre: string;
  /** todos os semestres arquivados */
  semestres: string[];
  onVer: (semestre: string) => void;
}) {
  const perto = semestreMaisProximo(curso.semestres, semestre);
  return (
    <Card classe="space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
      {perto ? (
        <>
          <p>{curso.nome} não abriu turma em {formatarSemestre(semestre)}.</p>
          <Botao variante="neutro" onClick={() => onVer(perto)} classe="min-h-11">
            Ver {formatarSemestre(perto)}
          </Botao>
        </>
      ) : (
        <p>
          {curso.nome} não abriu turma de {formatarSemestre(semestres[0])} a {formatarSemestre(semestres.at(-1)!)}.
          Escolha outro curso do câmpus para consultar.
        </p>
      )}
    </Card>
  );
}

function Espera({ falhou, texto, onTentar }: { falhou: boolean; texto: string; onTentar: () => void }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
      {falhou ? (
        <>
          <p>Não deu para baixar as turmas. Confira a conexão.</p>
          <Botao variante="neutro" onClick={onTentar} classe="min-h-11">Tentar de novo</Botao>
        </>
      ) : (
        <>
          <CarregadorPontos classe="text-zinc-400" rotulo={texto} />
          <p>{texto}</p>
        </>
      )}
    </div>
  );
}

/** Resultado de um download, com a chave do pedido. Resposta de pedido antigo não aparece. */
function useDownload<T>(chave: string | null, baixar: () => Promise<T>) {
  const [estado, setEstado] = useState<{ chave: string | null; valor?: T; falhou?: boolean }>({ chave: null });
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    if (chave === null) return;
    let ativo = true;
    setEstado({ chave });
    baixar().then(
      (valor) => ativo && setEstado({ chave, valor }),
      () => ativo && setEstado({ chave, falhou: true }),
    );
    return () => {
      ativo = false;
    };
    // `baixar` muda a cada desenho, e a chave diz tudo o que ele usa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, tentativa]);
  const doPedido = estado.chave === chave;
  return {
    valor: doPedido ? estado.valor : undefined,
    falhou: doPedido && !!estado.falhou,
    tentarDeNovo: () => setTentativa((n) => n + 1),
  };
}

export function TelaSemestresArquivados(props: {
  curso: DadosCurso;
  consulta: ConsultaArquivada | null;
  onConsultar: (c: ConsultaArquivada) => void;
}) {
  const portal = cursoNoPortal(props.curso);
  const indice = useDownload("indice", carregarIndiceArquivado);
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-bold text-zinc-900 app:hidden dark:text-zinc-100">Semestres arquivados</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Turmas que já abriram, só para consulta. Elas não entram na sua grade nem nas projeções.
        </p>
      </div>
      {!portal ? (
        <Card classe="text-sm text-zinc-700 dark:text-zinc-300">Este curso ainda não tem semestres arquivados.</Card>
      ) : indice.valor ? (
        <ConsultaDoCampus {...props} portal={portal} indice={indice.valor} />
      ) : (
        <Espera falhou={indice.falhou} texto="Carregando a lista de semestres" onTentar={indice.tentarDeNovo} />
      )}
    </div>
  );
}

function ConsultaDoCampus({ curso, consulta, onConsultar, portal, indice }: {
  curso: DadosCurso;
  consulta: ConsultaArquivada | null;
  onConsultar: (c: ConsultaArquivada) => void;
  portal: CursoNoPortal;
  indice: IndiceArquivado;
}) {
  const id = useId();
  // Fica aqui para seguir valendo ao trocar de semestre, que é como se vê quando uma matéria abriu.
  const [busca, setBusca] = useState("");
  const cursos = useMemo(() => {
    const lista = cursosArquivados(indice, portal.campus);
    // Curso que começou depois do último semestre arquivado também aparece, sem turmas.
    return lista.some((c) => c.codigo === portal.codigo)
      ? lista
      : [{ codigo: portal.codigo, nome: curso.rotulo, atual: true, semestres: [] }, ...lista];
  }, [indice, portal.campus, portal.codigo, curso.rotulo]);
  const escolhido =
    cursos.find((c) => c.codigo === consulta?.codigo) ?? cursos.find((c) => c.codigo === portal.codigo)!;
  const maisNovo = indice.semestres.at(-1)!;
  const semestre =
    consulta && indice.semestres.includes(consulta.semestre)
      ? consulta.semestre
      : (escolhido.semestres.at(-1) ?? maisNovo);
  const temTurma = escolhido.semestres.includes(semestre);
  const oferta = useDownload(temTurma ? `${portal.campus}/${semestre}/${escolhido.codigo}` : null, () =>
    carregarOfertaArquivada(portal.campus, escolhido.codigo, semestre),
  );
  // A matriz só lê a relação do próprio curso. Na de outro, quase tudo sairia como "fora da matriz".
  const cursoDaLeitura = !curso.soOferta && escolhido.codigo === portal.codigo ? curso : null;
  const antigos = cursos.filter((c) => !c.atual);
  const opcao = (c: OpcaoDeCurso) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <div>
          <label htmlFor={`${id}-semestre`} className={ROTULO}>Semestre</label>
          <select
            id={`${id}-semestre`}
            value={semestre}
            onChange={(e) => onConsultar({ codigo: escolhido.codigo, semestre: e.target.value })}
            className={CAMPO}
          >
            {[...indice.semestres].reverse().map((s) => (
              <option key={s} value={s}>
                {formatarSemestre(s)}{escolhido.semestres.includes(s) ? "" : ", sem turmas"}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-curso`} className={ROTULO}>Curso</label>
          <select
            id={`${id}-curso`}
            value={escolhido.codigo}
            onChange={(e) => onConsultar({ codigo: e.target.value, semestre })}
            className={CAMPO}
          >
            <optgroup label="Cursos de hoje">{cursos.filter((c) => c.atual).map(opcao)}</optgroup>
            {antigos.length > 0 && <optgroup label="Fora da lista de hoje">{antigos.map(opcao)}</optgroup>}
          </select>
        </div>
      </div>
      {!temTurma ? (
        <SemTurmasNoSemestre
          curso={escolhido}
          semestre={semestre}
          semestres={indice.semestres}
          onVer={(s) => onConsultar({ codigo: escolhido.codigo, semestre: s })}
        />
      ) : oferta.valor ? (
        <ListaArquivada
          key={`${escolhido.codigo}/${semestre}`}
          oferta={oferta.valor}
          curso={cursoDaLeitura}
          busca={busca}
          onBuscar={setBusca}
        />
      ) : (
        <Espera
          falhou={oferta.falhou}
          texto={`Carregando as turmas de ${formatarSemestre(semestre)}`}
          onTentar={oferta.tentarDeNovo}
        />
      )}
    </>
  );
}
