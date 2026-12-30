# -*- coding: utf-8 -*-
"""Parser da "Consulta Curso e Matriz Curricular" pelas bordas da tabela (TASK-116).

O `parse_matriz.py` lê por coordenada e pede um perfil de colunas por PDF. Isso não
escala para os cursos enviados pelos alunos, porque cada navegador salva a tabela com
uma largura. Aqui as colunas e as linhas saem das bordas que o próprio Portal desenha,
então o mesmo código lê A4, A3, A2, carta, retrato e paisagem.

O JSON tem o formato do parser antigo. `tools/tests/test_parse_matriz_tabela.py` cobre
as regras, e a saída foi comparada com as matrizes já validadas (veja REPOSITORIO.md).

Uso: python tools/parse_matriz_tabela.py matriz.pdf saida.json [--palavras=palavras.json]

PDF sem texto (Microsoft Print to PDF) desenha cada letra. Gere as palavras antes com
`npx tsx tools/palavras_sem_texto.ts matriz.pdf palavras.json`. As bordas seguem vindo do PDF.

O programa termina com erro, sem gravar, quando:
- falta a coluna Equivalentes inteira (Disciplina, CHT e Grupo), sinal de PDF cortado
- falta o rodapé com os totais
- uma equivalência não casa com a sua carga
"""
import json
import logging
import os
import re
import sys

import pdfplumber

from matriz_rodape import ler_rodape

COLUNAS = (
    "periodo", "opt", "codigo", "nome", "modelo", "teoricas", "praticas", "total", "aps",
    "apcc", "ad", "chext", "chead", "ch", "prereq", "eq_disc", "eq_cht", "eq_grupo",
)
NUMERICAS = COLUNAS[5:14]
# Há código de três letras (COE em Cornélio Procópio) e de onze (PROJETOS00H em Ponta Grossa).
RE_COD = re.compile(r"^[A-Z0-9]{3,11}$")

# Palavras do cabeçalho. Quando a quebra de página corta o cabeçalho ao meio, sobra uma
# faixa só com elas. "horas" sozinha é o resto da carga horária de uma matéria.
CABECALHO = set(
    "PER Período [OPT] Código Disciplina Modelo de disciplina Aulas teóricas práticas semanais "
    "Total aulas APS APCC horas AD CHEXT CHEAD EAD (CHEAD) Carga horária total Pré- "
    "requisito(s) Equivalentes CHT Grupo".split()
)


class MatrizIlegivel(Exception):
    """O PDF não traz a tabela inteira ou contradiz a si mesmo."""


def sem_espaco(texto):
    return re.sub(r"\s+", "", texto or "")


def colunas_do_cabecalho(linha):
    """Limites (x0, x1) das 18 colunas, a partir da segunda linha do cabeçalho.

    A primeira linha do cabeçalho tem 16 células, com "Equivalentes" cobrindo três. A
    segunda só tem as três. Por isso as 15 primeiras vêm de uma e as 3 últimas da outra.
    """
    return [(c[0], c[2]) for c in linha]


def achar_cabecalhos(tabela, textos):
    """Pares (índice da linha, limites) de cada cabeçalho da tabela.

    A tabela repete o cabeçalho a cada período, com "PER" no lugar de "Período".
    """
    achados = []
    for i, linha in enumerate(textos[:-1]):
        cheias = [(j, sem_espaco(t)) for j, t in enumerate(linha) if t]
        nomes = [t for _, t in cheias]
        if "[OPT]" not in nomes or "Equivalentes" not in nomes:
            continue
        inicio = nomes.index("[OPT]") - 1
        if inicio < 0 or nomes[inicio] not in ("Período", "PER"):
            continue
        primeira = [tabela.rows[i].cells[j] for j, _ in cheias[inicio:]]
        segunda = [
            (c, sem_espaco(t))
            for c, t in zip(tabela.rows[i + 1].cells, textos[i + 1])
            if c and t
        ]
        if len(primeira) != 16 or [t for _, t in segunda] != ["Disciplina", "CHT", "Grupo"]:
            continue
        achados.append((i, colunas_do_cabecalho(primeira[:15] + [c for c, _ in segunda])))
    return achados


