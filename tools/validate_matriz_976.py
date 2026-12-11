# -*- coding: utf-8 -*-
"""Valida a matriz 976 do Bacharelado em Design (Câmpus Curitiba, curso 213).

A matriz tem 2160h obrigatórias, 420h optativas em dois conjuntos de topo e
300h de extensão, sem eletiva. Nenhuma obrigatória traz CHEXT: toda a extensão
creditável por disciplina está em quatro optativas de 1128 (DIN7HU, FCH7XA,
SMCHAL e SMPROJ, 360h no total).

Anomalias conhecidas da fonte, auditadas no PDF e mantidas como estão:

- A1 Layout. É a única Consulta em A4 retrato. As linhas de uma célula ficam a
  ~3,6pt umas das outras e o nome é centralizado na altura da linha, então pode
  começar acima do código e terminar abaixo do "Turmas". O parser usa perfil
  próprio (COLS_976), extração com tolerância vertical de 1pt e delimita cada
  disciplina pelas bordas da célula de Período (REGUA_POR_CELULA).
- A2 Pré-requisito ausente em três projetos de 1129. DIN7AD e DIN7AE (PV) não
  exigem DIN74B, ao contrário dos outros PV. DIN7DA (PSE) não exige DIN75A, ao
  contrário dos outros PSE. Conferido na imagem das páginas 4, 5 e 6.
- A3 Período declarado x pré-requisito. As optativas de 1129 vêm com período 4,
  mas as famílias PE, PSE e PSIS exigem DIN75C, DIN75A e DIN75B, que são do 5º.
  Na prática só abrem a partir do 6º.
- A4 Grafia da fonte. "Proejto" (DIN7EH), "Complementartes" (DIN70B) e
  "Portifólio" (DIN75E e DIN77B) vêm assim do Portal e não são corrigidos.
- A5 Linha partida entre páginas. DIN7AD termina no pé da página 4 e só o
  "Turmas" passa para a 5. O bloco sem código no topo da página 5 é descartado.

Uso: python tools/validate_matriz_976.py [matriz.json] [turmas.json]
"""
import json
import os
import sys
from collections import Counter

BASE = os.path.dirname(os.path.abspath(__file__))
MATRIZ = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    BASE, "..", "data", "design", "matriz-976.json"
)
TURMAS = sys.argv[2] if len(sys.argv) > 2 else os.path.join(
    BASE, "..", "data", "design", "turmas", "2026-2.json"
)

with open(MATRIZ, encoding="utf-8") as arquivo:
    matriz = json.load(arquivo)

disciplinas = matriz["disciplinas"]
conjuntos = matriz["conjuntos"]
por_codigo = {d["codigo"]: d for d in disciplinas}
erros, avisos = [], []

# M1 — identidade e totais declarados no rodapé oficial.
esperado = {
    "obrigatorias": 2160,
    "optativas": 420,
    "extensao": 300,
    "eletiva": 0,
    "soma": 2880,
    "soma_sem_ext": 2580,
    "chext_disc_obrigatorias": 0,
    "chext_disc_optativas": 360,
    "ch_total_ppc": 2880,
}
if matriz.get("matriz") != 976:
    erros.append(f"M1 matriz {matriz.get('matriz')} != 976")
if matriz.get("campus") != "Curitiba":
    erros.append(f"M1 campus inesperado: {matriz.get('campus')}")
if "DESIGN" not in matriz.get("curso", ""):
    erros.append(f"M1 curso inesperado: {matriz.get('curso')}")
for campo, valor in esperado.items():
    if matriz["cargas"].get(campo) != valor:
        erros.append(f"M1 carga {campo} = {matriz['cargas'].get(campo)} != {valor}")

# M2 — unicidade, domínios, nomes limpos e soma das obrigatórias.
if len(por_codigo) != len(disciplinas):
    duplicados = [c for c, n in Counter(d["codigo"] for d in disciplinas).items() if n > 1]
    erros.append(f"M2 códigos duplicados: {duplicados}")
if len(disciplinas) != 174:
    erros.append(f"M2 {len(disciplinas)} disciplinas != 174 da fonte")
