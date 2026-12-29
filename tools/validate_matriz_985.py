# -*- coding: utf-8 -*-
"""Valida a matriz 985 de Engenharia Mecânica (Câmpus Curitiba, curso 253).

A matriz tem 3420h obrigatórias, 240h de Optativas Profissionalizantes (1178),
120h de Humanidades (1179) e 420h de extensão, em dez períodos.

Anomalias conhecidas da fonte, auditadas e mantidas como estão:

- A1 EST70A é EaD. A matriz imprime zero aula semanal e 60h de CHEAD, e a oferta
  traz 4 aulas.
- A2 O conjunto 1234, das Disciplinas Extensionistas, tem 0h exigida. As horas
  dele contam na extensão do curso.
- A3 A legenda escreve "Optativas De Conteúdo Profissinalizante", sem um "o".

Uso: python tools/validate_matriz_985.py [matriz.json] [turmas.json]
"""
from validacao_matriz_comum import validar

validar({
    "arquivo": ["eng-mecanica", "matriz-985.json"],
    "turmas": ["ofertas", "curitiba", "2026-2", "253.json"],
    "matriz": 985,
    "curso": "ENG MECÂNICA (253)",
    "campus": "Curitiba",
    "cargas": {
        "obrigatorias": 3420,
        "optativas": 360,
        "extensao": 420,
        "eletiva": 0,
        "soma": 4200,
        "soma_sem_ext": 3780,
        "chext_disc_obrigatorias": 0,
        "chext_disc_optativas": 750,
        "ch_total_ppc": 4200,
    },
    "disciplinas": 216,
    "periodos": 10,
    "fora_das_15h": {
        "MEC70D": 60,
        "EST70A": 60,
        "MEC70E": 360,
    },
    "equivalentes": 19,
    "conjuntos": {"1178": 240, "1179": 120, "1234": 0},
    "reconhecidas": 99,
    "nomes_auditados": ["MEC7EX1", "MEC7EX2", "MEC7EX3", "MEC7EX4"],
    "oferta_auditada": ["EST70A"],
    "fatos": [
        ("MEC70E", lambda d: d["modelo"] == "Estágio" and d["horas"]["total"] == 360, "estágio de 360h"),
        ("MEC70G", lambda d: d["prerequisitos"] == ["MEC70F"], "TCC 2 exige TCC 1"),
        ("MEC70F", lambda d: d["prerequisitos"] == ["MEC78G", "MEC78H"], "pré-requisitos do TCC 1"),
        ("ELN73D", lambda d: [(e["codigo"], str(e["grupo"])) for e in d["equivalentes"]]
            == [("FIS7E2", "25"), ("FIS7F3", "25")], "equivale às duas físicas juntas"),
        ("MEC7EX1", lambda d: d["conjunto"] == 1234 and d["horas"]["chext"] == 105, "extensionista de 105h"),
    ],
})