def linhas_de_texto(palavras, tolerancia=1.5):
    """Agrupa palavras em linhas, cada uma com o topo e o texto."""
    linhas = []
    for p in sorted(palavras, key=lambda p: (p["top"], p["x0"])):
        if linhas and abs(linhas[-1][0] - p["top"]) <= tolerancia:
            linhas[-1][1].append(p)
        else:
            linhas.append([p["top"], [p]])
    return [(topo, " ".join(p["text"] for p in sorted(ps, key=lambda p: p["x0"]))) for topo, ps in linhas]


class PaginaComPalavras:
    """Página sem texto, com as palavras lidas pelo contorno das letras."""

    def __init__(self, pagina, palavras):
        self.pagina, self.palavras = pagina, palavras

    def extract_words(self, **_):
        return self.palavras

    def extract_text(self):
        return "\n".join(texto for _, texto in linhas_de_texto(self.palavras))

    def find_tables(self):
        # O contorno de cada letra também conta como borda. Só os retângulos são da tabela.
        bordas = self.pagina.filter(lambda o: o["object_type"] == "rect")
        return [TabelaComPalavras(t, self.palavras) for t in bordas.find_tables()]


class TabelaComPalavras:
    def __init__(self, tabela, palavras):
        self.rows, self.bbox, self.palavras = tabela.rows, tabela.bbox, palavras

    def extract(self, **_):
        return [[self.texto(c) if c else None for c in linha.cells] for linha in self.rows]

    def texto(self, celula):
        x0, topo, x1, base = celula
        dentro = [
            p for p in self.palavras
            if x0 <= (p["x0"] + p["x1"]) / 2 < x1 and topo <= (p["top"] + p["bottom"]) / 2 < base
        ]
        return "\n".join(texto for _, texto in linhas_de_texto(dentro))


def sem_margens(palavras, altura):
    """Tira o cabeçalho e o rodapé que o navegador imprime na borda da folha.

    O Firefox em A4 encosta a tabela na borda, e a data do rodapé ("12/30/26, 09:00") cai na
    altura da última linha. Só sai a linha de texto que tem data, a 3% da borda da folha.
    """
    datas = [
        p["top"] for p in palavras
        if re.fullmatch(r"\d{1,2}/\d{1,2}/\d{2,4},", p["text"])
        and not 0.03 * altura < p["top"] < 0.97 * altura
    ]
    return [p for p in palavras if all(abs(p["top"] - topo) > 1.5 for topo in datas)]


def corta_texto(alturas, palavras):
    """Quantas palavras o começo ou o fim de uma linha da tabela corta ao meio."""
    return sum(p["top"] + 1 < y < p["bottom"] - 1 for p in palavras for y in {y for par in alturas for y in par})


def alturas_das_linhas(tabela, celulas, pagina, palavras):
    """Topo e base de cada linha da tabela, pelas células da coluna Período.

    O Firefox pode gravar o recorte de cada célula, um retângulo que invade a linha de baixo.
    Com ele valendo como borda, o último equivalente de uma matéria cai na seguinte (matriz 173).
    Nesses arquivos a borda de verdade é um traço fino da largura da tabela.
    """
    alturas = [(c[1], c[3]) for c in celulas]
    if isinstance(pagina, PaginaComPalavras) or not corta_texto(alturas, palavras):
        return alturas
    x0, _, x1, _ = tabela.bbox
    tracos = {
        round(o["top"], 1) for o in pagina.rects + pagina.lines
        if o["height"] < 1.5 and o["width"] > 0.9 * (x1 - x0)
        and alturas[0][0] < o["top"] <= alturas[-1][1] + 1
    }
    if len(tracos) < len(alturas) / 2:
        return alturas
    # Embaixo do cabeçalho o traço vem em pedaços. Ali vale o topo da primeira célula.
    blocos = {a for i, (a, _) in enumerate(alturas) if i == 0 or a - alturas[i - 1][1] > 3}
    bordas = sorted(tracos | blocos | {alturas[-1][1]})
    refeitas = [
        (a, b) for a, b in zip(bordas, bordas[1:])
        if b - a > 3 and any(t <= (a + b) / 2 < f for t, f in alturas)
    ]
    cortes = corta_texto(refeitas, [p for p in palavras if x0 <= p["x0"] < x1])
    if cortes:
        raise MatrizIlegivel(f"página {pagina.page_number}: borda da tabela corta {cortes} palavras")
    return refeitas


