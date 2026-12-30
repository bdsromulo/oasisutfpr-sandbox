# -*- coding: utf-8 -*-
"""As matrizes do registro passam no validador, e ele acusa o que está errado."""
import copy
import glob
import json
import os

import validate_matrizes_campus as v

EXEMPLO = os.path.join(v.RAIZ, "matrizes", "ponta-grossa", "matriz-822.json")


def matriz():
    with open(EXEMPLO, encoding="utf-8") as f:
        return json.load(f)


def test_todas_as_matrizes_passam(capsys):
    assert v.main() == 0, capsys.readouterr().out
    assert len(glob.glob(os.path.join(v.RAIZ, "matrizes", "*", "*.json"))) >= 36


def test_acusa_materia_perdida_requisito_e_nome():
    certa = matriz()
    assert v.conferir(certa, {}) == []
    obrigatoria = next(d for d in certa["disciplinas"] if d["conjunto"] is None and d["horas"]["total"])

    sem = copy.deepcopy(certa)
    sem["disciplinas"] = [d for d in sem["disciplinas"] if d["codigo"] != obrigatoria["codigo"]]
    assert any(c == "M2 obrigatórias" for c, _ in v.conferir(sem, {}))

    ruim = copy.deepcopy(certa)
    ruim["disciplinas"][0]["prerequisitos"] = ["XX00X"]
    assert any("XX00X" in t for _, t in v.conferir(ruim, {}))

    codigo = obrigatoria["codigo"]
    assert any(c == f"M7 {codigo}" for c, _ in v.conferir(certa, {codigo: "Outro Nome"}))


def test_m8_acusa_optativa_perdida_e_optativa_a_mais():
    m = matriz()
    assert v.conferir_optativas(m, "ponta-grossa") == []
    marcada = next(d for d in m["disciplinas"] if d["codigo"] == "MEC01D")
    marcada["conjunto"] = None
    assert v.conferir_optativas(m, "ponta-grossa") == [("M8 MEC01D", "marcada como optativa nas turmas, e na matriz não é")]
