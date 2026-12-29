#!/usr/bin/env python3
"""Lista o que a UTFPR publica sobre um curso, para o protocolo de curso novo.

Uso:
    python tools/fontes_curso.py <câmpus> --curso "<trecho do nome>" [--paginas]

Exemplo:
    python tools/fontes_curso.py campo-mourao --curso "engenharia química"

Varre três lugares do portal, pela API JSON pública (sem login):
1. a área do curso (PPC, projeto de abertura, regulamentos, contato);
2. a página de contatos da DIRGRAD do câmpus (coordenações e departamentos);
3. as listas de resoluções do COGEP que citam o curso e o câmpus.

Só lista, não baixa nem grava. A leitura das fontes e a comparação com a matriz
seguem o docs/PROTOCOLO-CURSO-NOVO.md. Usa só a biblioteca padrão.
"""
import argparse
import html
import json
import re
import sys
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor

PORTAL = "https://www.utfpr.edu.br"
CURSOS = "/cursos/coordenacoes/graduacao/"
CONTATOS = "/estrutura/grad/contatos/"
# Curitiba e Pato Branco fogem do padrão de endereço dos outros câmpus.
CONTATO_FORA_DO_PADRAO = {"curitiba": "dirgrad-ct", "pato-branco": "dirgrad-pb"}
LINK_DE_DOCUMENTO = re.compile(r"drive\.google|docs\.google|sites\.google|utfpr\.curitiba\.br|\.pdf(?:$|[/?])")
COGEP = "/documentos/conselhos/cogep/resolucoes"


def ler(caminho):
    pedido = urllib.request.Request(
        PORTAL + "/++api++" + caminho,
        headers={"Accept": "application/json", "User-Agent": "Mozilla/5.0"},
    )
    with urllib.request.urlopen(pedido, timeout=40) as resposta:
        return json.load(resposta)


def ler_ou_avisar(caminho):
    """Falha de rede aparece na saída, para ausência não parecer 'não existe'."""
    try:
        return ler(caminho)
    except Exception as erro:  # noqa: BLE001
        print(f"  NÃO LIDO {caminho}: {erro}")
        return {}


def sem_acento(texto):
    return unicodedata.normalize("NFD", texto).encode("ascii", "ignore").decode().lower()


def caminho_de(item):
    return item["@id"].split("utfpr.edu.br")[-1].replace("/++api++", "")


def textos(no):
    if isinstance(no, dict):
        for chave, valor in no.items():
            if isinstance(valor, str) and chave in ("text", "title", "plaintext"):
                yield valor
            else:
                yield from textos(valor)
    elif isinstance(no, list):
        for valor in no:
            yield from textos(valor)


def linhas_de_tabela(no):
    if isinstance(no, dict):
        if isinstance(no.get("cells"), list):
            texto = re.sub(r"\s+", " ", html.unescape(" ".join(textos(no["cells"])))).strip()
            links = re.findall(r'https?://[^"\\ ]+', json.dumps(no["cells"]))
            yield texto, list(dict.fromkeys(links))
        else:
            for valor in no.values():
                yield from linhas_de_tabela(valor)
    elif isinstance(no, list):
        for valor in no:
            yield from linhas_de_tabela(valor)


def area_do_curso(caminho, mostrar_paginas):
    achados = ler_ou_avisar(caminho + "/@search?b_size=500&metadata_fields=modified")
    itens = achados.get("items", [])
    if achados.get("items_total", 0) > len(itens):
        print(f"  ATENÇÃO: {achados['items_total']} itens, só {len(itens)} listados")
    for item in sorted(itens, key=caminho_de):
        if item["@type"] == "File" or (mostrar_paginas and item["@type"] == "Document"):
            print(f"  {str(item.get('modified'))[:10]} {item['title']}\n      {PORTAL}{caminho_de(item)}")
    # O PPC às vezes é só um link do Drive ou de um site do departamento numa página.
    paginas = [caminho] + [caminho_de(i) for i in itens if i["@type"] == "Document"]
    with ThreadPoolExecutor(6) as fila:
        for pagina, conteudo in zip(paginas, fila.map(ler_ou_avisar, paginas)):
            links = re.findall(r'https?://[^"\\ <>]+', json.dumps(conteudo.get("blocks", {})))
            for link in dict.fromkeys(links):
                if LINK_DE_DOCUMENTO.search(link):
                    print(f"  link em {pagina.split('/')[-1]}\n      {link}")


def resolucoes(curso, campus):
    raiz = ler_ou_avisar(COGEP)
    paginas = [caminho_de(i) for i in raiz.get("items", []) if i["@type"] == "Document"]
    with ThreadPoolExecutor(6) as fila:
        lidas = list(fila.map(ler_ou_avisar, paginas))
        # Alguns anos dividem a lista em subpáginas (2022, 2024).
        filhas = sorted({caminho_de(i) for p in lidas for i in p.get("items", [])
                         if i["@type"] == "Document"} - set(paginas))
        lidas += list(fila.map(ler_ou_avisar, filhas))
    vistas = set()
    for pagina in lidas:
        for texto, links in linhas_de_tabela(pagina.get("blocks", {})):
            limpo = sem_acento(texto)
            if curso in limpo and campus.replace("-", " ") in limpo and texto not in vistas:
                vistas.add(texto)
                print(f"  {texto[:260]}")
                for link in links[:2]:
                    print(f"      {link}")
    if not vistas:
        print("  nenhuma encontrada. Confira o nome do curso e procure também na web")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("campus", help="como no endereço do portal, por exemplo campo-mourao")
    ap.add_argument("--curso", required=True, help="trecho do nome do curso")
    ap.add_argument("--paginas", action="store_true", help="lista também as páginas, não só os arquivos")
    args = ap.parse_args()
    curso = sem_acento(args.curso)

    cursos = [i for i in ler(CURSOS + args.campus).get("items", []) if curso in sem_acento(i["title"])]
    if not cursos:
        print(f"Nenhum curso de {args.campus} com '{args.curso}' no nome")
    for item in cursos:
        print(f"\n== {item['title']}: {PORTAL}{caminho_de(item)}")
        area_do_curso(caminho_de(item), args.paginas)

    contato = CONTATOS + CONTATO_FORA_DO_PADRAO.get(args.campus, args.campus)
    print(f"\n== E-mails publicados pela DIRGRAD: {PORTAL}{contato}")
    pagina = json.dumps(ler_ou_avisar(contato))
    print("  " + ", ".join(sorted(set(re.findall(r"[\w.\-]+@utfpr\.edu\.br", pagina)))))

    print("\n== Resoluções do COGEP que citam o curso e o câmpus")
    resolucoes(curso, args.campus)


if __name__ == "__main__":
    main()
