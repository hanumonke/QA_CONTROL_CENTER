# QA Control Center · Promo 70

Webapp estática para llevar el control de las pruebas: filtra los 172 casos de la matriz de trazabilidad, navega las relaciones entre códigos, genera fichas con diagramas de flujo y registra las corridas.

**En línea:** https://hanumonke.github.io/QA_CONTROL_CENTER/

## Qué incluye

- **Casos de prueba**: filtros por texto, nivel (UT/IT/UI/NF), componente, prioridad, modalidad, estado y épica.
- **Ficha por caso**: precondiciones, pasos, resultado esperado y diagrama de flujo generado desde los pasos.
- **Trazabilidad**: para cualquier código (historia, RF, RNF, RN, CU, prueba, error) muestra sus relaciones entrantes y salientes; cada nodo es navegable.
- **Errores**: los 21 códigos `ERR-*` con su mensaje propuesto.
- **Registro de corrida**: alta de ejecuciones (run_id, fecha, SHA, entorno, CAT-S1, resultado, defecto, evidencia) guardadas en el navegador; exportación a `.docx` y JSON.
- **Exportación de fichas** a `.docx`, formato Anexo QA.

Sin build ni dependencias instaladas: HTML + JS + Mermaid y `docx` desde CDN.

## Estructura

```
index.html            app estática
assets/app.js         lógica (filtros, trazabilidad, diagramas, registro, .docx)
assets/styles.css     estilos
data/matriz.json      datos generados desde los xlsx
source/*.xlsx         fuente de verdad (matriz v2 + catálogo de errores)
tools/build_data.py   xlsx → data/matriz.json
.github/workflows/    publicación automática en GitHub Pages
```

## Actualizar los datos

1. Edita la matriz o el catálogo de errores en Excel.
2. Copia los xlsx a `source/` (mismos nombres: `Matriz_Trazabilidad_QA_v2.xlsx` y `Catalogo_Errores_QA_v1.xlsx`).
3. Regenera el JSON:

```bash
python3 tools/build_data.py
```

4. Commit y push a `main`: GitHub Pages se actualiza solo.

## Probar en local

`fetch` necesita HTTP, no abrir el archivo directamente:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Publicación

En *Settings → Pages* deja la fuente en **GitHub Actions**. Cada push a `main` ejecuta el workflow y publica la raíz del repo.

## Notas

- El registro de corrida vive en `localStorage` del navegador. Exporta el JSON si necesitas respaldo.
- Los diagramas son una lectura automática de los pasos; si un caso no trae pasos en la fuente, se avisa en la ficha.
- Los mensajes de error están en estado «Propuesto» y viven también en Taiga (TG-182).
