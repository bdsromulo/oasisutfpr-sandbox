# -*- coding: utf-8 -*-
"""Valida a matriz 76 da Licenciatura em Química (Câmpus Campo Mourão, curso 34).

É a matriz de 2018, anterior à atual. Tem 3080h obrigatórias, 120h optativas num
conjunto só (646) e nenhuma extensão, em oito períodos.

Anomalias conhecidas da fonte, auditadas e mantidas como estão:

- A1 Disciplinas com atividade a distância (coluna AD) somam essas horas na carga
  total, que passa de 15h por aula semanal.
- A2 O ENADE sai como "ENADE IL" e "ENADE CL" e é gravado ENADEI e ENADEC. Há
  ainda o ENADEAP, avaliação da prática, na legenda das optativas e com 0h.
- A3 Os quatro estágios têm aula semanal e turma com horário.
- A4 A oferta atual usa os códigos da matriz nova. Eles chegam à 76 pela coluna de
  equivalentes, e só parte do código próprio ainda abre turma.

Uso: python tools/validate_matriz_76.py [matriz.json] [turmas.json]
"""
from validacao_matriz_comum import validar

validar({
    "arquivo": ["campo-mourao-lic-quimica", "matriz-76.json"],
    "turmas": ["ofertas", "campo-mourao", "2026-2", "34.json"],
    "matriz": 76,
    "curso": "LIC QUÍMICA (34)",
    "campus": "Campo Mourão",
    "cargas": {
        "obrigatorias": 3080,
        "optativas": 120,
        "extensao": 0,
        "eletiva": 0,
        "soma": 3200,
        "soma_sem_ext": 3200,
        "chext_disc_obrigatorias": 0,
        "chext_disc_optativas": 0,
        "ch_total_ppc": 3200,
    },
    "disciplinas": 122,
    "periodos": 8,
    "fora_das_15h": {
        "LQM32D": 75,
        "LQM32E": 45,
        "LQM32G": 200,
        "LQM33C": 75,
        "LQM33G": 105,
        "LQM35B": 90,
        "LQM36F": 60,
    },
    "equivalentes": 206,
    "conjuntos": {"646": 120},
    "reconhecidas": 3,
    "fatos": [
        ("LQM37G", lambda d: d["prerequisitos"] == ["LQM36F"], "TCC 2 exige TCC 1"),
        ("LQM35G", lambda d: d["horas"]["total"] == 45 and d["prerequisitos"] == ["Período:5"], "Estágio 1"),
        ("LQM38D", lambda d: d["horas"]["total"] == 150, "Estágio 4 de 150h"),
        ("LQM32G", lambda d: d["horas"]["total"] == 200, "Atividades Complementares de 200h"),
        ("ENADEAP", lambda d: d["conjunto"] == 646 and d["horas"]["total"] == 0, "ENADE da prática na legenda 646"),
    ],
})
