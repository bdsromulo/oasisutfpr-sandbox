# -*- coding: utf-8 -*-
"""Valida a matriz 89 de Engenharia Química (Câmpus Campo Mourão, curso 54).

A matriz tem 3480h obrigatórias, 180h optativas num conjunto só (671) e 405h de
extensão, em dez períodos. A extensão se divide em 120h de três obrigatórias e
285h de atividades, e por isso o total do PPC é 3945h e não 4065h.

Anomalias conhecidas da fonte, auditadas e mantidas como estão:

- A1 EQM5004 e EQM9004 listam quase todas as disciplinas anteriores como
  pré-requisito. A lista ocupa várias linhas da tabela.
- A2 TCC 1 e TCC 2 não têm pré-requisito impresso. O TCC 2 tem 60h e nenhuma aula.

Uso: python tools/validate_matriz_89.py [matriz.json] [turmas.json]
"""
from validacao_matriz_comum import validar

validar({
    "arquivo": ["campo-mourao-eng-quimica", "matriz-89.json"],
    "turmas": ["ofertas", "campo-mourao", "2026-2", "54.json"],
    "matriz": 89,
    "curso": "ENGENHARIA QUÍMICA (54)",
    "campus": "Campo Mourão",
    "cargas": {
        "obrigatorias": 3480,
        "optativas": 180,
        "extensao": 405,
        "eletiva": 0,
        "soma": 4065,
        "soma_sem_ext": 3660,
        "chext_disc_obrigatorias": 120,
        "chext_disc_optativas": 0,
        "ch_total_ppc": 3945,
    },
    "disciplinas": 118,
    "periodos": 10,
    "fora_das_15h": {
        "EQM2002": 15,
        "EQM7007": 360,
        "EQM8007": 60,
    },
    "equivalentes": 129,
    "conjuntos": {"671": 180},
    "reconhecidas": 86,
    "fatos": [
        ("EQM7007", lambda d: d["modelo"] == "Estágio" and d["horas"]["total"] == 360, "estágio de 360h"),
        ("EQM6007", lambda d: d["horas"]["chext"] == 30 and d["prerequisitos"] == ["Período:6"], "Projeto Integrador 2"),
        ("EQM8004", lambda d: d["horas"]["chext"] == 30, "Gestão Empreendedora com 30h de extensão"),
        ("EQM9004", lambda d: d["horas"]["chext"] == 60 and len(d["prerequisitos"]) > 30, "Projeto Integrador 3"),
    ],
})