def faixas_da_pagina(pagina, limites_anteriores):
    """Faixas (uma por linha da coluna Período) da página, cada uma como {coluna: linhas}.

    Devolve também os limites das colunas, que valem para a página seguinte se ela não
    repetir o cabeçalho. Linha vazia e pedaço de cabeçalho ficam de fora.
    """
    palavras = pagina.extract_words(y_tolerance=1, x_tolerance=1.5, keep_blank_chars=False)
    palavras = sem_margens(palavras, float(getattr(pagina, "pagina", pagina).height))
    limites, faixas = limites_anteriores, []
    for tabela in pagina.find_tables():
        textos = tabela.extract(y_tolerance=1)
        cabecalhos = achar_cabecalhos(tabela, textos)
        if cabecalhos:
            limites = cabecalhos[0][1]
        elif not limites or abs(tabela.bbox[2] - limites[-1][1]) > 3:
            continue
        do_cabecalho = {i + d for i, _ in cabecalhos for d in (0, 1)}
        a, b = limites[0]
        celulas = [
            next((c for c in linha.cells if c and abs(c[0] - a) <= 3 and abs(c[2] - b) <= 3), None)
            for i, linha in enumerate(tabela.rows) if i not in do_cabecalho
        ]
        for topo, base in alturas_das_linhas(tabela, [c for c in celulas if c], pagina, palavras):
            dentro = [p for p in palavras if topo <= (p["top"] + p["bottom"]) / 2 < base]
            faixa = {}
            for nome, (x0, x1) in zip(COLUNAS, limites):
                faixa[nome] = linhas_de_texto(
                    [p for p in dentro if x0 <= (p["x0"] + p["x1"]) / 2 < x1]
                )
            if any("http" in t for linhas in faixa.values() for _, t in linhas):
                continue
            soltas = {p for linhas in faixa.values() for _, t in linhas for p in t.split()}
            if not soltas <= CABECALHO:
                faixas.append(faixa)
    return faixas, limites


def codigo_da_faixa(faixa):
    """Código da matéria. Junta o que a célula quebrou e tira o link "Turmas".

    O ENADE vem escrito de sete jeitos ("ENADE I-T", "ENADE CL", "ENAD I", "ENADE CONC",
    "ENADE I - ENG", "ENADE-"). Todos viram ENADEI ou ENADEC, como nas outras matrizes.
    """
    texto = sem_espaco("".join(t for _, t in faixa["codigo"] if t != "Turmas")).removesuffix("Turmas")
    if texto.startswith("ENAD"):
        descricao = " ".join(t for c in ("nome", "modelo") for _, t in faixa[c]).upper()
        if "INGRESSANTE" in descricao:
            return "ENADEI"
        if "CONCLUINTE" in descricao:
            return "ENADEC"
    return texto


def tem_turmas(faixa):
    return any(t.endswith("Turmas") for _, t in faixa["codigo"])


