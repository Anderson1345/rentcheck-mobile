# RD5-9 — Progreso

Rama `feat/rd5-9-cierre-v5`, desde `main` d6fb85f. Suite base: 175 suites y 3.176 pruebas en verde; expo-doctor 19/20.

| Fase | Estado |
|---|---|
| 1 · Limpieza | hecha |
| 2 · Arreglos y piezas | pendiente |
| 3 · Arrendador (11 pantallas) | pendiente |
| 4 · Acceso (3 pantallas) | pendiente |
| 5 · Inquilino (10 pantallas) | pendiente |
| 6 · Barrido y cierre | pendiente |

**Siguiente paso:** fase 2.1, actualizar `openapi.json` y regenerar los tipos.

## Fase 1
- 47 archivos sin uso (6.970 líneas), la misma cuenta del chat guía. Otros 6 (986 líneas) solo los usaba la galería vieja: `AnilloRecaudo`, `GraficaAreaIngresos`, `MiniPlanoOcupacion`, `geometria`, `NavInferior` y `v2/acceso/PantallaAcceso` (esta la usaba `rol.tsx`).
- Borradas `rol.tsx` y `galeria.tsx`. Retirado EAS Update (workflow, guía, `expo-updates`, `updates` y `runtimeVersion`).
- Pruebas movidas:
  - `opcionesIgualQueGestionar` → `opcionesPorCaso`: 240 casos escritos, sacados del componente viejo y comprobados contra él antes de borrarlo.
  - `recordatorioCobro` probaba `BotonRecordatorio` a través de `QuienTeDebe`; ahora lo monta directamente. «Si el contrato no carga» y «la nota sale una vez» pasaron a `cobrar.test`.
  - `apkDemo`: los casos de la galería vieja comprueban ahora `galeria-v5`.
- Pruebas borradas, porque solo cubrían código borrado: `AccionLegalMantener`, `DeslizarParaConfirmar`, `MantenerParaConfirmar`, `inmuebles/cobro`, `geometria`, y los bloques `CeldasCodigo` (componentesV2), `CifraAnimada` (piezasRD2), «elección de rol» (accesoRediseno) y «Galería» (pantallas).
