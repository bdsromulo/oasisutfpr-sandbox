"""Testes do formato compacto dos semestres arquivados (TASK-115)."""
import copy
import json
from pathlib import Path

import pytest

import gerar_turmas_arquivadas as arquivo
from campus import campus_por_nome

CT = campus_por_nome("CT")


def horario(dia, turno, aula, sala="Q-208", sede="Centro"):
    return {"dia": dia, "turno": turno, "aula": aula, "sala": sala, "sede": sede}


def oferta(**turma):
    base = {
        "codigo": "S71", "enquadramento": "Presencial", "vagas_total": 40, "vagas_calouros": 0,
        "reserva": "Aberta",
        "prioridade_cursos": [{"ordem": 1, "curso": "BSI"}, {"ordem": 2, "curso": "EC"}, {"ordem": 2, "curso": "EE"}],
        "horarios": [horario(4, "N", 2), horario(2, "M", 1, "D-PTO"), horario(4, "N", 2), horario(4, "N", 1)],
        "professores_raw": "Ana Silva Beto Souza", "professores": ["Ana Silva", "Beto Souza"],
        "optativa_matrizes": ["806"], "optativa": True,
    }
    return {
        "curso": "SIST DE INFORMAÇÃO", "codigo_curso": "236", "semestre": "2018-1", "fonte": "Portal",
        "gerado_em": "x", "coletado_em": "y",
        "disciplinas": [{
            "codigo": "IF61C", "nome": "Fundamentos", "aulas_semanais_presenciais": 4,
            "aulas_semanais_assincronas": 0, "horas_semestrais_extensionistas": 0,
            "turmas": [{**base, **turma}],
        }],
    }


def gravar(pasta: Path, dados: dict) -> Path:
    caminho = pasta / "236.json"
    caminho.write_text(json.dumps(dados), encoding="utf-8")
    return caminho


def test_ida_e_volta_guarda_tudo_menos_repeticao_ordem_e_separador():
    fonte = oferta()
    volta = arquivo.expandir(json.loads(arquivo.serializar(arquivo.compactar(fonte))))
    assert arquivo.normalizar(volta) == arquivo.normalizar(fonte)
    turma = volta["disciplinas"][0]["turmas"][0]
    assert turma["prioridade_cursos"] == fonte["disciplinas"][0]["turmas"][0]["prioridade_cursos"]
    assert len(turma["horarios"]) == 3


@pytest.mark.parametrize("campo, valor", [
    ("vagas_total", 41), ("reserva", "Fechada"), ("professores", ["Ana Silva"]),
    ("horarios", [horario(4, "N", 1)]), ("optativa_matrizes", []), ("enquadramento", "EaD"),
])
def test_a_comparacao_percebe_qualquer_diferenca(campo, valor):
    assert arquivo.normalizar(oferta(**{campo: valor})) != arquivo.normalizar(oferta())


def test_a_comparacao_nao_altera_a_fonte():
    fonte = oferta()
    antes = copy.deepcopy(fonte)
    arquivo.normalizar(fonte)
    arquivo.compactar(fonte)
    assert fonte == antes


def test_converter(tmp_path):
    texto, erros = arquivo.converter(gravar(tmp_path, oferta()), CT, "2018-1")
    assert not erros and json.loads(texto)["disciplinas"][0][0] == "IF61C"
    # semestre trocado é erro, e curso sem turma só não gera arquivo
    assert arquivo.converter(gravar(tmp_path, oferta()), CT, "2018-2")[1]
    vazia = {**oferta(), "disciplinas": []}
    assert arquivo.converter(gravar(tmp_path, vazia), CT, "2018-1") == (None, [])
    invalida = oferta(horarios=[horario(9, "N", 1)])
    assert arquivo.converter(gravar(tmp_path, invalida), CT, "2018-1")[1]


def test_indice_cobra_o_nome_do_curso_que_saiu_do_catalogo():
    texto, erros = arquivo.montar_indice({("curitiba", "2018-1", "208"), ("curitiba", "2018-2", "236")})
    assert not erros
    assert json.loads(texto)["campi"]["curitiba"] == [
        {"codigo": "208", "nome": "Técnico Integrado em Mecânica", "semestres": ["2018-1"]},
        {"codigo": "236", "semestres": ["2018-2"]},
    ]
    assert arquivo.montar_indice({("curitiba", "2018-1", "9999")})[1]


def test_nenhum_curso_e_idioma_e_curso_ao_mesmo_tempo():
    assert not arquivo.IDIOMAS_ANTIGOS & set(arquivo.NOMES_ANTIGOS)
    assert not arquivo.IDIOMAS_ANTIGOS & set(arquivo.NAO_SAO_CURSOS)
