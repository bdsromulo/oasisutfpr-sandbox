# -*- coding: utf-8 -*-
"""Valida todas as matrizes de `data/matrizes/`, as do registro `cursosDosCampus.ts`.

As regras são as mesmas M1 a M7 dos validadores por matriz, tiradas do próprio documento, sem
um arquivo por curso. O rodapé dá os totais e as linhas têm de fechar com ele.

- M1 total do rodapé igual à soma das categorias.
- M2 códigos únicos, período entre 1 e 10, aulas que somam, obrigatórias que fecham, carga explicada pelas aulas.
- M3 pré-requisito que existe na matriz, equivalente completo.
- M4 conjuntos da legenda, com pai existente e matérias suficientes, somando as optativas.
- M5 CHEXT das matérias igual à do rodapé.
- M7 nome da matéria igual ao das turmas abertas do câmpus.
- M8 coluna Optativa das turmas do câmpus. Quem ela marca com a matriz é optativa na matriz, e
  toda optativa da matriz que abriu turma vem marcada.

O que a fonte publica fora da regra fica em `AUDITADAS`, com o motivo. Exceção que deixar de
acontecer também é erro, para a lista não guardar coisa velha.

Uso: python tools/validate_matrizes_campus.py
"""
import functools
import glob
import json
import os
import re
import sys
from collections import Counter

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")

# matriz -> {regra e alvo: motivo}. Número repetido entre câmpus leva o par (câmpus, matriz).
DEZESSETE = "conta 17h por aula semanal, e não 14,17h como o resto da matriz"
AUDITADAS = {
    19: {"M2 XMT12F": "optativa chamada Erro, com 0h, sobra de cadastro que o app tira da lista"},
    ("francisco-beltrao", 37): {"M2 QUI086": "TCC 1 com 4 aulas teóricas e total 0"},
    ("campo-mourao", 88): {
        "M2 EEL5005": "1h a distância impressa, onde as vizinhas trazem 15h",
        "M2 EEL5006": "1h a distância impressa, onde as vizinhas trazem 15h",
        "M4 optativas": "o conjunto 670, de 90h de extensão, fica fora das 330h do rodapé",
    },
    ("cornelio-procopio", 88): {"M2 OP81A": "2 aulas teóricas e total 0"},
    130: {
        "M2 OP81A": "2 aulas teóricas e total 0",
        **{f"M2 {c}": DEZESSETE for c in ("EM31B", *(f"MO39{x}" for x in "ABCDEFGHI"))},
    },
    ("santa-helena", 14): {"M2 OP1460": "60h impressas com 3 aulas"},
    22: {"M2 CIV26A": "75h impressas com 4 aulas"},
    27: {"M2 HUM1T": "0h com 2 aulas. O app usa 15h por aula"},
    ("dois-vizinhos", 52): {"M2 ER10AG": "0h com 3 aulas. O app usa 15h por aula"},
    66: {"M2 ER10AG": "0h com 3 aulas. O app usa 15h por aula"},
    74: {
        **{f"M2 {c}": "a fonte traz só o total de aulas, sem separar teóricas e práticas"
           for c in ("ENP06C", "ENP05C", "TCCIA1", "CHS034")},
        **{f"M2 {c}": "60h impressas com 2 aulas, sem separar teóricas e práticas" for c in ("ENP045", "CDEEC22")},
        "M4 916": "curso aberto em 2026, ainda sem optativas cadastradas no Portal",
        "M4 917": "curso aberto em 2026, ainda sem optativas cadastradas no Portal",
    },
    171: {"M2 AS66A": "certificadora de 300h com 14 aulas"},
    189: {"M2 LM17B": "TCC 1 de 60h com 2 aulas", "M2 LM18B": "TCC 2 de 60h com 2 aulas"},
    642: {"M2 ES46MC": "0h com 4 aulas. O app usa 15h por aula"},
    638: {"M4 optativas": "o conjunto 776, de 75h de extensão, fica fora das 90h do rodapé"},
    654: {"M3 HLA1004": "equivalente TG57B com carga 0"},
    655: {"M3 HLA1004": "equivalente TG57B com carga 0"},
    656: {"M3 HLA1004": "equivalente TG57B com carga 0"},
    802: {
        **{f"M2 {c}": "a maior parte da carga está nas APS, que a matriz soma ao total"
           for c in ("BP36C", "BP37A", "BP38A", "BP38B", "BP39A", "BP30A")},
        "M2 ENG01C": "70h a distância e 3 aulas semanais somam 115h, e a fonte imprime 120h",
    },
    826: {"M2 CC60L": "0h com 4 aulas. O app usa 15h por aula"},
    867: {
        "M2 ARQ7DI": "90h, todas de extensão, com 2 aulas",
        "M2 DI6AK": "3 teóricas e 1 prática com total 5",
    },
    945: {
        "M2 EFI72A": "30h a distância e 2 aulas somam 60h, e a fonte imprime 45h",
        "M2 EFI75D": "15h a distância e 1 aula somam 30h, como no PPC, e a fonte imprime 45h",
        "M2 EFI7BL": "45h impressas com 4 aulas",
        "M2 EFI7BO": "45h impressas com 4 aulas, 60h delas de extensão",
    },
    961: {
        "M2 ARQ7DI": "as 90h são de extensão, e a fonte imprime 2 aulas semanais",
        "M4 1106": "Trilha do Estudante vem na legenda sem matéria nenhuma",
    },
}