for d in disciplinas:
    if d["periodo"] not in range(1, 9):
        erros.append(f"M2 {d['codigo']}: período {d['periodo']}")
    if d["horas"]["total"] <= 0 and not d["codigo"].startswith("ENADE"):
        erros.append(f"M2 {d['codigo']}: CH total {d['horas']['total']}")
    # Sobra de cabeçalho ou de célula vizinha no nome (A1).
    for intruso in ("Código", "Disciplina", "Turmas", "Modelo De", "Formação"):
        if intruso in d["nome"]:
            erros.append(f"M2 {d['codigo']}: nome contaminado ({d['nome']})")
    if d["modelo"] not in {
        "Formação Básica E Científica", "Formação Profissional", "Formação Humanistica",
        "Atividades Complementares", "Estágio", "Trabalho De Conclusão",
        "Enade Ingressante", "Enade Concluinte",
    }:
        erros.append(f"M2 {d['codigo']}: modelo inesperado ({d['modelo']})")

obrigatorias = [d for d in disciplinas if d["conjunto"] is None]
soma_obrigatorias = sum(d["horas"]["total"] for d in obrigatorias)
if soma_obrigatorias != matriz["cargas"]["obrigatorias"]:
    erros.append(
        f"M2 soma obrigatórias {soma_obrigatorias}h != "
        f"{matriz['cargas']['obrigatorias']}h"
    )

# M3 — pré-requisitos e equivalências apontam para códigos conhecidos.
for d in disciplinas:
    for requisito in d["prerequisitos"]:
        if not requisito.startswith("Período:") and requisito not in por_codigo:
            erros.append(f"M3 {d['codigo']}: pré-requisito {requisito} ausente")
    for equivalente in d["equivalentes"]:
        if not equivalente.get("codigo", "").strip() or equivalente.get("cht") is None:
            erros.append(f"M3 {d['codigo']}: equivalência incompleta {equivalente}")
# As equivalências da 976 apontam para a matriz antiga 540 (DIN8xx).
equivalencias = sum(len(d["equivalentes"]) for d in disciplinas)
if equivalencias != 9:
    erros.append(f"M3 {equivalencias} equivalências != 9 da fonte")

# M4 — os dois conjuntos de topo e a oferta de cada um.
if sorted(conjuntos) != ["1128", "1129"]:
    erros.append(f"M4 conjuntos inesperados: {sorted(conjuntos)}")
else:
    if conjuntos["1128"]["ch"] != 120 or conjuntos["1129"]["ch"] != 300:
        erros.append("M4 cargas de 1128/1129 diferentes de 120h/300h")
    if sum(c["ch"] for c in conjuntos.values()) != matriz["cargas"]["optativas"]:
        erros.append("M4 os conjuntos não somam as 420h optativas")
for d in disciplinas:
    if d["conjunto"] is not None and str(d["conjunto"]) not in conjuntos:
        erros.append(f"M4 {d['codigo']}: conjunto {d['conjunto']} ausente")
for codigo, conjunto in conjuntos.items():
    if conjunto.get("pai") is not None:
        erros.append(f"M4 conjunto {codigo}: a 976 não tem subárea")
    oferta = sum(d["horas"]["total"] for d in disciplinas if str(d["conjunto"]) == codigo)
    if oferta < conjunto["ch"]:
        erros.append(f"M4 conjunto {codigo}: oferta {oferta}h < {conjunto['ch']}h")
contagem = Counter(str(d["conjunto"]) for d in disciplinas if d["conjunto"] is not None)
# Contagem conferida no texto cru: 73 marcas [1128], 65 [1129] e 174 "Turmas".
if contagem != Counter({"1128": 73, "1129": 65}):
    erros.append(f"M4 distribuição por conjunto inesperada: {dict(contagem)}")

# M5 — extensão: as obrigatórias não creditam CHEXT, e a soma das optativas
# extensionistas bate com o rodapé.
chext_obrig = sum(d["horas"]["chext"] for d in obrigatorias)
chext_opt = sum(d["horas"]["chext"] for d in disciplinas if d["conjunto"] is not None)
if chext_obrig != matriz["cargas"]["chext_disc_obrigatorias"]:
    erros.append(f"M5 CHEXT das obrigatórias {chext_obrig}h != rodapé")
