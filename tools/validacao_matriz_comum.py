# -*- coding: utf-8 -*-
"""Regras M1 a M7 usadas pelos validadores das matrizes 985, 89 e 76.

Cada validador declara o que a fonte diz (totais do rodapé, conjuntos, exceções
auditadas) e chama `validar`. As matrizes anteriores têm validador próprio, sem
este módulo.
"""
import json
import os
import sys
from collections import Counter

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")


def validar(cfg):
    """Confere a matriz contra `cfg` e encerra com 1 se houver erro."""
    caminho = sys.argv[1] if len(sys.argv) > 1 else os.path.join(BASE, *cfg["arquivo"])
    turmas = sys.argv[2] if len(sys.argv) > 2 else os.path.join(BASE, *cfg["turmas"])
    with open(caminho, encoding="utf-8") as arquivo:
        matriz = json.load(arquivo)
    disciplinas = matriz["disciplinas"]
    por_codigo = {d["codigo"]: d for d in disciplinas}
    erros = []

    # M1: identidade e totais declarados no rodapé oficial.
    for campo in ("matriz", "curso", "campus"):
        if matriz.get(campo) != cfg[campo]:
            erros.append(f"M1 {campo} {matriz.get(campo)!r} != {cfg[campo]!r}")
    if matriz["cargas"] != cfg["cargas"]:
        erros.append(f"M1 cargas {matriz['cargas']} != {cfg['cargas']}")

    # M2: unicidade, domínios, aulas e soma das obrigatórias.
    duplicados = [c for c, n in Counter(d["codigo"] for d in disciplinas).items() if n > 1]
    if duplicados:
        erros.append(f"M2 códigos duplicados: {duplicados}")
    if len(disciplinas) != cfg["disciplinas"]:
        erros.append(f"M2 {len(disciplinas)} disciplinas != {cfg['disciplinas']} da fonte")
    fora_da_regra = {}
    for d in disciplinas:
        cod, aulas, horas = d["codigo"], d["aulas_semanais"], d["horas"]
        if d["periodo"] not in range(1, cfg["periodos"] + 1):
            erros.append(f"M2 {cod}: período {d['periodo']}")
        if aulas["teoricas"] + aulas["praticas"] != aulas["total"]:
            erros.append(f"M2 {cod}: aulas teóricas e práticas não somam o total")
        if cod.startswith("ENADE"):
            if horas["total"]:
                erros.append(f"M2 {cod}: ENADE com {horas['total']}h")
        elif horas["total"] != 15 * aulas["total"]:
            fora_da_regra[cod] = horas["total"]
        for intruso in ("Código", "Disciplina ", "Turmas", "Modelo De"):
            if intruso in d["nome"] and cod not in cfg.get("nomes_auditados", ()):
                erros.append(f"M2 {cod}: nome contaminado ({d['nome']})")
    if fora_da_regra != cfg["fora_das_15h"]:
        erros.append(f"M2 carga diferente de 15h por aula: {fora_da_regra}")
    soma = sum(d["horas"]["total"] for d in disciplinas if d["conjunto"] is None)
    if soma != matriz["cargas"]["obrigatorias"]:
        erros.append(f"M2 obrigatórias somam {soma}h")

    # M3: pré-requisitos conhecidos e equivalências completas.
    for d in disciplinas:
        for req in d["prerequisitos"]:
            if req not in por_codigo and not req.startswith("Período:"):
                erros.append(f"M3 {d['codigo']}: pré-requisito {req} ausente")
        for e in d["equivalentes"]:
            if not e["cht"] or len(e["codigo"]) < 4:
                erros.append(f"M3 {d['codigo']}: equivalente incompleto {e}")
    equivalentes = sum(len(d["equivalentes"]) for d in disciplinas)
    if equivalentes != cfg["equivalentes"]:
        erros.append(f"M3 {equivalentes} equivalentes != {cfg['equivalentes']}")

    # M4: conjuntos optativos, carga exigida e horas suficientes.
    conjuntos = {c: v["ch"] for c, v in matriz["conjuntos"].items()}
    if conjuntos != cfg["conjuntos"]:
        erros.append(f"M4 conjuntos {conjuntos} != {cfg['conjuntos']}")
    if sum(conjuntos.values()) != matriz["cargas"]["optativas"]:
        erros.append("M4 a soma dos conjuntos não fecha as optativas")
    for d in disciplinas:
        if d["conjunto"] is not None and str(d["conjunto"]) not in conjuntos:
            erros.append(f"M4 {d['codigo']}: conjunto {d['conjunto']} fora da legenda")
    for c, ch in conjuntos.items():
        if sum(d["horas"]["total"] for d in disciplinas if str(d["conjunto"]) == c) < max(ch, 1):
            erros.append(f"M4 o conjunto {c} não oferece as {ch}h exigidas")

    # M5: a CHEXT impressa fecha com o rodapé.
    chext = lambda optativa: sum(
        d["horas"]["chext"] for d in disciplinas if (d["conjunto"] is not None) == optativa
    )
    if (chext(False), chext(True)) != (
        matriz["cargas"]["chext_disc_obrigatorias"], matriz["cargas"]["chext_disc_optativas"],
    ):
        erros.append(f"M5 CHEXT somada {chext(False)} e {chext(True)} difere do rodapé")

    # M6: fatos pontuais conferidos no documento oficial.
    for codigo, teste, descricao in cfg["fatos"]:
        if codigo not in por_codigo or not teste(por_codigo[codigo]):
            erros.append(f"M6 {codigo} falhou: {descricao}")

    # M7: a oferta vigente bate com a matriz em nome e aulas semanais.
    with open(turmas, encoding="utf-8") as arquivo:
        ofertadas = json.load(arquivo)["disciplinas"]
    reconhecidas = 0
    for o in ofertadas:
        d = por_codigo.get(o["codigo"])
        if not d:
            continue
        reconhecidas += 1
        if o["codigo"] in cfg.get("oferta_auditada", ()):
            continue
        if o["nome"].lower() != d["nome"].lower():
            erros.append(f"M7 {o['codigo']}: nome da oferta '{o['nome']}' != '{d['nome']}'")
        total = o["aulas_semanais_presenciais"] + o["aulas_semanais_assincronas"]
        if d["aulas_semanais"]["total"] and total != d["aulas_semanais"]["total"]:
            erros.append(f"M7 {o['codigo']}: aulas da oferta {total} != matriz")
    if reconhecidas != cfg["reconhecidas"]:
        erros.append(f"M7 {reconhecidas} ofertadas na matriz != {cfg['reconhecidas']}")
    print(f"[M7] {len(ofertadas)} ofertadas | {reconhecidas} na matriz {cfg['matriz']}")

    print(f"\nERROS: {len(erros)}")
    for erro in erros:
        print(" -", erro)
    sys.exit(1 if erros else 0)
