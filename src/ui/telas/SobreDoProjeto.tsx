/**
 * Escolhe a versão do Sobre. A ilha é um experimento do beta, só para computador.
 * Nos outros casos, e se ela não carregar, vale a tela de sempre.
 */
import { Component, lazy, Suspense, useCallback, useSyncExternalStore, type ReactNode } from "react";
import { CarregadorPontos } from "../componentes";
import { CONSULTA_MOVIMENTO, CONSULTA_TELA, podeMostrarIlha } from "../sobre-ilha/motor";
import { TelaSobre } from "./TelaSobre";

// no build de produção a constante é `false` e o pedaço da ilha nem é gerado
const IlhaSobre = __OASIS_BETA__
  ? lazy(() => import("../sobre-ilha/IlhaSobre").then((m) => ({ default: m.IlhaSobre })))
  : null;

function useConsulta(consulta: string): boolean {
  const assinar = useCallback(
    (avisar: () => void) => {
      const lista = window.matchMedia(consulta);
      lista.addEventListener("change", avisar);
      return () => lista.removeEventListener("change", avisar);
    },
    [consulta],
  );
  return useSyncExternalStore(assinar, () => window.matchMedia(consulta).matches, () => false);
}

export class BordaDaIlha extends Component<{ reserva: ReactNode; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false };

  static getDerivedStateFromError() {
    return { falhou: true };
  }

  render() {
    return this.state.falhou ? this.props.reserva : this.props.children;
  }
}

export function SobreDoProjeto(props: { onAbrirGestaoInformacao: () => void }) {
  const computador = useConsulta(CONSULTA_TELA);
  const menosMovimento = useConsulta(CONSULTA_MOVIMENTO);
  const comIlha = podeMostrarIlha(__OASIS_BETA__, (c) => (c === CONSULTA_TELA ? computador : menosMovimento));

  const atual = <TelaSobre {...props} />;
  if (!IlhaSobre || !comIlha) return atual;
  return (
    <BordaDaIlha reserva={atual}>
      <Suspense fallback={<CarregadorPontos classe="text-zinc-400" rotulo="Carregando a ilha" />}>
        <IlhaSobre {...props} />
      </Suspense>
    </BordaDaIlha>
  );
}