def carga_explicada(horas, aulas):
    """Uma aula semanal vale 15h, e a parte a distância ou de extensão entra por cima.

    A matriz 130 é de antes da mudança e conta 17 semanas de 50 minutos, 14,17h por aula.
    """
    sobra = horas["total"] - 15 * aulas
    return sobra in (0, horas["chead"], horas["ad"], horas["chext"]) or abs(horas["total"] - aulas * 85 / 6) < 1


def conferir(m, nomes_na_oferta):
    """Lista de (chave, texto). A chave é o que `AUDITADAS` usa."""
    erros = []
    erro = lambda chave, texto: erros.append((chave, texto))
    ds, cargas, conjuntos = m["disciplinas"], m["cargas"], m["conjuntos"]
    por_codigo = {d["codigo"]: d for d in ds}

    soma = sum(cargas[c] for c in ("obrigatorias", "optativas", "extensao", "eletiva"))
    if soma != cargas["soma"]:
        erro("M1 soma", f"categorias somam {soma} e o rodapé diz {cargas['soma']}")

    for codigo, n in Counter(d["codigo"] for d in ds).items():
        if n > 1:
            erro(f"M2 {codigo}", "código duplicado")
    for d in ds:
        codigo, aulas, horas = d["codigo"], d["aulas_semanais"], d["horas"]
        if d["periodo"] not in range(1, 11):
            erro(f"M2 {codigo}", f"período {d['periodo']}")
        if aulas["teoricas"] + aulas["praticas"] != aulas["total"]:
            erro(f"M2 {codigo}", "aulas teóricas e práticas não somam o total")
        if "ENADE" in codigo:
            if horas["total"]:
                erro(f"M2 {codigo}", f"ENADE com {horas['total']}h")
        elif aulas["total"] and not carga_explicada(horas, aulas["total"]):
            erro(f"M2 {codigo}", f"{horas['total']}h com {aulas['total']} aulas semanais")
        elif not horas["total"]:
            erro(f"M2 {codigo}", "0h")
        if re.search(r"Turmas|Modelo De|Período:|\d{5,}", d["nome"]):
            erro(f"M2 {codigo}", f"nome contaminado, {d['nome']!r}")
        for req in d["prerequisitos"]:
            if req not in por_codigo and not req.startswith("Período:"):
                erro(f"M3 {codigo}", f"pré-requisito {req} fora da matriz")
        for e in d["equivalentes"]:
            if (not e["cht"] and "ENADE" not in codigo) or len(e["codigo"]) < 3:
                erro(f"M3 {codigo}", f"equivalente incompleto {e['codigo']}")
        if d["conjunto"] is not None and str(d["conjunto"]) not in conjuntos:
            erro(f"M4 {codigo}", f"conjunto {d['conjunto']} fora da legenda")

    obrigatorias = sum(d["horas"]["total"] for d in ds if d["conjunto"] is None)
    if obrigatorias != cargas["obrigatorias"]:
        erro("M2 obrigatórias", f"somam {obrigatorias}h e o rodapé diz {cargas['obrigatorias']}h")

    def dentro(conjunto):
        filhos = [c for c, v in conjuntos.items() if v["pai"] is not None and str(v["pai"]) == conjunto]
        return sum(d["horas"]["total"] for d in ds if str(d["conjunto"]) == conjunto) + sum(map(dentro, filhos))

    for c, v in conjuntos.items():
        if v["pai"] is not None and str(v["pai"]) not in conjuntos:
            erro(f"M4 {c}", f"pai {v['pai']} fora da legenda")
        if dentro(c) < v["ch"]:
            erro(f"M4 {c}", f"exige {v['ch']}h e oferece {dentro(c)}h")
    topo = sum(v["ch"] for v in conjuntos.values() if v["pai"] is None)
    if topo != cargas["optativas"]:
        erro("M4 optativas", f"conjuntos somam {topo}h e o rodapé diz {cargas['optativas']}h")

    for campo, optativa in (("chext_disc_obrigatorias", False), ("chext_disc_optativas", True)):
        chext = sum(d["horas"]["chext"] for d in ds if (d["conjunto"] is not None) == optativa)
        if chext != (cargas[campo] or 0):
            erro(f"M5 {campo}", f"matérias somam {chext}h e o rodapé diz {cargas[campo]}h")

    normal = lambda nome: re.sub(r"\W+", " ", nome.lower()).strip()
    for codigo, nome in nomes_na_oferta.items():
        d = por_codigo.get(codigo)
        if d and normal(d["nome"]) != normal(nome):
            erro(f"M7 {codigo}", f"na matriz {d['nome']!r}, nas turmas {nome!r}")
    return erros


