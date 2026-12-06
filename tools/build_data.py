#!/usr/bin/env python3
"""Convierte la matriz y el catálogo de errores (xlsx) al JSON que consume la webapp."""
import json
from datetime import date, datetime
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "source"
OUT = ROOT / "data" / "matriz.json"
SPRINTS = ROOT / "data" / "sprints.json"
EPIC_COLORS = {
    "SE": "#1f77b4", "GC": "#2ca02c", "SC": "#ff7f0e",
    "AF": "#9467bd", "TH": "#8c564b", "PL": "#7f7f7f",
}

SHEETS = {
    "epicas": (
        "Épicas",
        {
            "Código": "codigo", "Épica": "epica", "Proceso": "proceso",
            "Problema que atiende": "problema", "Historias": "historias", "RF": "rf",
            "RNF": "rnf", "RN": "rn", "UT": "ut", "IT": "it", "UI": "ui",
            "NF": "nf", "Total pruebas": "total",
        },
    ),
    "historias": (
        "Historias",
        {
            "ID": "id", "Épica": "epica", "Título": "titulo",
            "Como / quiero / para": "narrativa", "Prioridad": "prioridad",
            "Componentes": "componentes", "IA": "ia", "Proceso y gestión": "proceso",
            "RF": "rf", "RNF": "rnf", "RN": "rn", "Nº AC": "n_ac",
            "UT": "ut", "IT": "it", "UI": "ui", "NF": "nf",
            "Total pruebas": "total", "Cobertura": "cobertura", "Estado": "estado",
        },
    ),
    "criterios": (
        "Criterios de aceptación",
        {
            "ID criterio": "id", "Historia": "historia", "Épica": "epica", "Nº": "n",
            "Criterio": "criterio", "Tipo": "tipo", "Pruebas de la historia": "pruebas",
            "Cobertura de la historia": "cobertura", "Trazabilidad AC→prueba": "trazabilidad",
        },
    ),
    "rf": (
        "Requisitos funcionales",
        {
            "RF": "codigo", "Enunciado": "enunciado", "Grupo/proceso": "proceso",
            "Épica": "epica", "Gestión": "gestion", "Historias": "historias",
            "RN asociadas": "rn", "Pruebas": "pruebas", "Nº historias": "n_historias",
            "Nº pruebas": "n_pruebas",
        },
    ),
    "rnf": (
        "Requisitos no funcionales",
        {
            "RNF": "codigo", "Atributo": "atributo", "Requisito / umbral": "requisito",
            "ISO/IEC 25010": "iso", "Historias": "historias", "Pruebas": "pruebas",
            "Nº historias": "n_historias", "Nº pruebas": "n_pruebas",
        },
    ),
    "rn": (
        "Reglas de negocio",
        {
            "RN": "codigo", "Regla": "regla", "Proceso": "proceso",
            "Historias": "historias", "RF asociados": "rf", "Pruebas": "pruebas",
            "Nº historias": "n_historias", "Nº pruebas": "n_pruebas",
        },
    ),
    "cu": (
        "Casos de uso",
        {
            "CU": "codigo", "Caso de uso": "caso", "Proceso": "proceso", "Épica": "epica",
            "Integración (IT)": "it", "Interfaz (UI)": "ui", "Todas las pruebas": "pruebas",
            "Cobertura": "cobertura",
        },
    ),
    "casos": (
        "Casos de prueba",
        {
            "ID": "id", "Nivel": "nivel", "Componente/canal": "componente",
            "Título": "titulo", "Precondiciones": "precondiciones", "Pasos y datos": "pasos",
            "Resultado esperado": "resultado", "Prioridad": "prioridad",
            "Tipo de ejecución": "tipo_ejecucion", "Responsable y estado": "responsable",
            "Estado": "estado", "Historia(s)": "historias",
            "Historia(s) sin alta": "historias_sin_alta", "Épica": "epica", "CU": "cu",
            "RF": "rf", "RNF": "rnf", "RN": "rn", "Origen relación": "origen_relacion",
            "Fuente": "fuente", "Modalidad": "modalidad", "Motivo": "motivo",
        },
    ),
    "relaciones": (
        "Relaciones",
        {
            "Origen (tipo)": "origen_tipo", "Origen (código)": "origen",
            "Relación": "relacion", "Destino (tipo)": "destino_tipo",
            "Destino (código)": "destino", "Origen de la relación": "origen_relacion",
        },
    ),
}

ERRORES = {
    "Código original": "codigo_original", "Código normalizado": "codigo",
    "Significado": "significado", "Mensaje propuesto al usuario": "mensaje",
    "Estado": "estado_mensaje", "Área": "area", "Tipo": "tipo",
    "Colisión con": "colision", "Dónde se usa": "usa", "Nota": "nota",
}


def clean(value):
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, str):
        return value.strip()
    return value


def read_table(sheet, mapping):
    header_row = [clean(c) for c in next(sheet.iter_rows(min_row=3, max_row=3, values_only=True))]
    index = {name: i for i, name in enumerate(header_row) if name}
    missing = [name for name in mapping if name not in index]
    if missing:
        raise SystemExit(f"Faltan columnas en «{sheet.title}»: {missing}")
    rows = []
    for row in sheet.iter_rows(min_row=4, values_only=True):
        if not row or row[0] is None or str(row[0]).strip() == "":
            continue
        rows.append({key: clean(row[index[name]]) for name, key in mapping.items()})
    return rows


def main():
    matriz = openpyxl.load_workbook(SOURCE / "Matriz_Trazabilidad_QA_v2.xlsx", read_only=True)
    data = {"meta": {
        "generated": datetime.now().isoformat(timespec="seconds"),
        "matriz": "Matriz_Trazabilidad_QA_v2.xlsx",
        "catalogo": "Catalogo_Errores_QA_v1.xlsx",
    }}
    for key, (sheet_name, mapping) in SHEETS.items():
        data[key] = read_table(matriz[sheet_name], mapping)

    catalogo = openpyxl.load_workbook(SOURCE / "Catalogo_Errores_QA_v1.xlsx", read_only=True)
    data["errores"] = read_table(catalogo["Catálogo"], ERRORES)

    for epica in data["epicas"]:
        epica["color"] = EPIC_COLORS.get(epica["codigo"], "#7f7f7f")
    data["meta"]["epic_colors"] = EPIC_COLORS

    sprints = json.loads(SPRINTS.read_text(encoding="utf-8")) if SPRINTS.exists() else {}
    sprint_of = sprints.get("historias", {})
    order = {s["name"]: i for i, s in enumerate(sorted(sprints.get("sprints", []), key=lambda s: s.get("start") or ""))}
    for historia in data["historias"]:
        historia["sprint"] = sprint_of.get(historia["id"], "")
    for caso in data["casos"]:
        codes = [code.strip() for code in caso.get("historias", "").split(",")]
        caso["sprints"] = sorted({sprint_of[code] for code in codes if sprint_of.get(code)}, key=lambda name: order.get(name, len(order)))
    data["meta"]["sprints"] = sorted({name for caso in data["casos"] for name in caso["sprints"]}, key=lambda name: order.get(name, len(order)))
    data["meta"]["counts"] = {key: len(value) for key, value in data.items() if isinstance(value, list)}

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{OUT} · {OUT.stat().st_size / 1024:.0f} KB · {data['meta']['counts']}")


if __name__ == "__main__":
    main()
