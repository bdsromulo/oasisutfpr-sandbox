# -*- coding: utf-8 -*-
"""Rodapé da Consulta de Matriz, usado pelos dois parsers de matriz."""
import re


def ler_rodape(foot):
    """Totais oficiais, conjuntos optativos e eletiva, a partir do texto do rodapé."""
    # ---- rodapé: totais oficiais + legenda dos conjuntos ----
    def fnum(key):
        m = re.search(r"(?<![A-Z])" + key + r":?\s*(\d+)", foot)
        return int(m.group(1)) if m else None
    cargas = {
        "obrigatorias": fnum("CHTOBRIGATORIASMATRIZ"),
        "optativas": fnum("CHTOPTATIVASMATRIZ"),
        "extensao": fnum("CHEXTENSAO"),
        "eletiva": fnum("CHELETIVA"),
        "soma": fnum("SOMACH"),
        "soma_sem_ext": fnum("SOMACHSEMEXT"),
        "chext_disc_obrigatorias": fnum("CHEXT_DISCOBRIGATORIAS"),
        "chext_disc_optativas": fnum("CHEXT_DISCOPTATIVAS"),
        "ch_total_ppc": fnum("CHTOTALPPC"),
    }
    # ---- legenda das optativas: conjuntos e o aninhamento entre eles ----
    #
    # A legenda declara "Período inicial/final" APENAS nos conjuntos de topo;
    # os subconjuntos vêm logo abaixo do respectivo pai, sem período. É essa a
    # única marca de hierarquia na fonte, e ela é o que separa um grupo de
    # escolha de uma subárea dele:
    #   BSI:            1160 Trilhas Em Computação -> 1162..1173
    #   Eng. Eletrônica 1174 Ciclo De Humanidades  -> 1213..1217
    #                   1180 Trilhas De Aprofund.  -> 1181..1186, 1226
    #                   1187 Opções De Circuitos   -> 1188, 1189
    # Sem o vínculo, cada subárea aparecia no app como se fosse uma trilha de
    # topo — em Eng. Eletrônica isso multiplicava por três a lista de trilhas.
    conjuntos = {}
    pai_atual = None
    for m in re.finditer(r"\[(\d{2,4})\]\s*(.+?)\s*-\s*Créditos:.*?(?:Período inicial/final:\s*(\d+)/(\d+).*?)?Carga [Hh]orária:?\s*0*(\d+)(?:-\s*Carga horária semanal:\s*(\d+))?", foot):
        cod, ehTopo = m.group(1), m.group(3) is not None
        conjuntos[cod] = {
            "nome": m.group(2).strip(),
            "pai": None if ehTopo else pai_atual,
            # subconjunto não declara período; herda o do pai (ajuste abaixo)
            "periodo_inicial": int(m.group(3)) if ehTopo else None,
            "periodo_final": int(m.group(4)) if ehTopo else None,
            "ch": int(m.group(5)),
            "ch_semanal": int(m.group(6)) if m.group(6) else None,
        }
        if ehTopo:
            pai_atual = cod

    def periodo_herdado(cod, visitados=()):
        """Período do primeiro ancestral que o declara."""
        c = conjuntos.get(cod)
        if c is None or cod in visitados:
            return None
        if c["periodo_inicial"] is not None:
            return (c["periodo_inicial"], c["periodo_final"])
        return periodo_herdado(c["pai"], visitados + (cod,))

    for cod, c in conjuntos.items():
        if c["periodo_inicial"] is None:
            c["periodo_inicial"], c["periodo_final"] = periodo_herdado(c["pai"]) or (4, 8)

    m = re.search(r"Eletiva - Carga horária total:\s*(\d+).*?Período inicial/final:\s*(\d+)/(\d+).*?Pré-Requisito \(Período Inicial\):\s*(\d+)", foot)
    eletiva = ({"ch": int(m.group(1)), "periodo_inicial": int(m.group(2)),
                "periodo_final": int(m.group(3)), "prereq_periodo": int(m.group(4))} if m else None)
    return cargas, conjuntos, eletiva