def conferir_optativas(m, campus):
    """M8, com todas as turmas do câmpus em todos os semestres coletados."""
    por_codigo = {d["codigo"]: d for d in m["disciplinas"]}
    marcadas, ofertadas = set(), set()
    for d in disciplinas_ofertadas(campus):
        ofertadas.add(d["codigo"])
        if any(str(m["matriz"]) in map(str, t.get("optativa_matrizes") or []) for t in d["turmas"]):
            marcadas.add(d["codigo"])
    optativas = {c for c, d in por_codigo.items() if d["conjunto"] is not None}
    return [(f"M8 {c}", "marcada como optativa nas turmas, e na matriz não é") for c in sorted(marcadas - optativas)] + [
        (f"M8 {c}", "optativa da matriz sem a marca nas turmas") for c in sorted((optativas & ofertadas) - marcadas)
    ]


@functools.lru_cache(maxsize=None)
def disciplinas_ofertadas(campus):
    saida = []
    for caminho in glob.glob(os.path.join(RAIZ, "ofertas", campus, "*", "[0-9]*.json")):
        with open(caminho, encoding="utf-8") as f:
            saida += json.load(f)["disciplinas"]
    return saida


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    total, arquivos = 0, sorted(glob.glob(os.path.join(RAIZ, "matrizes", "*", "matriz-*.json")))
    for caminho in arquivos:
        with open(caminho, encoding="utf-8") as f:
            m = json.load(f)
        campus = os.path.basename(os.path.dirname(caminho))
        portal = re.search(r"\((\d+)\)$", m["curso"])[1]
        with open(os.path.join(RAIZ, "ofertas", campus, "2026-2", f"{portal}.json"), encoding="utf-8") as f:
            nomes = {d["codigo"]: d["nome"] for d in json.load(f)["disciplinas"]}
        esperadas = AUDITADAS.get((campus, m["matriz"])) or AUDITADAS.get(m["matriz"], {})
        achados = conferir(m, nomes) + conferir_optativas(m, campus)
        novos = [(c, t) for c, t in achados if c not in esperadas]
        velhas = [c for c in esperadas if c not in {c for c, _ in achados}]
        total += len(novos) + len(velhas)
        for c, t in novos:
            print(f"{campus} {m['matriz']} {c}: {t}")
        for c in velhas:
            print(f"{campus} {m['matriz']} {c}: exceção auditada que não acontece mais")
    print(f"\n{len(arquivos)} matrizes, ERROS: {total}")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
