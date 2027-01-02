# EA3 · Progreso

Estado: EN CURSO
Última actualización: 2/1/2027 12:31 UTC (retomada: cierre de P7)
Rama de entrega: claude/ea3-portal · Ramas de los agentes: claude/ea3-a y claude/ea3-b

| Fase | Qué es | Quién | Estado | Commit |
|---|---|---|---|---|
| P0 | Base | principal | cerrada | b5e7412 |
| P1 | Publicar | A | cerrada y unida | b811494 |
| P2 | Buscar y ver un anuncio | B | cerrada y unida | 1b56c3c |
| P3 | Conversar y visitar | A | cerrada y unida | 9a46c9f |
| P4 | Guardar, comparar y «Avísame» | B | cerrada y unida | 3ce8b82 |
| P5 | Del anuncio al contrato | principal | cerrada | cd915d7 |
| P6 | Reportar, avisos y accesos | B | cerrada y unida | 6c81d4a |
| P7 | Cierre | principal | en curso: inventario, visor y punta a punta hechos; faltan las dos vueltas contra el servidor y poner sus cifras en EA3.md (donde dice @@) | |

## Dudas y decisiones
- El grupo «(portal)» es público y siempre existe; sin portal muestra «Ahora no está disponible» encima.
- El formulario se llena sin cuenta y la cuenta se pide al enviar: así no se pierde lo escrito.
- Un contrato ya terminado con deuda o con algo por responder sigue mostrando las pestañas de quien vive en arriendo.
- `app.json` no cambia: abrir `https://…/a/<codigo>` directo en la app necesitaría un APK con ese dominio verificado. El botón de la página sí abre la app.
- La miniatura solo se manda con el portal activo: el servidor de hoy rechaza un segundo archivo.
- La sesión que retomó encontró P4 cerrada y P3 sin empezar: por eso P6 (B) va al tiempo con P3 (A), y P5 (A) después. El menú del chat (P3) monta `CuidadoEnLaCharla`, que llena P6.
- Las pantallas que faltan tienen un archivo provisional que empieza por «// Por hacer:».

## Para la próxima sesión
- El principal hizo P5 mientras A hacía P3 y B hacía P6.
- Servidor de `main` para P7: worktree aparte, puerto 3003, base `rentcheck_main`; `npx jest -c pruebas-servidor/jest.config.js sin-portal`.
- Si se corta: unir lo que falte de claude/ea3-a y claude/ea3-b, y seguir con P7.
