# RD5-9 — Progreso

Rama `feat/rd5-9-cierre-v5`, desde `main` d6fb85f. Suite base: 175 suites y 3.176 pruebas en verde; expo-doctor 19/20.

| Fase | Estado |
|---|---|
| 1 · Limpieza | hecha |
| 2 · Arreglos y piezas | hecha |
| 3 · Arrendador (11 pantallas) | hecha |
| 4 · Acceso (3 pantallas) | hecha |
| 5 · Inquilino (10 pantallas) | pendiente |
| 6 · Barrido y cierre | pendiente |

**Siguiente paso:** fase 5, pantallas del inquilino.

## Fase 1
- 47 archivos sin uso (6.970 líneas), la misma cuenta del chat guía. Otros 6 (986 líneas) solo los usaba la galería vieja: `AnilloRecaudo`, `GraficaAreaIngresos`, `MiniPlanoOcupacion`, `geometria`, `NavInferior` y `v2/acceso/PantallaAcceso` (esta la usaba `rol.tsx`).
- Borradas `rol.tsx` y `galeria.tsx`. Retirado EAS Update (workflow, guía, `expo-updates`, `updates` y `runtimeVersion`).
- Pruebas movidas:
  - `opcionesIgualQueGestionar` → `opcionesPorCaso`: 240 casos escritos, sacados del componente viejo y comprobados contra él antes de borrarlo.
  - `recordatorioCobro` probaba `BotonRecordatorio` a través de `QuienTeDebe`; ahora lo monta directamente. «Si el contrato no carga» y «la nota sale una vez» pasaron a `cobrar.test`.
  - `apkDemo`: los casos de la galería vieja comprueban ahora `galeria-v5`.
- Pruebas borradas, porque solo cubrían código borrado: `AccionLegalMantener`, `DeslizarParaConfirmar`, `MantenerParaConfirmar`, `inmuebles/cobro`, `geometria`, y los bloques `CeldasCodigo` (componentesV2), `CifraAnimada` (piezasRD2), «elección de rol» (accesoRediseno) y «Galería» (pantallas).

## Fase 2
- 2.1 `openapi.json` y tipos regenerados (95 rutas). `lectorComprobante.ts` usa los tipos generados. Los campos de IA2-BV5 solo se agregaron a datos simulados.
- 2.2 `alCerrarAMano` en el controlador de sesión borra el borrador; un 401 lo conserva.
- 2.3 `AvisoSinConexion` (`consultas/conexion.ts` lee la caché, sin sondeos) en Inicio, Pagos, Inmuebles, Contratos y Cuenta, y en Inicio, Pagos y Solicitudes del inquilino. Falta «Más» del inquilino (fase 5).
- 2.4 `FilaCola`: `lineasTitulo` y `lineasSubtitulo`. 2.5 `FilaLibro` sin detalle es un enlace; `FilaNavegacion` para menús. 2.6 `TarjetaLlave`: `ceja`.
- 2.7 Arreglos: una sola línea «estado · creado el …» en los dos detalles. 2.8 Asistente con cabecera v5. 2.10 Mis pagos: línea «Reportar aquí no mueve dinero…».
- 2.9 Ya funcionaba: `unidad/[unidadId]` envía inmueble y unidad y el contrato nuevo los elige; lo cubren pruebas existentes.
- 2.11 `PantallaV5` (cabecera, contenido, pie sobre el teclado), `formulario/FormularioV5`, `formulario/Controles` (movido de `nuevo-contrato/`) y `FilaDato`.
- Pruebas ajustadas por textos o rol: mantenimientoInquilino y mantenimientoArrendador (línea de estado y fecha), asistenteV2 (cabecera), textosYFilas y navegacionArrendador (filas de navegación son enlaces). `botonDe` y `hayBoton` aceptan también enlaces.

## Fase 3
- Piezas compartidas pasadas a v5 sin cambiar su API: `Boton`, `CampoTexto` (absorbe `CampoV5`), `CampoDinero`, `SelectorFecha` (antes `PasoFechas`), `ControlSegmentado`, `SelectorEstrato`, `SelectorTipoUnidad`, `EstadoMensaje`, `PortadaInmueble`, `SeccionFoto`. Nueva `v5/ErrorConReintento`.
- `v5/alertas/PantallaAlertas` sirve a los dos roles y reemplaza tres versiones y `FilaAlerta`. La alerta sin leer lleva la palabra «Nueva».
- Acceso y contrato creado comparten `CodigoAcceso`. Documentos: contrato vigente en papel y el resto en filas. Inventario: Entrega y Devolución; cada foto por subir se queda en el momento en que se agregó.
- Corregir contrato: si el servidor responde `CANON_SUPERA_TOPE_LEGAL`, se advierte y se reenvía con `confirmar_supera_tope` (campo ya existente).
- Avalúo catastral opcional al crear y editar un inmueble (`avaluo_catastral_centavos` y `avaluo_anio`, campos ya existentes): vacío no se envía; borrado viaja como null.
- Pruebas ajustadas: `Boton`, `CampoFormulario` y `PortadaInmueble` (aspecto v5); `contratosLectura` y `terminacionCorreccion` («Compartir código» es «Enviar por WhatsApp»); `inmuebleCrear` (5 campos, por el avalúo); `pazYSalvoArrendador` (el contrato simulado trae unidad e inquilino); `esquemas` (avalúo vacío en los datos).
- Pruebas nuevas: tope legal al corregir, avalúo, cambio de momento del inventario, tarjeta de la llave en el perfil.
- Suite completa: 171 suites y 3.378 pruebas en verde.

## Fase 4
- Recuperar, restablecer y verificar correo usan el marco de «Entrar» (`PantallaAccesoV5` y `CampoAcceso`), con el código grande. Mensajes, espera de 60 s, autollenado del código y paso del rol sin cambios.
- `PantallaAccesoV5` mide el teclado con `useSolapamientoTeclado`, como el resto de la v5: en Android la ventana no se encoge y tapaba lo de abajo.
- Prueba ajustada: `CampoFormulario` (la caja del código de seis dígitos es la de acceso).
