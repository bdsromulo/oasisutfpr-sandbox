# -*- coding: utf-8 -*-
"""Turmas dos semestres arquivados, servidas como arquivo estático (TASK-115).

Uso:
    python tools/gerar_turmas_arquivadas.py [--acervo PASTA] [--conferir]

Lê duas fontes e grava ``public/turmas-arquivadas/``.

- ``Turmas Abertas JSON/<Câmpus>/<semestre>/<curso>.json`` no acervo, de 2018/1 a 2024/2.
- ``data/ofertas/<câmpus>/<semestre>/<curso>.json`` no repositório, para os semestres que
  saíram do seletor do Planejamento (hoje 2025/1).

O último semestre arquivado é ``ULTIMO_ARQUIVADO``. Ele é sempre o anterior a
``PRIMEIRO_SEMESTRE_DO_SELETOR``, de ``src/domain/semestres.ts``, e
``tests/semestres-arquivados.test.ts`` cobra isso.

Por que não fica em ``data/``. O site baixa cada arquivo por ``fetch``, só quando a pessoa
abre aquele semestre. Dentro de ``data/`` cada um viraria um chunk do Vite, com milhares de
módulos no build. ``public/`` é copiado como está.

Formato de ``<câmpus>/<semestre>/<curso>.json``
  ``professores``, ``salas``, ``prioridades``, ``enquadramentos`` e ``reservas`` guardam cada
  valor uma vez. As turmas apontam para eles pela posição. Dois cursos podem ter a mesma ordem
  de prioridade, por isso ela vai junto do nome.
  disciplina: [código, nome, aulas presenciais, aulas assíncronas, horas de extensão, turmas]
  turma: [código, vagas, vagas de calouros, reserva, enquadramento, prioridade, professores,
          horários, matrizes em que é optativa]
  horários: [[sala, "2M1 2M2"], ...], com o dia, o turno e a aula de cada slot.
Quem lê é ``src/domain/ofertas/arquivadas.ts``.

``indice.json`` diz em quais semestres cada curso abriu turma. Curso que não está no catálogo
de hoje leva o nome junto. Semestre sem turma do curso não gera arquivo.

Garantias. Cada oferta passa por ``validar_estrutura`` e é expandida de volta para comparar
com a fonte. Só três coisas não voltam iguais, e nenhuma é informação: a repetição idêntica de
um horário, a ordem dos horários e o separador que falta em ``professores_raw``. Qualquer
outra diferença é erro, e com erro nada é gravado.

``--conferir`` não grava. Sai com 1 se o que está no repositório for diferente do gerado.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import material
from campus import CAMPI, Campus
from gerar_catalogo_cursos import NAO_SAO_CURSOS, OCULTOS
from validate_turmas_estrutura import validar_estrutura

RAIZ = Path(__file__).resolve().parent.parent
OFERTAS = RAIZ / "data" / "ofertas"
CATALOGO = RAIZ / "data" / "catalogo" / "cursos.json"
SAIDA = RAIZ / "public" / "turmas-arquivadas"
PASTA_NO_ACERVO = "Turmas Abertas JSON"

ULTIMO_ARQUIVADO = "2025-1"

# Cursos que abriram turma no passado e não estão no catálogo de hoje. O acervo só traz a
# abreviação do Portal. Curso com turma e sem nome aqui para o script.
NOMES_ANTIGOS: dict[tuple[str, str], str] = {
    ("campo-mourao", "14"): "Técnico Integrado em Informática",
    ("curitiba", "208"): "Técnico Integrado em Mecânica",
    ("curitiba", "209"): "Técnico Integrado em Segurança do Trabalho",
    ("curitiba", "210"): "Técnico Integrado em Eletrônica",
    ("curitiba", "218"): "Tecnologia em Comunicação Institucional",
    ("dois-vizinhos", "9"): "Licenciatura em Educação do Campo",
    ("pato-branco", "221"): "Técnico em Agrimensura",
}

# Turmas de idioma que só existem no histórico. As de hoje estão em NAO_SAO_CURSOS. O dono
# decidiu em 22/12/2026 que só entra curso formalizado.
IDIOMAS_ANTIGOS: set[tuple[str, str]] = {
    ("campo-mourao", "36"), ("campo-mourao", "44"),
    ("cornelio-procopio", "13"), ("cornelio-procopio", "63"), ("cornelio-procopio", "75"),
    ("cornelio-procopio", "78"), ("cornelio-procopio", "80"), ("cornelio-procopio", "82"),
    ("curitiba", "35"),
    ("dois-vizinhos", "22"), ("dois-vizinhos", "23"), ("dois-vizinhos", "24"), ("dois-vizinhos", "28"),
    ("guarapuava", "8"),
    ("ponta-grossa", "12"), ("ponta-grossa", "43"), ("ponta-grossa", "73"),
}

RE_SEMESTRE = re.compile(r"^\d{4}-[12]$")
ORDEM_DO_TURNO = {"M": 0, "T": 1, "N": 2}


def _slot(h: dict) -> str:
    return f"{h['dia']}{h['turno']}{h['aula']}"


def _ordem_do_slot(slot: str) -> tuple[int, int, int]:
    return int(slot[0]), ORDEM_DO_TURNO[slot[1]], int(slot[2])


class _Tabela:
    """Guarda cada valor uma vez e devolve a posição dele."""

    def __init__(self) -> None:
        self.valores: list = []
        self._posicao: dict[str, int] = {}

    def __call__(self, valor) -> int:
        chave = json.dumps(valor, ensure_ascii=False)
        if chave not in self._posicao:
            self._posicao[chave] = len(self.valores)
            self.valores.append(valor)
        return self._posicao[chave]


def compactar(oferta: dict) -> dict:
    professores, salas, prioridades = _Tabela(), _Tabela(), _Tabela()
    enquadramentos, reservas = _Tabela(), _Tabela()
    disciplinas = []
    for d in oferta["disciplinas"]:
        turmas = []
        for t in d["turmas"]:
            por_sala: dict[int, set[str]] = {}
            for h in t["horarios"]:
                por_sala.setdefault(salas([h["sala"], h["sede"]]), set()).add(_slot(h))
            turmas.append([
                t["codigo"], t["vagas_total"], t["vagas_calouros"], reservas(t["reserva"]),
                enquadramentos(t["enquadramento"]),
                prioridades([[p["ordem"], p["curso"]] for p in t["prioridade_cursos"]]),
                [professores(p) for p in t["professores"]],
                [[s, " ".join(sorted(slots, key=_ordem_do_slot))] for s, slots in por_sala.items()],
                t["optativa_matrizes"],
            ])
        disciplinas.append([
            d["codigo"], d["nome"], d["aulas_semanais_presenciais"], d["aulas_semanais_assincronas"],
            d["horas_semestrais_extensionistas"], turmas,
        ])
    return {
        "curso": oferta["curso"], "semestre": oferta["semestre"], "fonte": oferta["fonte"],
        "professores": professores.valores, "salas": salas.valores, "prioridades": prioridades.valores,
        "enquadramentos": enquadramentos.valores, "reservas": reservas.valores,
        "disciplinas": disciplinas,
    }


def expandir(c: dict) -> dict:
    """O inverso de ``compactar``. A versão do site está em ``arquivadas.ts``."""
    disciplinas = []
    for codigo, nome, presenciais, assincronas, extensao, turmas in c["disciplinas"]:
        saida = []
        for t in turmas:
            cod, vagas, calouros, reserva, enq, prio, profs, horarios, optativas = t
            nomes = [c["professores"][i] for i in profs]
            saida.append({
                "codigo": cod, "enquadramento": c["enquadramentos"][enq], "vagas_total": vagas,
                "vagas_calouros": calouros, "reserva": c["reservas"][reserva],
                "prioridade_cursos": [
                    {"ordem": ordem, "curso": curso} for ordem, curso in c["prioridades"][prio]
                ],
                "horarios": [
                    {"dia": int(s[0]), "turno": s[1], "aula": int(s[2]),
                     "sala": c["salas"][i][0], "sede": c["salas"][i][1]}
                    for i, slots in horarios for s in slots.split()
                ],
                "professores_raw": ", ".join(nomes), "professores": nomes,
                "optativa_matrizes": optativas, "optativa": bool(optativas),
            })
        disciplinas.append({
            "codigo": codigo, "nome": nome, "aulas_semanais_presenciais": presenciais,
            "aulas_semanais_assincronas": assincronas, "horas_semestrais_extensionistas": extensao,
            "turmas": saida,
        })
    return {"curso": c["curso"], "semestre": c["semestre"], "fonte": c["fonte"], "disciplinas": disciplinas}


def normalizar(oferta: dict) -> dict:
    """A oferta sem o que o formato não promete devolver (ver Garantias, no docstring)."""
    def chave(h: dict):
        return (*_ordem_do_slot(_slot(h)), h["sala"] or "", h["sede"])

    disciplinas = []
    for d in oferta["disciplinas"]:
        turmas = []
        for t in d["turmas"]:
            horarios = {chave(h): h for h in t["horarios"]}
            turmas.append({
                **t,
                "horarios": [horarios[k] for k in sorted(horarios)],
                "professores_raw": re.sub(r"[,\s]+", " ", t["professores_raw"]).strip(),
            })
        disciplinas.append({**d, "turmas": turmas})
    return {k: oferta[k] for k in ("curso", "semestre", "fonte")} | {"disciplinas": disciplinas}


def serializar(compacta: dict) -> str:
    """Uma disciplina por linha, para o diff mostrar o que mudou."""
    def j(v) -> str:
        return json.dumps(v, ensure_ascii=False, separators=(",", ":"))

    cabeca = ",\n".join(f"{j(k)}:{j(v)}" for k, v in compacta.items() if k != "disciplinas")
    return "{" + cabeca + ',\n"disciplinas":[\n' + ",\n".join(j(d) for d in compacta["disciplinas"]) + "\n]}\n"


def converter(caminho: Path, campus: Campus, semestre: str) -> tuple[str | None, list[str]]:
    """(texto do arquivo, erros). Texto nulo quando o curso não abriu turma no semestre."""
    onde = f"{campus.id}/{semestre}/{caminho.stem}"
    oferta = json.loads(caminho.read_text(encoding="utf-8"))
    if oferta.get("semestre") != semestre or oferta.get("codigo_curso") != caminho.stem:
        return None, [f"{onde}: o conteúdo é de {oferta.get('codigo_curso')} em {oferta.get('semestre')}"]
    if not any(d["turmas"] for d in oferta["disciplinas"]):
        return None, []
    # O arquivo já foi validado na coleta. A tolerância a salas simultâneas vale também em
    # Curitiba, porque as ofertas antigas de lá têm turma em duas salas no mesmo horário.
    erros, _ = validar_estrutura(oferta, salas_simultaneas=True)
    if erros:
        return None, [f"{onde}: {e}" for e in erros]
    texto = serializar(compactar(oferta))
    if normalizar(expandir(json.loads(texto))) != normalizar(oferta):
        return None, [f"{onde}: a oferta expandida é diferente da fonte"]
    return texto, []


def fontes(acervo: Path) -> list[tuple[Campus, str, Path]]:
    """Todos os arquivos de curso a converter, sem os idiomas e os cursos ocultos."""
    achados: dict[tuple[str, str, str], tuple[Campus, str, Path]] = {}
    for campus in CAMPI:
        for base in (acervo / campus.nome, OFERTAS / campus.id):
            for pasta in sorted(base.iterdir()) if base.is_dir() else []:
                if not RE_SEMESTRE.match(pasta.name) or pasta.name > ULTIMO_ARQUIVADO:
                    continue
                for arquivo in sorted(pasta.glob("[0-9]*.json")):
                    par = (campus.id, arquivo.stem)
                    if par in NAO_SAO_CURSOS or par in OCULTOS or par in IDIOMAS_ANTIGOS:
                        continue
                    achados[(campus.id, pasta.name, arquivo.stem)] = (campus, pasta.name, arquivo)
    return list(achados.values())


def montar_indice(com_turma: set[tuple[str, str, str]]) -> tuple[str, list[str]]:
    """Texto do ``indice.json`` a partir de (câmpus, semestre, curso) com turma."""
    erros = []
    catalogo = json.loads(CATALOGO.read_text(encoding="utf-8"))["campi"]
    de_hoje = {(c["id"], k["codigo"]) for c in catalogo for k in c["cursos"]}
    semestres = sorted({s for _, s, _ in com_turma})
    campi = []
    for campus in CAMPI:
        linhas = []
        for codigo in sorted({k for c, _, k in com_turma if c == campus.id}, key=int):
            curso: dict = {"codigo": codigo}
            if (campus.id, codigo) not in de_hoje:
                nome = NOMES_ANTIGOS.get((campus.id, codigo))
                if not nome:
                    erros.append(f"{campus.id} {codigo}: tem turma e não está no catálogo. "
                                 "Acrescente em NOMES_ANTIGOS ou IDIOMAS_ANTIGOS.")
                curso["nome"] = nome
            curso["semestres"] = sorted(s for c, s, k in com_turma if (c, k) == (campus.id, codigo))
            linhas.append("  " + json.dumps(curso, ensure_ascii=False, separators=(",", ":")))
        campi.append(f' "{campus.id}":[\n' + ",\n".join(linhas) + "\n ]")
    return ('{"semestres":' + json.dumps(semestres, separators=(",", ":")) + ',\n"campi":{\n'
            + ",\n".join(campi) + "\n}}\n"), erros


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Gera as turmas dos semestres arquivados.")
    ap.add_argument("--acervo", type=Path, help=f"pasta '{PASTA_NO_ACERVO}'. Sem ela, usa OASIS_MATERIAL")
    ap.add_argument("--conferir", action="store_true", help="não grava, só diz se está em dia")
    args = ap.parse_args(argv)

    acervo = args.acervo
    if acervo is None:
        raiz = material.raiz()
        if raiz is None:
            sys.exit("Defina OASIS_MATERIAL com a raiz do acervo ou passe --acervo.")
        acervo = Path(raiz) / PASTA_NO_ACERVO
    sem_pasta = [c.nome for c in CAMPI if not (acervo / c.nome).is_dir()]
    if sem_pasta:
        sys.exit(f"{acervo} não tem as turmas de {', '.join(sem_pasta)}.")

    entradas = fontes(acervo)
    # O acervo fica no Drive, e o tempo é quase todo de espera de leitura.
    with ThreadPoolExecutor(8) as fila:
        convertidas = list(fila.map(lambda f: converter(f[2], f[0], f[1]), entradas))

    gerados: dict[str, str] = {}
    com_turma: set[tuple[str, str, str]] = set()
    erros: list[str] = []
    for (campus, semestre, caminho), (texto, problemas) in zip(entradas, convertidas):
        erros += problemas
        if texto is not None:
            gerados[f"{campus.id}/{semestre}/{caminho.stem}.json"] = texto
            com_turma.add((campus.id, semestre, caminho.stem))
    gerados["indice.json"], problemas = montar_indice(com_turma)
    erros += problemas
    if erros:
        print(f"{len(erros)} ERROS, nada foi gravado")
        for e in erros[:50]:
            print("  !!", e)
        return 1

    existentes = {p.relative_to(SAIDA).as_posix(): p for p in SAIDA.rglob("*.json")}
    mudou = [n for n, texto in gerados.items()
             if n not in existentes or existentes[n].read_bytes().replace(b"\r\n", b"\n") != texto.encode("utf-8")]
    sobrando = sorted(set(existentes) - set(gerados))
    tamanho = sum(len(t.encode("utf-8")) for t in gerados.values())
    print(f"{len(gerados) - 1} ofertas, {tamanho / 1e6:.1f} MB, 0 erros")
    if args.conferir:
        print("em dia" if not mudou and not sobrando else f"ERRO: {len(mudou)} diferentes e {len(sobrando)} sobrando")
        return 1 if mudou or sobrando else 0
    for nome in mudou:
        destino = SAIDA / nome
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_text(gerados[nome], encoding="utf-8", newline="\n")
    for nome in sobrando:
        existentes[nome].unlink()
    print(f"{len(mudou)} gravados, {len(sobrando)} removidos em {SAIDA}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
