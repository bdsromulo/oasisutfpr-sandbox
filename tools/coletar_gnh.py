# -*- coding: utf-8 -*-
"""Coleta o histórico de ofertas de um curso no Grade na Hora.

O Grade na Hora é um site estático. Cada oferta é um JSON em um caminho previsível,
o mesmo que a página monta ao clicar no curso:

    https://gradenahora.com.br/utfpr/<semestre>/listahorario<campus><ano>0<n>00<curso>.json

A página só aponta para o semestre atual e o anterior. Na coleta de Design (213)
o servidor respondeu apenas esses dois, então o que não for guardado a cada
período se perde. Este script tenta todos os semestres de um intervalo e guarda
o que existir, byte a byte, sem transformar nada. A conversão para o formato do
Oásis é trabalho do `parse_gnh.py`.

Os arquivos baixados são material de referência e ficam no acervo, fora do Git.

Uso:
  python tools/coletar_gnh.py --curso 213 --saida "<pasta no acervo>"
  python tools/coletar_gnh.py --curso 213 --campus 01 --desde 2012 --saida <pasta>

Códigos úteis de Curitiba (campus 01): 213 Design. Os demais estão nos botões de
https://gradenahora.com.br/utfpr/paginas/homepage.xml.
"""
from __future__ import annotations

import argparse
import datetime
import json
import os
import sys
import time
import urllib.error
import urllib.request

BASE = "https://gradenahora.com.br/utfpr"
AGENTE = "coletor-gnh/1.0"


def montar_url(semestre: str, campus: str, curso: str) -> str:
    return f"{BASE}/{semestre}/listahorario{campus}{semestre.replace('-', '0')}00{curso}.json"


def baixar(url: str) -> bytes | None:
    """Conteúdo do arquivo, ou None quando o servidor responde 404."""
    pedido = urllib.request.Request(url, headers={"User-Agent": AGENTE})
    try:
        with urllib.request.urlopen(pedido, timeout=30) as resposta:
            return resposta.read()
    except urllib.error.HTTPError as erro:
        if erro.code == 404:
            return None
        raise


def semestres(desde: int, ate: int):
    for ano in range(desde, ate + 1):
        for periodo in (1, 2):
            yield f"{ano}-{periodo}"


def resumir(bruto: bytes) -> dict:
    """Contagens da oferta. Levanta ValueError se o corpo não for uma oferta."""
    dados = json.loads(bruto.decode("utf-8-sig"))
    disciplinas = dados["disciplinas"]
    turmas = [t for d in disciplinas for t in d["turmas"]]
    return {
        "curso": dados.get("curso"),
        "ultima_atualizacao": dados.get("ultima_atualizacao"),
        "disciplinas": len(disciplinas),
        "turmas": len(turmas),
        "com_enquadramento": sum(1 for t in turmas if t.get("enquadramento")),
    }


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--curso", required=True, help="código do curso no Portal, com 3 dígitos (ex.: 213)")
    p.add_argument("--campus", default="01", help="código do câmpus (01 = Curitiba)")
    p.add_argument("--desde", type=int, default=2010)
    p.add_argument("--ate", type=int, default=datetime.date.today().year + 1)
    p.add_argument("--saida", required=True, help="pasta onde os JSON serão gravados")
    p.add_argument("--pausa", type=float, default=0.4, help="segundos entre pedidos")
    args = p.parse_args()

    curso = args.curso.zfill(3)
    os.makedirs(args.saida, exist_ok=True)
    indice = []
    for semestre in semestres(args.desde, args.ate):
        url = montar_url(semestre, args.campus, curso)
        bruto = baixar(url)
        time.sleep(args.pausa)
        if bruto is None:
            continue
        try:
            resumo = resumir(bruto)
        except (ValueError, KeyError, UnicodeDecodeError) as erro:
            print(f"{semestre}: resposta ignorada, não é uma oferta ({erro})", file=sys.stderr)
            continue
        nome = f"gnh-{semestre}.json"
        with open(os.path.join(args.saida, nome), "wb") as f:
            f.write(bruto)
        indice.append({"semestre": semestre, "arquivo": nome, "url": url, **resumo})
        print(
            f"{semestre}: {resumo['disciplinas']:3d} disciplinas, {resumo['turmas']:3d} turmas, "
            f"{resumo['com_enquadramento']:3d} com enquadramento (atualizado em {resumo['ultima_atualizacao']})"
        )

    if not indice:
        print("Nenhuma oferta encontrada. Confira os códigos de curso e câmpus.", file=sys.stderr)
        return 1
    with open(os.path.join(args.saida, "indice.json"), "w", encoding="utf-8") as f:
        json.dump(
            {"coletado_em": datetime.date.today().isoformat(), "curso": curso, "campus": args.campus, "ofertas": indice},
            f, ensure_ascii=False, indent=1,
        )
    print(f"{len(indice)} semestres gravados em {args.saida}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