if chext_opt != matriz["cargas"]["chext_disc_optativas"]:
    erros.append(f"M5 CHEXT das optativas {chext_opt}h != rodapé")
extensionistas = sorted(d["codigo"] for d in disciplinas if d["horas"]["chext"] > 0)
if extensionistas != ["DIN7HU", "FCH7XA", "SMCHAL", "SMPROJ"]:
    erros.append(f"M5 optativas extensionistas inesperadas: {extensionistas}")

# M6 — fatos pontuais conferidos no documento oficial.
fatos = [
    ("DIN71A", lambda d: d["periodo"] == 1 and d["horas"]["total"] == 60,
     "Meios de Expressão: 60h no 1º período"),
    ("DIN70A", lambda d: d["modelo"] == "Estágio" and d["horas"]["total"] == 360,
     "Estágio Obrigatório: 360h"),
    ("DIN70B", lambda d: d["modelo"] == "Atividades Complementares" and d["horas"]["total"] == 120,
     "Atividades Complementares: 120h"),
    ("DIN77A", lambda d: d["periodo"] == 7 and d["horas"]["total"] == 60, "TCC 1 no 7º"),
    ("DIN78A", lambda d: d["periodo"] == 8 and d["modelo"] == "Trabalho De Conclusão", "TCC 2 no 8º"),
    ("DIN7HU", lambda d: d["nome"].startswith("Projetos Para Pessoas"),
     "nome de cinco linhas que começa acima do código (A1)"),
    ("DIN72B", lambda d: d["nome"] == "Ergonomia",
     "nome que recebia a sobra do anterior (A1)"),
    ("DIN7AA", lambda d: d["prerequisitos"] == ["DIN74B"], "PV exige DIN74B"),
    ("DIN7AD", lambda d: d["prerequisitos"] == [], "PV sem pré-requisito na fonte (A2)"),
    ("DIN7DA", lambda d: d["prerequisitos"] == [], "PSE sem pré-requisito na fonte (A2)"),
    ("DIN7CA", lambda d: d["prerequisitos"] == ["DIN75C"], "PE exige DIN75C (A3)"),
    ("DIN71D", lambda d: d["equivalentes"][0]["codigo"] == "DIN81F", "equivale a DIN81F da 540"),
]
for codigo, teste, descricao in fatos:
    if codigo not in por_codigo:
        erros.append(f"M6 {codigo} ausente ({descricao})")
    elif not teste(por_codigo[codigo]):
        erros.append(f"M6 {codigo} falhou: {descricao}")

# M7 — a oferta vigente pertence ao curso e cruza códigos da matriz.
if os.path.exists(TURMAS):
    with open(TURMAS, encoding="utf-8") as arquivo:
        turmas = json.load(arquivo)
    if "DESIGN" not in (turmas.get("curso") or ""):
        erros.append(f"M7 curso da oferta inesperado: {turmas.get('curso')}")
    ofertadas = {d["codigo"] for d in turmas["disciplinas"]}
    reconhecidas = ofertadas & set(por_codigo)
    if len(reconhecidas) < len(ofertadas) * 0.5:
        erros.append(
            f"M7 só {len(reconhecidas)} de {len(ofertadas)} ofertadas cruzam a matriz 976"
        )
    print(
        f"[M7] {len(ofertadas)} disciplinas ofertadas | "
        f"{len(reconhecidas)} reconhecidas diretamente pela matriz 976"
    )
else:
    avisos.append("M7 pulado: arquivo de turmas não encontrado")

print(f"\nERROS: {len(erros)}")
for erro in erros:
    print("  !!", erro)
print(f"avisos: {len(avisos)}")
for aviso in avisos:
    print("  ~", aviso)
print(
    f"\nresumo: {len(disciplinas)} disciplinas | "
    f"{soma_obrigatorias}h obrigatórias | {len(conjuntos)} conjuntos | "
    f"{chext_opt}h de CHEXT em optativas"
)
sys.exit(1 if erros else 0)