def juntar(antes, depois):
    """Une dois pedaços da mesma linha, partida pela quebra de página.

    O Firefox desenha a linha de texto cortada nas duas páginas. O trecho repetido no
    encontro dos pedaços entra uma vez só. Na carga e no grupo do equivalente o valor igual
    é comum (30, 30, 30), então lá só sai o que repetiu junto com o código.
    """
    def repeticao(coluna):
        a, b = [t for _, t in antes[coluna]], [t for _, t in depois[coluna]]
        return next((n for n in range(min(len(a), len(b)), 0, -1) if a[-n:] == b[:n]), 0)

    unida = {}
    for coluna in COLUNAS:
        a, b = antes[coluna], depois[coluna]
        repetidas = repeticao(coluna)
        if coluna in ("eq_cht", "eq_grupo"):
            repetidas = min(repetidas, repeticao("eq_disc"))
        # Empurra o segundo pedaço para baixo, para a ordem e o alinhamento continuarem valendo.
        unida[coluna] = a + [(topo + 10000, t) for topo, t in b[repetidas:]]
    return unida


def juntar_pedacos(paginas):
    """Uma faixa por matéria, a partir das faixas de cada página."""
    saida, solta = [], None
    for faixas in paginas:
        for i, faixa in enumerate(faixas):
            codigo = codigo_da_faixa(faixa)
            anterior = saida[-1] if saida else None
            if solta:
                faixa, solta = juntar(solta, faixa), None
            if codigo and not (i == 0 and anterior and codigo_da_faixa(anterior) == codigo):
                saida.append(faixa)
            elif anterior and (i == 0 or codigo or not tem_turmas(anterior)):
                saida[-1] = juntar(anterior, faixa)
            else:
                solta = faixa
    if solta:
        raise MatrizIlegivel(f"linha sem código: {solta['nome']}")
    return saida


def equivalentes_da_faixa(codigo, faixa):
    """Pares código, carga e grupo.

    As três células são listas independentes. Um código comprido quebra em duas linhas e
    desalinha a lista dele em relação à carga, então o casamento é pela ordem.
    """
    if codigo.startswith("ENADE"):
        return []
    linhas = [(topo, sem_espaco(t)) for topo, t in faixa["eq_disc"]]
    cargas = [int(t) for _, l in faixa["eq_cht"] for t in l.split() if t.isdigit()]
    codigos = list(linhas)
    # Junta o pedaço que sobrou da quebra até as duas listas terem o mesmo tamanho.
    while len(codigos) > len(cargas):
        i = next((i for i in range(1, len(codigos)) if len(codigos[i][1]) < 3), None)
        if i is None:
            break
        codigos[i - 1:i + 1] = [(codigos[i - 1][0], codigos[i - 1][1] + codigos[i][1])]
    if len(codigos) != len(cargas) or any(not RE_COD.match(c) for _, c in codigos):
        raise MatrizIlegivel(f"{codigo}: equivalentes {[c for _, c in codigos]} com cargas {cargas}")
    grupos = [(topo, t) for topo, t in faixa["eq_grupo"] if t.strip()]
    saida = [{"codigo": c, "cht": h, "grupo": None} for (_, c), h in zip(codigos, cargas)]
    for topo, texto in grupos:
        i = min(range(len(codigos)), key=lambda i: abs(codigos[i][0] - topo)) if codigos else None
        if i is None or abs(codigos[i][0] - topo) > 4:
            raise MatrizIlegivel(f"{codigo}: grupo {texto!r} sem matéria ao lado")
        saida[i]["grupo"] = texto
    return saida


