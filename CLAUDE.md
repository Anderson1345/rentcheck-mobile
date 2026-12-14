@AGENTS.md

- Las pruebas no pueden depender de la fecha de hoy: usa un reloj simulado o calcula lo esperado de forma independiente; nunca una cadena de fecha fija contra un valor relativo a hoy.

## Trabajo en la nube
Las reglas de la nube están en la sección «Trabajo en la nube» de AGENTS.md (importado arriba); no se repiten aquí. En corto: modo autónomo (no preguntar; decidir lo conservador y anotarlo en «Dudas»), reporte en `docs/reportes/<código>.md`, tsc + lint + `npx jest --maxWorkers=2` antes de subir, zona con `git diff --stat origin/main...HEAD`, nunca push a `main` ni merge. Las rutas `C:\…` y los scripts `.ps1` son solo del PC.
