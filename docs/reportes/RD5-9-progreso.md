# RD5-9 — Progreso

Rama `feat/rd5-9-cierre-v5`, desde `main` d6fb85f. Suite base: 175 suites y 3.176 pruebas en verde; expo-doctor 19/20.

| Fase | Estado |
|---|---|
| 1 · Limpieza | hecha |
| 2 · Arreglos y piezas | hecha |
| 3 · Arrendador (11 pantallas) | hecha |
| 4 · Acceso (3 pantallas) | hecha |
| 5 · Inquilino (10 pantallas) | hecha |
| 6 · Barrido y cierre | hecha |

**Siguiente paso:** ninguno; el cierre está en `RD5-9.md`.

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

## Fase 5
- **Más**: como la Cuenta del arrendador; comparten la cabecera (`v5/cuenta/Identidad`). El nombre sale del perfil y, si no llega, de la sesión. «Cerrar sesión» en línea, neutro.
- **Mi contrato** (documento): partes, arriendo, garantías, incrementos, pagos, documentos y fotos; «Reportar pago» fijo abajo con el contrato activo; «Gestionar contrato» al final. La grilla de accesos desaparece: «Documentos» y «Fotos» solo desplazaban la misma pantalla.
- **Estado de cuenta** y **Mis recibos**: cuaderno con las piezas de «Mis pagos». El recibo se abre en papel con el sello del mes (pagado o abono); sin estado de cuenta va sin sello.
- **Aviso y terminación**: los formularios legales son ahora los mismos para los dos roles (`v5/contratos/AccionesLegales`). La casilla más el botón reemplazan la alerta del sistema. «Confirmar terminación» de Mi contrato lleva a esa mesa en lugar de confirmarse con una alerta.
- **Agregar contrato**: «Pegar código», con el mismo hook de Entrar (`usePegarCodigo`).
- `VistaEstadoCuenta`, `BloqueRecibo` y `BotonesTerminacion` se quedaron sin uso y se borraron.
- Pruebas ajustadas:
  - `portalAcciones`: la alerta pasa a casilla y botón. Se conservan envío, cuerpo, doble toque, sin respuesta, 409 y rango de fechas; se agrega que sin casilla no se envía.
  - `portalInquilino`: cabecera, accesos y estado de cuenta con la estructura nueva; se agregan «Pegar código» y que un mes pagado no ofrece enviar.
  - `recibosInquilino` y `asistenteRecibo`: se montan con el proveedor del contrato; se agrega el sello.
  - `accionesContratoRediseno`: se retira la prueba de `VistaEstadoCuenta`, que solo cubría lo borrado.

## Fase 6
- Ninguna pila usa ya la cabecera nativa. Pasan a `PantallaV5`: arreglos del arrendador (lista y detalle), nueva solicitud y detalle de solicitud, y los estados de carga y error de estado de cuenta, revisar comprobante y contrato nuevo. También `diagnostico` y `+not-found`.
- Error previo corregido: Inicio, Pagos y Solicitudes del inquilino no dejaban espacio para la barra de estado del teléfono.
- Borrados 24 archivos de código, 5 de pruebas y 24 funciones o constantes que solo usaban sus pruebas.
- Área táctil mínima de 44 a 48 (`areaTactilMinima`, llave del arrendador y referencia de pago).
- Pruebas: `PantallaBase` pasa a `pantallaV5.test` (scroll, pie fijo, refrescar) y suma el volver con respaldo. En `inmuebleDetalle` y `contratosLectura`, «Reintentar →» es «Reintentar».
- Suite completa: 167 suites y 3.307 pruebas en verde.
