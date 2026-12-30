# -*- coding: utf-8 -*-
"""Leitor de matriz pelas bordas da tabela (TASK-116), com linhas montadas à mão."""
import pytest

from parse_matriz_tabela import COLUNAS, MatrizIlegivel, TabelaComPalavras, disciplina, juntar_pedacos

NUMEROS = {"teoricas": "2", "praticas": "2", "total": "4", "aps": "0", "apcc": "0",
           "ad": "0", "chext": "0", "chead": "0", "ch": "60 horas"}


def faixa(**celulas):
    """Uma linha da tabela. Cada célula é uma lista de linhas de texto, com 10 pontos entre elas."""
    linha = {c: [] for c in COLUNAS}
    for coluna, texto in {**NUMEROS, "periodo": "3", "modelo": "FORMAÇÃO|PROFISSIONAL", **celulas}.items():
        linha[coluna] = [(100 + 10 * i, t) for i, t in enumerate(texto.split("|"))] if texto else []
    return linha


def vazia(**celulas):
    linha = {c: [] for c in COLUNAS}
    linha.update({c: [(100, t)] for c, t in celulas.items()})
    return linha


def test_le_uma_linha_comum():
    d = disciplina(faixa(codigo="MAT131|Turmas", nome="CÁLCULO|1", opt="[782]", prereq="MAT121|Período:2",
                         eq_disc="MA21A|MA31B", eq_cht="90|60"))
    assert (d["codigo"], d["nome"], d["periodo"], d["conjunto"]) == ("MAT131", "Cálculo 1", 3, 782)
    assert d["horas"]["total"] == 60
    assert d["prerequisitos"] == ["MAT121", "Período:2"]
    assert [(e["codigo"], e["cht"]) for e in d["equivalentes"]] == [("MA21A", 90), ("MA31B", 60)]


@pytest.mark.parametrize("codigo", ["COE", "E1COE", "PROJETOS00H", "ACC1"])
def test_aceita_codigos_dos_outros_campus(codigo):
    assert disciplina(faixa(codigo=codigo, nome="NOME"))["codigo"] == codigo


@pytest.mark.parametrize("codigo, nome, esperado", [
    ("ENADE I-T", "ENADE INGRESSANTE", "ENADEI"),
    ("ENAD I", "ENADE INGRESSANTE", "ENADEI"),
    ("ENADE CONC", "ENADE CONCLUINTE", "ENADEC"),
])
def test_unifica_as_grafias_do_enade(codigo, nome, esperado):
    assert disciplina(faixa(codigo=codigo, nome=nome, ch="0 horas"))["codigo"] == esperado


def test_enade_com_codigo_comum_guarda_o_original():
    d = disciplina(faixa(codigo="MCT11J", nome="ENADE INGRESSANTE", modelo="ENADE INGRESSANTE", ch="0 horas"))
    assert d["codigo"] == "ENADEI"
    assert [e["codigo"] for e in d["equivalentes"]] == ["MCT11J"]


def test_junta_a_linha_partida_pela_quebra_de_pagina():
    inicio = faixa(codigo="MAT131|Turmas", nome="CÁLCULO")
    resto = vazia(nome="AVANÇADO")
    seguinte = faixa(codigo="MAT132", nome="OUTRA")
    linhas = juntar_pedacos([[inicio], [resto, seguinte]])
    assert [disciplina(l)["nome"] for l in linhas] == ["Cálculo Avançado", "Outra"]


def test_recusa_em_vez_de_adivinhar():
    with pytest.raises(MatrizIlegivel):
        disciplina(faixa(codigo="MAT131", nome="X", ch="sessenta"))
    with pytest.raises(MatrizIlegivel):
        disciplina(faixa(codigo="MAT131", nome="X", prereq="???"))
    with pytest.raises(MatrizIlegivel):
        disciplina(faixa(codigo="MAT131", nome="X", eq_disc="MA21A|MA31B", eq_cht="90"))


def test_celula_de_pdf_sem_texto_vem_das_palavras_dentro_dela():
    """PDF do Microsoft Print to PDF, com as palavras lidas pelo contorno das letras."""
    class Linha:
        cells = [(0, 0, 50, 20), None, (50, 0, 100, 20)]

    class Tabela:
        rows, bbox = [Linha()], (0, 0, 100, 20)

    palavra = lambda t, x, y: {"text": t, "x0": x, "x1": x + 8, "top": y, "bottom": y + 5}
    palavras = [palavra("PRODUÇÃO", 12, 10), palavra("DA", 2, 10), palavra("GESTÃO", 2, 2), palavra("EP51A", 60, 2)]
    assert TabelaComPalavras(Tabela(), palavras).extract() == [["GESTÃO\nDA PRODUÇÃO", None, "EP51A"]]
