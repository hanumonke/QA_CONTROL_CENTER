# QA Control Center · Promo 70

Webapp estática para llevar el control de las pruebas: filtra los 172 casos de la matriz de trazabilidad, navega las relaciones entre códigos, genera fichas con diagramas de flujo y registra las corridas con estado OK/FAIL por prueba.

**En línea:** https://hanumonke.github.io/QA_CONTROL_CENTER/

## Qué incluye

- **Casos de prueba**: filtros por texto, nivel (UT/IT/UI/NF), componente, prioridad, modalidad, estado, épica, sprint y estado de corrida. Cada épica usa el color de Taiga (SE, GC, SC, AF, TH, PL); la columna **Sprint** muestra el milestone de Taiga de la historia que cubre el caso.
- **Ficha por caso**: precondiciones, pasos numerados, resultado esperado y diagrama de flujo generado desde los pasos. Se puede **editar** cualquier campo de la ficha; cada cambio queda en una **bitácora de trazabilidad** (fecha, campo, antes, después, autor) exportable e importable.
- **Trazabilidad**: para cualquier código (historia, RF, RNF, RN, CU, prueba, error) muestra sus relaciones entrantes y salientes; cada nodo es navegable.
- **Errores**: los 21 códigos `ERR-*` con su mensaje propuesto.
- **Registro de corrida**: alta de ejecuciones (run_id, fecha, SHA, entorno, CAT-S1, resultado, defecto, evidencia) guardadas en el navegador; la tabla de casos marca OK/FAIL por prueba y exporta a `.docx` y JSON.
- **Tests**: inventario de los archivos de prueba de los repos, con enlace al código en GitHub y cruce contra los casos de la matriz. Un solo test abre el archivo; varios se agrupan en un desplegable.
- **Exportación a `.docx`** con el mismo estilo de los documentos de Entrega final: Arial 11 pt, A4 con márgenes de 1", títulos de 18/16/12 pt, tablas con encabezado `#e8f0f5` y pie de página con numeración.
- **Temas**: claro, oscuro y sepia, con selector en el encabezado y preferencia recordada.

## Cómo usarla (paso a paso)

### 1. Elegir qué vas a probar
1. Abre la app y usa los filtros de **Casos de prueba**: texto (ID, título, pasos), nivel (UT/IT/UI/NF), componente, prioridad, modalidad, estado, épica o sprint. El contador indica cuántos quedan.
2. Pulsa `/` en cualquier momento para saltar al buscador.
3. La columna **Corrida** muestra el último resultado (`OK`/`FAIL`) de cada prueba; el filtro **Corrida** permite ver «Sin correr», «Con OK» o «Con FAIL».

### 2. Preparar la corrida de un caso
1. Haz clic en la fila: se abre la **ficha** con precondiciones, pasos y resultado esperado, y el **diagrama de flujo** generado desde los pasos.
2. Pulsa **«Exportar ficha .docx»** para el formato Anexo QA del entregable.
3. Pulsa **«Ver trazabilidad»** para ver de dónde sale el caso (historia, RF, RN, CU) y navegar por cada código.

### 3. Registrar el resultado
1. Desde la ficha, pulsa **«Registrar corrida»**: abre el formulario con el caso, el run_id y la fecha ya puestos.
2. Completa SHA de dev, entorno, versión CAT-S1, resultado (OK/FAIL) y, si falló, el defecto (`TG-xxx`) y la evidencia. Pulsa **Guardar registro**.
3. El resumen muestra el total OK/FAIL y la tabla de casos se actualiza con la marca de corrida.

### 4. Cerrar el día
1. En **Registro de corrida**, pulsa **«Exportar .docx»** para el anexo y **«Exportar JSON»** como respaldo (el registro vive solo en tu navegador).
2. Sube el `.docx` al ticket de Taiga (TG-19) y el JSON a tu carpeta de Drive.

### 5. Editar una ficha y dejar trazabilidad
1. Abre la ficha y pulsa **«Editar ficha»**. Ajusta título, componente, prioridad, modalidad, responsable, estado, precondiciones, pasos, resultado o los enlaces de trazabilidad.
2. Escribe tu nombre en **Autor** (pestaña *Trazabilidad de cambios*) para firmar los cambios y pulsa **«Guardar cambios»**.
3. Cada campo modificado genera una entrada con fecha, valor anterior y nuevo en **Trazabilidad de cambios**. **«Restaurar original»** revierte la ficha y también deja constancia.
4. **Exportar JSON / .docx** guarda la bitácora; **Importar JSON** la restaura en otro navegador o equipo.

### 6. Inventario de tests
- Pestaña **Tests**: lista repo, framework, ID(s) de caso, archivo y línea. El enlace abre el código en GitHub; si el test aún no está publicado, se marca **sin publicar**.
- Regenera el inventario tras cambios en los repos:

```bash
python3 tools/build_tests.py
```

El script lee `../code/promo70-*`, busca la rama publicada de cada archivo y escribe `data/tests.json`. Un test sin ID de caso aparece como no trazado.

### 7. Consultar un error
- Pestaña **Errores**: busca por código, significado o mensaje; muestra qué pruebas usan cada `ERR-*`.

### 8. Cambiar el tema
- En el encabezado elige **Claro**, **Oscuro** o **Sepia**. La preferencia se guarda en el navegador.

Sin build ni dependencias instaladas: HTML + JS + Mermaid y `docx` desde CDN.

## Estructura

```
index.html            app estática
assets/app.js         lógica (filtros, trazabilidad, diagramas, registro, .docx)
assets/styles.css     estilos
data/matriz.json      datos generados desde los xlsx
data/sprints.json     sprint de Taiga por historia (milestone)
data/tests.json       inventario de tests y enlaces al código
source/*.xlsx         fuente de verdad (matriz v2 + catálogo de errores)
tools/build_data.py   xlsx + sprints → data/matriz.json
tools/build_sprints.py  Taiga → data/sprints.json
tools/build_tests.py  repos → data/tests.json
.github/workflows/    publicación automática en GitHub Pages
```

## Actualizar los datos

1. Edita la matriz o el catálogo de errores en Excel.
2. Copia los xlsx a `source/` (mismos nombres: `Matriz_Trazabilidad_QA_v2.xlsx` y `Catalogo_Errores_QA_v1.xlsx`).
3. Refresca el sprint de cada historia desde Taiga:

```bash
python3 tools/build_sprints.py
```

4. Regenera el JSON:

```bash
python3 tools/build_data.py
```

5. Commit y push a `main`: GitHub Pages se actualiza solo.

## Probar en local

`fetch` necesita HTTP, no abrir el archivo directamente:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Publicación

En *Settings → Pages* deja la fuente en **GitHub Actions**. Cada push a `main` ejecuta el workflow y publica la raíz del repo.

## Notas

- El registro de corrida, las ediciones de fichas y la bitácora viven en `localStorage` del navegador. Exporta el JSON si necesitas respaldo o compartir los cambios.
- La bitácora de cambios es local; para trabajo en equipo, exporta/importa el JSON o súbelo a Drive junto al entregable.
- Los diagramas son una lectura automática de los pasos; si un caso no trae pasos en la fuente, se avisa en la ficha.
- Los mensajes de error están en estado «Propuesto» y viven también en Taiga (TG-182).
