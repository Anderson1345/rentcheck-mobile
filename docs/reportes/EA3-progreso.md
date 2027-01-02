# EA3 · Progreso

Estado: TERMINADO
Última actualización: 2/1/2027 12:59 UTC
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
| P7 | Cierre | principal | cerrada: dos vueltas con el servidor del portal (589 de 589), `main` (494 de 494), visor y reporte | el último de la rama |

## Dudas y decisiones
- El grupo «(portal)» es público y siempre existe; sin portal muestra «Ahora no está disponible» encima.
- El formulario se llena sin cuenta y la cuenta se pide al enviar: así no se pierde lo escrito.
- Un contrato ya terminado con deuda o con algo por responder sigue mostrando las pestañas de quien vive en arriendo.
- `app.json` no cambia: abrir `https://…/a/<codigo>` directo en la app necesitaría un APK con ese dominio verificado. El botón de la página sí abre la app.
- La miniatura solo se manda con el portal activo: el servidor de hoy rechaza un segundo archivo.
- La sesión que retomó encontró P4 cerrada y P3 sin empezar: por eso P6 (B) va al tiempo con P3 (A), y P5 (A) después. El menú del chat (P3) monta `CuidadoEnLaCharla`, que llena P6.
- Las pantallas que faltan tienen un archivo provisional que empieza por «// Por hacer:».

## Para la próxima sesión
- No falta nada de EA3. Lo que sigue está en la sección 8 (probar en un teléfono) y la 10 de `EA3.md`.