def disciplina(faixa):
    codigo = codigo_da_faixa(faixa)
    if not RE_COD.match(codigo):
        raise MatrizIlegivel(f"código {codigo!r} fora do padrão")
    numeros = {}
    for coluna in NUMERICAS:
        texto = " ".join(t for _, t in faixa[coluna])
        achado = re.fullmatch(r"(\d+)(?:\s*horas?)?", texto)
        if not achado:
            raise MatrizIlegivel(f"{codigo}: {coluna} com {texto!r}")
        numeros[coluna] = int(achado[1])
    periodo = " ".join(t for _, t in faixa["periodo"]).strip()
    conjunto = re.fullmatch(r"\[(\d{1,4})\]", sem_espaco(" ".join(t for _, t in faixa["opt"])))
    if faixa["opt"] and not conjunto:
        raise MatrizIlegivel(f"{codigo}: conjunto {faixa['opt']}")
    requisitos = []
    for _, linha in faixa["prereq"]:
        requisitos += linha.split()
    ruins = [r for r in requisitos if not (RE_COD.match(r) or re.fullmatch(r"Período:\d{1,2}", r))]
    if ruins:
        raise MatrizIlegivel(f"{codigo}: pré-requisito {requisitos}")
    equivalentes = equivalentes_da_faixa(codigo, faixa)
    modelo = " ".join(t for _, t in faixa["modelo"]).title()
    # Guarapuava dá código comum ao ENADE (MCT11J). O histórico traz esse código, que fica
    # como equivalente para o casamento continuar valendo.
    prova = re.match(r"Enade (Ingressante|Concluinte)", modelo)
    if prova and not re.match(r"(AP)?ENADE", codigo):
        equivalentes = [{"codigo": codigo, "cht": 0, "grupo": None}]
        codigo = f"ENADE{prova[1][0]}"
    return {
        "codigo": codigo,
        "nome": " ".join(t for _, t in faixa["nome"]).title(),
        "periodo": int(periodo) if periodo.isdigit() else None,
        "conjunto": int(conjunto[1]) if conjunto else None,
        "modelo": modelo,
        "aulas_semanais": {c: numeros[c] for c in ("teoricas", "praticas", "total", "aps", "apcc")},
        "horas": {"ad": numeros["ad"], "chext": numeros["chext"], "chead": numeros["chead"],
                  "total": numeros["ch"]},
        "prerequisitos": requisitos,
        "equivalentes": equivalentes,
    }


def ler_pdf(caminho, palavras=None):
    paginas, limites, texto = [], None, []
    with pdfplumber.open(caminho) as pdf:
        folhas = [PaginaComPalavras(p, ps) for p, ps in zip(pdf.pages, palavras)] if palavras else pdf.pages
        cabecalho = folhas[0].extract_text() or ""
        for pagina in folhas:
            faixas, limites = faixas_da_pagina(pagina, limites)
            paginas.append(faixas)
            texto.append(pagina.extract_text() or "")
    faixas = juntar_pedacos(paginas)
    if not faixas:
        raise MatrizIlegivel("tabela com as 18 colunas não encontrada, o PDF está cortado ou sem texto")
    todo = "\n".join(texto)
    corte = todo.find("CÂMPUS:")
    if corte < 0 or "CHTOTALPPC" not in todo:
        raise MatrizIlegivel("rodapé com os totais ausente")
    cargas, conjuntos, eletiva = ler_rodape(todo[corte:])
    m = re.search(r"Matriz:\s*(\d+)", cabecalho)
    return {
        "matriz": int(m[1]),
        "curso": re.search(r"Curso\(s\):\s*(.+)", cabecalho)[1].strip().upper(),
        "campus": re.search(r"C[âa]mpus:\s*(.+)", cabecalho)[1].strip(),
        "fonte": "Consulta Curso e Matriz Curricular - Portal do Aluno UTFPR",
        "cargas": cargas,
        "conjuntos": conjuntos,
        "eletiva": eletiva,
        "disciplinas": [disciplina(f) for f in faixas],
    }


if __name__ == "__main__":
    logging.getLogger("pdfminer").setLevel(logging.ERROR)
    arquivo = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--palavras=")), None)
    palavras = None
    if arquivo:
        with open(arquivo, encoding="utf-8") as entrada:
            palavras = json.load(entrada)
    try:
        dados = ler_pdf(sys.argv[1], palavras)
    except MatrizIlegivel as erro:
        sys.exit(f"ERRO: {erro}")
    os.makedirs(os.path.dirname(os.path.abspath(sys.argv[2])), exist_ok=True)
    with open(sys.argv[2], "w", encoding="utf-8") as saida:
        json.dump(dados, saida, ensure_ascii=False, indent=1)
    print(f"matriz {dados['matriz']} | {dados['campus']} | {dados['curso']}")
    print(f"disciplinas: {len(dados['disciplinas'])} | conjuntos: {len(dados['conjuntos'])}")
