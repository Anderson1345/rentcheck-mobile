import { formatearPorcentaje } from '../contratos/acciones';
import { formatearFechaCorta } from '../utilidades/fechas';
import {
  ErrorApi,
  ErrorArchivo,
  ErrorCancelado,
  ErrorDespertando,
  ErrorSinConexion,
  ErrorTimeout,
  pudoLlegar,
} from './cliente';
import {
  MENSAJE_ARCHIVO_GRANDE,
  MENSAJE_ARCHIVO_ILEGIBLE,
  MENSAJE_COMPROBANTE_NO_VALIDO,
  MENSAJE_FOTO_GRANDE,
} from './mensajesArchivo';

export const MENSAJE_GENERICO = 'Ocurrió un error inesperado. Inténtalo de nuevo.';
export const MENSAJE_SIN_CONEXION =
  'No hay conexión a internet. Revisa tu red e inténtalo de nuevo.';
export const MENSAJE_TIMEOUT = 'El servidor tardó demasiado en responder. Inténtalo de nuevo.';
/** Se acabó la espera (o el borde de Render contestó por el servidor). */
export const MENSAJE_NO_CONECTO =
  'No pudimos conectar. Mira si tienes internet y prueba otra vez.';
/** Una escritura que nunca llegó al servidor: aquí sí se sabe. */
export const MENSAJE_NO_SE_ENVIO =
  'No pudimos conectar y no se envió nada. Mira si tienes internet y prueba otra vez.';

/**
 * Código de la API (`error.codigo`) → mensaje en español de Colombia.
 * Los códigos salen de docs/api/openapi.json, del filtro global de errores del backend
 * y de respuestas reales de producción. Si el backend agrega uno nuevo, se agrega aquí;
 * mientras tanto se muestra el mensaje genérico.
 */
export const MENSAJES_ERROR: Record<string, string> = {
  // Genéricos del filtro global (por estado HTTP)
  SOLICITUD_INVALIDA: 'La solicitud no es válida.',
  VALIDACION: 'Revisa los datos: alguno no es válido.',
  // Fuera del acceso, un 401 cierra la sesión (MENSAJE_SESION_VENCIDA); aquí se ve en el login.
  NO_AUTENTICADO: 'Credenciales inválidas. Revisa tu correo y tu contraseña.',
  PROHIBIDO: 'No tienes permiso para hacer esto.',
  NO_ENCONTRADO: 'No encontrado. Puede que ya no exista o que no tengas acceso.',
  CONFLICTO: 'Esto choca con información que ya existe. Revisa e inténtalo de nuevo.',
  CARGA_DEMASIADO_GRANDE: 'El archivo es demasiado grande.',
  DEMASIADAS_SOLICITUDES: 'Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo.',
  ERROR_INTERNO: 'Ocurrió un error en el servidor. Inténtalo de nuevo en unos minutos.',

  // Cuenta, correo y códigos de acceso
  CODIGO_INVALIDO: 'Código incorrecto o vencido.',
  DEMASIADOS_INTENTOS:
    'Demasiados intentos con códigos inválidos. Espera 15 minutos e inténtalo de nuevo.',
  CORREO_NO_DISPONIBLE: 'Esta función no está disponible por ahora.',
  CORREO_NO_VERIFICADO: 'Debes verificar tu correo antes de iniciar sesión.',
  REQUIERE_INICIO_SESION: 'Ya tienes una cuenta. Inicia sesión para agregar este contrato.',
  CAMPO_NO_EDITABLE: 'Alguno de los datos que intentas cambiar no se puede editar.',
  SIN_CAMPOS: 'No enviaste ningún dato para cambiar.',

  // Archivos
  // 415 por tipo declarado (el filtro global lo nombra por su estado, sin código propio).
  ERROR_415: 'Ese tipo de archivo no está permitido.',
  ARCHIVO_CONTENIDO_INVALIDO:
    'El contenido del archivo no coincide con su tipo. Usa una foto (JPG o PNG), un PDF o un video MP4 válido.',
  DOCUMENTO_NO_GENERADO: 'No se pudo generar el documento del contrato. Inténtalo de nuevo.',

  // Inmuebles y unidades
  ESTRATO_REQUERIDO: 'Debes indicar el estrato del inmueble.',
  CAMPOS_RESIDENCIALES_REQUERIDOS:
    'Para una unidad residencial debes indicar área, habitaciones, baños y ocupantes.',
  INMUEBLE_CON_DOCUMENTOS: 'Este inmueble tiene documentos y no se puede eliminar.',
  UNIDAD_CON_CONTRATO_ACTIVO: 'La unidad tiene un contrato activo y esta acción no se puede hacer.',

  // Contratos
  CEDULA_ARRENDADOR_REQUERIDA:
    'Antes de crear un contrato debes registrar tu cédula o NIT en tu perfil.',
  INQUILINO_REQUERIDO: 'Debes indicar el inquilino del contrato.',
  INQUILINO_AMBIGUO: 'Indica un inquilino existente o uno nuevo, no los dos.',
  INQUILINO_DATOS_INVALIDOS: 'Los datos del inquilino no son válidos.',
  PLANTILLA_NO_CORRESPONDE_A_UNIDAD: 'La plantilla elegida no corresponde a esta unidad.',
  FECHA_FIN_PASADA: 'La fecha de fin del contrato debe ser posterior a hoy.',
  TRASLAPE_DE_CONTRATOS: 'Las fechas se cruzan con otro contrato de esta unidad.',
  DEPOSITO_NO_PERMITIDO_VIVIENDA:
    'En vivienda urbana no se puede exigir depósito (Ley 820 de 2003).',
  CONTRATO_NO_ACTIVO: 'El contrato no está activo.',
  CONTRATO_NO_PROGRAMADO: 'El contrato no está programado.',
  CONTRATO_NO_EDITABLE: 'Este contrato ya no se puede corregir.',
  CONTRATO_YA_VINCULADO:
    'El inquilino ya vinculó este contrato, por lo que ya no se puede corregir.',
  TRANSICION_INVALIDA: 'Ese cambio de estado no está permitido.',

  // Incrementos, prórrogas y avisos
  INCREMENTO_ANTES_DE_12_MESES:
    'El incremento solo se puede aplicar cuando pasen 12 meses desde el inicio o desde el último incremento.',
  INCREMENTO_YA_APLICADO: 'El incremento ya se aplicó.',
  IPC_NO_CONFIGURADO: 'No hay un IPC configurado para el año que se necesita.',
  LLAVE_BREB_INVALIDA:
    'La llave Bre-B debe tener entre 3 y 60 caracteres, sin espacios. Puede ser tu celular, correo, documento o una llave alfanumérica.',
  PORCENTAJE_SUPERIOR_AL_IPC: 'En vivienda el incremento no puede superar el IPC del año anterior.',
  PRORROGA_FUERA_DE_VENTANA:
    'La prórroga solo se puede hacer dentro de los 90 días anteriores al vencimiento.',
  PRORROGA_YA_APLICADA: 'La prórroga ya se aplicó.',
  AVISO_YA_DADO: 'Ya hay un aviso de no renovación para este contrato.',
  AVISO_NO_DADO: 'No hay un aviso de no renovación para cancelar.',
  AVISO_FUERA_DE_PLAZO: 'El aviso de no renovación está fuera del plazo permitido.',
  NO_PUEDE_CANCELAR_AVISO_AJENO: 'Solo quien dio el aviso de no renovación puede cancelarlo.',

  // Terminación anticipada
  TERMINACION_YA_SOLICITADA: 'Ya hay una solicitud de terminación pendiente.',
  TERMINACION_NO_SOLICITADA: 'No hay una solicitud de terminación pendiente.',
  TERMINACION_YA_CONFIRMADA: 'La terminación ya fue confirmada.',
  NO_PUEDE_CONFIRMAR_SU_PROPIA_SOLICITUD: 'La otra parte es quien debe confirmar la solicitud.',
  NO_PUEDE_CANCELAR_SOLICITUD_AJENA: 'Solo quien hizo la solicitud puede cancelarla.',
  FECHA_EFECTIVA_INVALIDA: 'La fecha efectiva no es válida.',

  // Precio sugerido
  COMPARABLES_FUERA_DE_RANGO:
    'Revisa los arriendos parecidos: con esos valores no se puede calcular un precio.',

  // Pagos
  PERIODO_INVALIDO: 'El período elegido no es válido.',
  PERIODO_YA_PAGADO: 'Ese período ya está pagado.',
  SIN_PERIODOS_PENDIENTES: 'No hay períodos pendientes de pago.',
  FECHA_REPORTADA_ANTERIOR_A_INICIO:
    'La fecha del pago no puede ser anterior al inicio del contrato.',
  PAGO_YA_PROCESADO: 'Este pago ya fue procesado.',
  MOTIVO_REQUERIDO: 'Elige el motivo del rechazo.',
  MENSAJE_REQUERIDO: 'Escribe un mensaje que explique por qué.',

  // Recibos y paz y salvo (N1-A). El detalle por motivo del segundo vive en pagos/pazYSalvo.ts.
  PAGO_NO_APROBADO: 'Solo los pagos aprobados tienen recibo.',
  PAZ_Y_SALVO_NO_PROCEDE: 'No se puede emitir el paz y salvo por ahora.',

  // Solicitudes y envíos repetidos
  SOLICITUD_EN_PROCESO: 'Ya hay una solicitud en proceso.',
  IDEMPOTENCY_KEY_INVALIDA: 'No se pudo identificar el envío. Inténtalo de nuevo.',
  IDEMPOTENCY_KEY_REUTILIZADA: 'Este envío ya se había hecho con otros datos. Inténtalo de nuevo.',

  // ---- EA1 ----
  // Pagos anotados, anulados y en desacuerdo
  PAGO_POR_REVISAR: 'Ese mes tiene un pago por revisar. Revísalo antes de anotar otro.',
  POSIBLE_PAGO_DUPLICADO: 'Ya hay un pago por el mismo valor. Si es otro, confírmalo.',
  PAGO_CUBIERTO_POR_PAZ_Y_SALVO:
    'Después de este pago salió un paz y salvo. Para anular el pago, primero hay que anular el paz y salvo.',
  MOTIVO_NO_CORRESPONDE: 'Ese motivo es solo para pagos en efectivo.',
  PAGO_NO_ADMITE_RESPUESTA: 'Este pago ya no se puede responder. Mira cómo quedó.',
  PAGO_YA_RESPONDIDO: 'Este pago ya se respondió.',
  PAGO_NO_ADMITE_DESACUERDO: 'Aquí solo puedes decir algo de un pago que se anuló.',
  DESACUERDO_YA_ABIERTO: 'Ya hay un desacuerdo abierto sobre esto. Puedes agregar tu versión.',
  SIN_DESACUERDO_ABIERTO: 'Ese desacuerdo ya se cerró. Mira cómo quedó.',
  RESOLUCION_NO_CORRESPONDE: 'Este desacuerdo no se puede cerrar así. Mira cómo está ahora.',
  VERSION_VACIA: 'Escribe algo o pon una foto.',
  SIN_SALDO_ANTERIOR: 'Este arriendo no tiene un saldo de antes.',
  SUPERA_EL_SALDO: 'El abono es mayor que lo que falta del saldo de antes.',
  SALDO_MENOR_QUE_LO_ABONADO: 'El saldo no puede quedar por debajo de lo que ya se abonó.',
  SALDO_NO_EDITABLE:
    'Ya no se puede corregir: hay pagos anotados o quien vive ahí ya entró a su cuenta.',

  // Un arriendo que ya existe
  LUGAR_REQUERIDO: 'Falta decir cuál es el lugar.',
  LUGAR_AMBIGUO: 'Escoge una unidad que ya tienes o escribe una nueva, no las dos.',
  FECHA_INICIO_FUTURA: 'El arriendo ya existe: la fecha en que empezó no puede ser futura.',
  FECHA_FIN_REQUERIDA: 'En un local o un parqueadero hay que decir hasta cuándo va el arriendo.',
  CUENTAS_DESDE_INVALIDA:
    'Las cuentas empiezan un día 1, entre el mes en que empezó el arriendo y el mes que viene.',
  ULTIMO_AUMENTO_INVALIDO: 'El último aumento va entre el día en que empezó el arriendo y hoy.',
  ARCHIVO_REQUERIDO: 'Falta la foto o el PDF del contrato.',
  CONTRATO_NO_ADMITE_APORTADO: 'Este contrato lo hizo RentCheck: su documento ya está guardado.',
  DEMASIADAS_PAGINAS: 'Ya no caben más archivos en este contrato. Sube un solo PDF.',
  CEDULA_INQUILINO_REQUERIDA:
    'Falta la cédula de esta persona. Agrégala en su contrato antes de seguir.',
  CANON_SUPERA_TOPE_LEGAL: 'El arriendo pasa del tope que da la ley. Revísalo y confírmalo.',

  // Enlaces privados
  DEMASIADOS_ENLACES: 'Este arriendo ya tiene muchos enlaces vigentes. Anula alguno para crear otro.',

  // Cuenta y datos
  CONTRASENA_INCORRECTA: 'Esa no es tu contraseña. Escríbela otra vez.',
  POLITICA_DESACTUALIZADA: 'La política cambió. Léela otra vez antes de aceptarla.',
  TIENE_CONTRATOS_VIGENTES:
    'Todavía tienes arriendos en curso o por empezar. Termínalos antes de cerrar la cuenta.',
  DOCUMENTOS_SIN_GENERAR:
    'Faltan documentos por terminar. Tu cuenta sigue abierta: inténtalo de nuevo en un rato.',

  // Ficha del lugar
  ADMINISTRACION_SIN_VALOR: 'Si no hay administración, no lleva valor.',
  FECHA_FUTURA: 'La foto no puede ser de una fecha que no ha llegado.',
  LIMITE_DE_FOTOS: 'La ficha ya está llena. Quita una foto para agregar otra.',
  FOTOS_DESACTUALIZADAS: 'Las fotos cambiaron mientras tanto. Míralas y ordénalas otra vez.',
  FOTOS_SIN_COPIAR: 'No pudimos copiar las fotos y no quedó ninguna. Inténtalo de nuevo.',
  INMUEBLE_CON_FACTURAS: 'Este inmueble tiene recibos de servicios guardados y no se puede eliminar.',

  // Avisos al celular
  GRUPO_NO_APLICA: 'Ese grupo de avisos no es de tu cuenta.',

  // Servicios y facturas
  MES_PASADO: 'Los meses que ya pasaron no cambian. Escoge este mes o uno que venga.',
  MES_FUTURO: 'Ese mes todavía no ha llegado.',
  MES_FUERA_DEL_CONTRATO: 'Ese mes no es de este arriendo.',
  ADMINISTRACION_NO_SE_REPARTE: 'La administración no se reparte entre unidades.',
  CONSUMO_INVALIDO: 'El último día del consumo no puede ser antes del primero.',
  FECHA_DE_PAGO_REQUERIDA: 'Falta decir qué día se pagó.',
  SERVICIO_NO_CORRESPONDE:
    'Ese servicio no está para esto en alguna unidad. Mira quién paga cada cosa.',
  FACTURA_REPETIDA: 'Ese recibo ya está en RentCheck.',
  POSIBLE_FACTURA_REPETIDA: 'Ya hay un recibo de ese servicio, mes y valor. Si es otro, confírmalo.',
  FACTURA_YA_PAGADA: 'Este recibo ya estaba anotado como pagado.',
  FACTURA_ANULADA: 'Este recibo está anulado.',
  FACTURA_CAMBIO: 'El recibo cambió mientras tanto. Míralo otra vez.',
  FACTURA_NO_SE_PUEDE_ANULAR: 'Solo puedes anular un recibo que subiste y que no se ha confirmado.',
  FACTURA_CUBIERTA_POR_PAZ_Y_SALVO:
    'Después de este recibo salió un paz y salvo completo. Para anular el recibo, primero hay que anular el paz y salvo.',

  // El recibo que se reparte
  PORCENTAJES_NO_SUMAN_100: 'Los porcentajes tienen que sumar 100.',
  PERSONAS_INVALIDAS: 'Di cuántas personas viven en cada unidad: 1 o más.',
  SIN_UNIDADES: 'Escoge al menos una unidad.',
  AJUSTE_INCOMPLETO: 'Falta decir cómo se reparte y entre quiénes.',
  SIN_REGLA: 'Primero di cómo se reparte ese servicio.',
  SIN_PARTICIPANTES: 'Ese mes nadie vivía en las unidades que reparten el recibo.',
  REPARTO_CAMBIO: 'El reparto cambió desde que lo viste. Míralo otra vez antes de enviarlo.',
  REPARTO_SIN_CAMBIOS: 'El reparto quedó igual. Cámbialo, o déjalo así y explica por qué.',
  PARTE_YA_RECIBIDA: 'Esa parte ya está recibida.',
  PARTE_EN_RECLAMO: 'Esa parte tiene un reclamo. Primero hay que responderlo.',
  PARTE_SIN_CONFIRMAR: 'Nadie ha dicho que dio esa parte.',
  PARTE_NO_ESTA_POR_DAR: 'Esa parte ya se dio, está por confirmar o tiene un reclamo.',
  RECLAMO_YA_RESUELTO: 'Ese reclamo ya tiene respuesta.',
  EXPLICACION_REQUERIDA: 'Explica por qué la parte queda igual.',

  // Cierre del mes, paz y salvo y hoja para la empresa
  MES_SIN_TERMINAR: 'El resumen sale cuando termina el mes.',
  CIERRE_CAMBIO: 'El resumen cambió desde que lo viste. Míralo otra vez.',
  PAZ_Y_SALVO_CAMBIO: 'Algo cambió mientras se hacía. Míralo e inténtalo otra vez.',
  SOLO_VIVIENDA: 'Esta hoja es solo para arriendos de vivienda.',

  // ---- EA2 ----
  // Lo que propone uno y responde el otro
  RESPONDE_LA_OTRA_PARTE: 'Lo propusiste tú: falta que responda la otra persona.',
  NO_ES_TU_PROPUESTA: 'Solo puede retirarla quien la propuso.',
  PROPUESTA_CERRADA: 'Esa propuesta ya se respondió o se retiró. Mira cómo quedó.',
  INQUILINO_SIN_CUENTA:
    'Esa persona todavía no entra a RentCheck. Mándale su código para que pueda responder.',
  YA_SE_PIDIO: 'Ya se pidió. Falta que responda la otra persona.',
  NADIE_LO_PIDIO: 'Ya no hay nada por responder. Mira cómo quedó.',

  // Acuerdo de pago
  CUOTAS_INVALIDAS: 'Las cuotas no suman lo que se debe o no van en orden de fecha. Revísalas.',
  NO_SE_DEBE: 'Algo de lo que escogiste ya no se debe. Mira la cuenta de hoy y escoge otra vez.',
  DEUDA_CAMBIO: 'La cuenta cambió desde que la viste. Mírala otra vez antes de seguir.',
  PRIMERA_CUOTA_VENCIDA: 'La primera cuota ya se pasó de fecha. Pide otro plazo.',
  ACUERDO_NO_VIGENTE: 'Ese acuerdo ya no está vigente. Mira cómo quedó.',
  MES_EN_ACUERDO: 'Ese mes se paga con las cuotas del acuerdo. Paga la que toca.',
  CUOTA_ANTERIOR_PENDIENTE: 'Falta una cuota de antes. Paga primero esa.',
  CUOTA_INVALIDA: 'Esa cuota no se puede pagar así. Mira cómo va el acuerdo.',
  SIN_CUOTA_POR_PAGAR:
    'Esa cuota ya se pagó o su acuerdo ya no está vigente. Mira cómo quedó.',
  ACUERDO_VIGENTE:
    'El saldo de antes se está pagando en un acuerdo. Para corregirlo, primero hay que terminar el acuerdo.',
  SUPERA_LA_CUOTA: 'Es más de lo que falta de la cuota. Escribe lo que falta o menos.',

  // Arreglos
  SIN_COBRO_POR_PAGAR: 'Ese cobro ya no está por pagar. Mira cómo quedó.',
  COBRO_INVALIDO: 'Ese cobro no se puede pagar así. Mira cómo quedó.',
  COSTO_MENOR_QUE_EL_COBRO:
    'Ya propusiste cobrar más que ese costo. Retira la propuesta antes de bajarlo.',
  SUPERA_EL_COBRO: 'Es más de lo que falta. Escribe lo que falta o menos.',
  SUPERA_EL_COSTO: 'No puede ser más de lo que costó el arreglo.',
  ARREGLO_SIN_COSTO: 'Primero anota cuánto costó el arreglo.',
  ARREGLO_SIN_CONTRATO: 'Este arreglo es de antes y no está unido a un contrato.',
  ARREGLO_NO_RESUELTO: 'Todavía no han dicho que el arreglo quedó listo.',
  ARREGLO_CERRADO: 'Este arreglo ya se cerró. Si se dañó otra vez, pide uno nuevo.',
  ARREGLO_RESUELTO: 'El arreglo ya quedó listo: la visita ya no se cambia.',
  YA_HAY_UN_COBRO: 'Este arreglo ya tiene una propuesta sobre quién lo paga. Mírala primero.',
  DESCUENTO_MUY_LARGO: 'Con ese valor se demoraría demasiados meses. Revisa si está bien escrito.',
  NADA_POR_QUITAR:
    'Lo que falta por descontar es de meses vencidos o que ya tienen un pago: no se puede quitar.',
  SEGUIMIENTO_INCOMPLETO: 'Escribe algo o pon una foto.',
  DEMASIADOS_SEGUIMIENTOS: 'Este arreglo ya tiene muchas notas y fotos. No caben más.',
  FALTA_LA_FACTURA: 'Pon la foto o el PDF de la factura.',
  FECHAS_INVALIDAS: 'Revisa las fechas: no pueden ser futuras ni quedar en desorden.',
  VISITA_PASADA: 'La visita no puede quedar en un día que ya pasó.',
  VISITA_SIN_DIA: 'Escoge primero el día de la visita.',

  // Entrega
  ENTREGA_CAMBIO: 'Hay una versión más nueva. Mírala antes de aceptar.',
  ENTREGA_YA_RESPONDIDA: 'Esa entrega ya se respondió. Mira cómo quedó.',
  ENTREGA_VACIA: 'Agrega al menos una foto antes de enviarla.',
  ENTREGA_SIN_CAMBIOS: 'Está igual a la que ya enviaste. Cambia algo para enviar otra.',
  ENTREGA_SIN_ENVIAR: 'Todavía no se ha enviado.',
  FOTO_DE_OTRA_ENTREGA: 'Una de esas fotos es de otra versión. Mira la que está ahora.',
  FALTA_LA_FOTO: 'Falta la foto.',
  DEMASIADAS_FOTOS: 'Ya no caben más fotos.',

  // Papeles
  FALTA_EL_ARCHIVO: 'Falta la foto o el PDF.',
  DEMASIADOS_SOPORTES: 'Ya no caben más papeles. Retira alguno que no sirva.',
  NO_ES_TU_SOPORTE: 'Solo puede retirarlo quien lo guardó.',
  SOPORTE_YA_RETIRADO: 'Ese papel ya se había retirado.',
  DEMASIADOS_EXPEDIENTES: 'Ya pediste varios en esta hora. Inténtalo más tarde.',
  PAGO_NO_ANULADO: 'Ese pago no está anulado: su recibo es el de siempre.',
  ANULACION_YA_PEDIDA: 'Ya pediste anularlo. Falta que responda.',
  SIN_ANULACION_PEDIDA: 'Ya no hay nada por responder. Mira cómo quedó.',
  PAZ_Y_SALVO_ANULADO: 'Ese paz y salvo ya está anulado.',
  SALDO_CUBIERTO_POR_PAZ_Y_SALVO:
    'Un paz y salvo vigente dice que no debe nada de antes. Para cambiarlo hay que anularlo primero.',

  // «Mi arriendo» y la invitación
  ARRIENDO_CERRADO: 'Este arriendo ya se cerró: solo se puede ver.',
  DEMASIADOS_ARRIENDOS: 'Puedes llevar hasta 5 a la vez. Termina alguno para empezar otro.',
  DEMASIADOS_PAGOS: 'Ya hay muchos pagos anotados en este arriendo.',
  DEMASIADOS_DANOS: 'Ya hay muchos daños anotados en este arriendo.',
  MES_INVALIDO: 'Ese mes no sirve: no puede ser uno que no ha llegado.',
  MES_FUERA_DEL_ARRIENDO: 'Ese mes no es de este arriendo. Corrige desde cuándo lo llevas.',
  HAY_PAGOS_ANTES: 'Ya hay pagos anotados de meses anteriores. Anúlalos primero.',
  PAGO_YA_ANULADO: 'Ese pago ya estaba anulado.',
  YA_HAY_INVITACION: 'Ya hay una invitación abierta. Anúlala para crear otra.',
  INVITACION_YA_RESUELTA: 'Esa invitación ya se cerró. Mira cómo quedó.',
  INVITACION_NO_DISPONIBLE: 'Esa invitación no abre: se venció, se anuló o el código no es.',
  PROPUESTA_CAMBIO: 'Cambió lo que te proponen. Míralo otra vez antes de responder.',
  PROPUESTA_YA_NO_VALE: 'Lo que te propusieron ya no se puede hacer. Pídele que lo envíe otra vez.',
  PAGO_NO_COMPARTIDO: 'Uno de esos pagos ya no está compartido. Abre la invitación otra vez.',
  YA_TIENE_CONTRATO: 'Ese lugar ya tiene un contrato en esas fechas. Escoge otro.',

  // ---- EA3 ----
  // Publicar
  ANUNCIO_YA_PUBLICADO: 'Este lugar ya tiene un anuncio publicado.',
  UNIDAD_OCUPADA: 'Podrás publicarlo cuando el arriendo tenga fecha de salida.',
  ANUNCIO_INCOMPLETO: 'Falta algo para poder publicar. Mira qué es y complétalo.',
  ANUNCIO_EN_REVISION: 'Estamos revisando el anuncio anterior. Te avisamos apenas terminemos.',
  ANUNCIO_CERRADO: 'Este anuncio ya se cerró. Puedes publicar otro.',
  ANUNCIO_PAUSADO: 'Este anuncio está en pausa. Actívalo para que se vuelva a ver.',
  ANUNCIO_SIN_REVISION: 'Este anuncio ya no está en revisión. Mira cómo quedó.',
  EXPLICACION_YA_ENVIADA: 'Ya enviaste tu versión. Solo se puede una vez.',
  TEXTO_CON_DATOS: 'El texto trae un dato que no va en el anuncio. Quítalo para seguir.',
  FOTO_SIN_NADIE_VIVIENDO: 'Esa foto ya sale en el anuncio.',

  // Buscar y guardar
  ANUNCIO_ARRENDADO: 'Ese lugar ya se arrendó.',
  CURSOR_INVALIDO: 'La lista cambió. La cargamos desde el principio.',
  ANUNCIOS_IGUALES: 'Escoge dos lugares distintos para comparar.',
  MAXIMO_DE_GUARDADOS: 'Ya guardaste muchos lugares. Quita alguno para guardar otro.',
  BUSQUEDA_SIN_FILTROS: 'Di al menos una cosa de lo que buscas.',
  LUGAR_CON_DATOS: 'Escribe solo el barrio o la localidad, sin dirección ni celular.',
  MAXIMO_DE_BUSQUEDAS: 'Puedes tener hasta 5 búsquedas. Borra alguna para agregar otra.',

  // Conversar y visitar
  YA_PREGUNTASTE: 'Ya preguntaste por este lugar. Sigue en esa conversación.',
  LA_BLOQUEASTE: 'Bloqueaste a esta persona. Quita el bloqueo para escribirle.',
  MAXIMO_DE_CONVERSACIONES: 'Tienes muchas conversaciones abiertas. Cierra alguna para empezar otra.',
  MAXIMO_DE_PREGUNTAS_HOY: 'Ya preguntaste por varios lugares hoy. Mañana puedes preguntar por otros.',
  // Puede ser un bloqueo: nunca se dice por qué.
  NO_PUEDES_ESCRIBIR: 'Ya no se puede escribir en esta conversación.',
  SIN_CELULAR: 'Tu cuenta no tiene celular. Agrégalo en tu perfil para compartirlo.',
  HORARIOS_INVALIDOS: 'Escoge horarios distintos, de una hora en adelante y hasta 30 días.',
  VISITA_YA_PASO: 'La hora de esa visita ya pasó.',
  VISITA_YA_CAMBIO: 'La visita cambió mientras tanto. Mira cómo está ahora.',
  VISITA_SIN_PASAR: 'Todavía no es la hora de la visita.',
  HORARIO_NO_PROPUESTO: 'Ese horario ya no está. Mira los que hay ahora.',
  HORARIO_YA_PASO: 'Ese horario ya pasó. Pide otro.',

  // Del anuncio al contrato
  CONVERSACION_CON_CONTRATO: 'De esta conversación ya salió un contrato.',
  CONVERSACION_DE_OTRA_UNIDAD: 'Esa conversación es de otro lugar. Revisa cuál escogiste.',
  SIN_CONTRATO: 'Ya no hay un contrato por aceptar en esta conversación.',
  CONTRATO_CAMBIO: 'El contrato cambió desde que lo viste. Léelo otra vez antes de aceptar.',
  CONTRATO_SIN_DOCUMENTO: 'El contrato se está preparando. Inténtalo de nuevo en un momento.',

  // Reportar, arreglos y cuenta
  REPORTE_YA_REVISADO: 'Ya revisamos tu reporte de este anuncio.',
  COBRO_EN_ACUERDO: 'Ese cobro se está pagando en un acuerdo. Mira cómo va el acuerdo.',
  NADA_POR_PERDONAR: 'De ese cobro ya no falta nada. Mira cómo quedó.',
  CANON_SUPERA_MAXIMO: 'Ese arriendo es demasiado alto. Revisa si está bien escrito.',
  CUENTA_OCUPADA: 'Algo se estaba guardando al mismo tiempo. Inténtalo de nuevo.',
};

export const MENSAJE_AUN_NO_DISPONIBLE =
  'Esto todavía no está disponible. Inténtalo dentro de unos días.';

/** El servidor publicado todavía no conoce esa ruta (es más viejo que la app). */
export function esRutaDesconocida(error: unknown): boolean {
  return (
    error instanceof ErrorApi &&
    error.status === 404 &&
    /^Cannot (GET|POST|PUT|PATCH|DELETE) /.test(error.mensaje)
  );
}

export const MENSAJE_SESION_VENCIDA = 'Tu sesión venció. Inicia sesión de nuevo.';
const MENSAJE_CODIGO_NO_VALIDO = 'Código de acceso no válido.';
const MENSAJE_REGISTRO_NO_COMPLETADO =
  'No pudimos completar el registro con esos datos. Si ya tienes una cuenta, inicia sesión.';

/** Mensaje en español para mostrar al usuario ante cualquier error. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorSinConexion) return MENSAJE_SIN_CONEXION;
  if (error instanceof ErrorTimeout) return MENSAJE_TIMEOUT;
  if (error instanceof ErrorDespertando) return MENSAJE_NO_CONECTO;
  if (esRutaDesconocida(error)) return MENSAJE_AUN_NO_DISPONIBLE;
  if (error instanceof ErrorApi && error.codigo !== null) {
    return MENSAJES_ERROR[error.codigo] ?? MENSAJE_GENERICO;
  }
  return MENSAJE_GENERICO;
}

/**
 * Igual que mensajeDeError, pero un 409 del registro dice "no se pudo completar" sin revelar si
 * el correo ya existe (el backend responde lo mismo a propósito).
 */
export function mensajeDeErrorRegistro(error: unknown): string {
  if (error instanceof ErrorApi && error.status === 409) return MENSAJE_REGISTRO_NO_COMPLETADO;
  return mensajeDeError(error);
}

/** Activación con código: un 404 dice "Código de acceso no válido." (el servidor no distingue la causa). */
export function mensajeDeErrorActivacion(error: unknown): string {
  if (error instanceof ErrorApi && error.status === 404) return MENSAJE_CODIGO_NO_VALIDO;
  return mensajeDeErrorRegistro(error);
}

/**
 * Vincular un contrato con sesión abierta: el 404 es el mismo texto genérico que en la activación
 * (el servidor responde igual para un código inexistente, ajeno, vencido o cancelado: no se
 * inventan causas).
 */
export function mensajeDeErrorVinculacion(error: unknown): string {
  if (error instanceof ErrorApi && error.status === 404) return MENSAJE_CODIGO_NO_VALIDO;
  return mensajeDeError(error);
}

const MENSAJE_FOTO_NO_VALIDA = 'Esa foto no es válida. Usa una imagen JPG o PNG.';
const MENSAJE_FOTO_SIN_RESPUESTA =
  'No pudimos subir la foto. Revisa tu conexión e inténtalo de nuevo.';
const MENSAJE_FOTO_AUSENTE = 'No se recibió la foto. Elígela de nuevo.';

/**
 * Subir una foto: el servidor responde 415 si el tipo no es JPG o PNG (ERROR_415 por el tipo
 * declarado, ARCHIVO_CONTENIDO_INVALIDO si el contenido real no coincide), 413 si pesa más de 10 MB
 * y 400 si no llegó la foto.
 */
export function mensajeDeErrorFoto(error: unknown): string {
  // La foto se revisa antes de subirla: no se lee o pesa más de 10 MB.
  if (error instanceof ErrorArchivo) return error.message;
  // Sin respuesta al subir: no se afirma que falte internet (a veces falla el envío del archivo).
  if (error instanceof ErrorSinConexion || error instanceof ErrorDespertando) {
    return MENSAJE_FOTO_SIN_RESPUESTA;
  }
  if (error instanceof ErrorApi) {
    if (error.status === 415) return MENSAJE_FOTO_NO_VALIDA;
    if (error.status === 413 || error.codigo === 'CARGA_DEMASIADO_GRANDE') {
      return MENSAJE_FOTO_GRANDE;
    }
    if (error.status === 400) return MENSAJE_FOTO_AUSENTE;
  }
  return mensajeDeError(error);
}

/**
 * Inmuebles: algunos 409 del backend traen solo un texto en español (el filtro global les pone
 * CONFLICTO). Si no hay un código con mensaje propio, se muestra el texto del servidor.
 */
export function mensajeDeErrorInmueble(error: unknown): string {
  if (
    error instanceof ErrorApi &&
    error.status === 409 &&
    (error.codigo === null || error.codigo === 'CONFLICTO') &&
    error.mensaje.trim() !== ''
  ) {
    return error.mensaje;
  }
  return mensajeDeError(error);
}

/**
 * Resumen corto del fallo para mostrar bajo el mensaje en español ("Detalle técnico: …") y poder
 * diagnosticar sin conectar el teléfono. Solo estado, código y causa ya saneada: nunca URLs,
 * tokens ni rutas. Devuelve null si el error no aporta nada útil.
 */
export function detalleTecnico(error: unknown): string | null {
  if (error instanceof ErrorApi) {
    return error.codigo ? `HTTP ${error.status} · ${error.codigo}` : `HTTP ${error.status}`;
  }
  if (error instanceof ErrorTimeout) {
    return error.causa ? `Tiempo agotado · ${error.causa}` : 'Tiempo agotado';
  }
  if (error instanceof ErrorSinConexion) {
    return error.causa ? `Sin respuesta · ${error.causa}` : 'Sin respuesta';
  }
  if (error instanceof ErrorDespertando) {
    return error.status === null ? 'Sin respuesta' : `Servidor despertando · HTTP ${error.status}`;
  }
  if (error instanceof ErrorArchivo) {
    return error.motivo === 'grande' ? 'Archivo demasiado grande' : 'Archivo no legible';
  }
  return null;
}

/** Paso del asistente de contrato al que lleva un error del servidor ("cedula" = pantalla de cédula). */
export type PasoDeError = 'unidad' | 'inquilino' | 'pago' | 'fechas' | 'cedula';

function textoDeDetalles(error: ErrorApi): Record<string, unknown> {
  return typeof error.detalles === 'object' &&
    error.detalles !== null &&
    !Array.isArray(error.detalles)
    ? (error.detalles as Record<string, unknown>)
    : {};
}

/**
 * Crear contrato: igual que mensajeDeError, pero con SOLICITUD_INVALIDA o CONFLICTO y un texto del
 * servidor se muestra ese texto (viene en español), y el traslape dice con qué contrato choca.
 */
export function mensajeDeErrorContrato(error: unknown): string {
  if (error instanceof ErrorApi) {
    if (error.codigo === 'TRASLAPE_DE_CONTRATOS') {
      const { fecha_inicio: inicio, fecha_fin: fin } = textoDeDetalles(error);
      if (typeof inicio === 'string' && typeof fin === 'string') {
        try {
          return `Choca con el contrato del ${formatearFechaCorta(inicio)} al ${formatearFechaCorta(fin)}.`;
        } catch {
          // Fechas con formato inesperado: se usa el mensaje del diccionario.
        }
      }
    }
    if (
      (error.codigo === 'SOLICITUD_INVALIDA' || error.codigo === 'CONFLICTO') &&
      error.mensaje.trim() !== ''
    ) {
      return error.mensaje;
    }
  }
  return mensajeDeError(error);
}

/** Textos de "detalles" de una VALIDACION (lista de mensajes del servidor). */
export function detallesDeErrorContrato(error: unknown): string[] {
  if (!(error instanceof ErrorApi) || !Array.isArray(error.detalles)) return [];
  return error.detalles.filter((d): d is string => typeof d === 'string');
}

/** A qué paso del asistente hay que volver para corregir el error; null si no hay uno claro. */
export function pasoDeErrorContrato(error: unknown): PasoDeError | null {
  if (!(error instanceof ErrorApi)) return null;
  switch (error.codigo) {
    case 'FECHA_FIN_PASADA':
    case 'TRASLAPE_DE_CONTRATOS':
    case 'CONFLICTO':
      return 'fechas';
    case 'DEPOSITO_NO_PERMITIDO_VIVIENDA':
      return 'pago';
    case 'INQUILINO_AMBIGUO':
    case 'INQUILINO_REQUERIDO':
    case 'INQUILINO_DATOS_INVALIDOS':
    case 'SOLICITUD_INVALIDA':
      return 'inquilino';
    case 'PLANTILLA_NO_CORRESPONDE_A_UNIDAD':
    case 'NO_ENCONTRADO':
    case 'CONVERSACION_DE_OTRA_UNIDAD':
      return 'unidad';
    case 'CEDULA_ARRENDADOR_REQUERIDA':
      return 'cedula';
    default:
      return null;
  }
}

function fechaDeDetalle(detalles: Record<string, unknown>, campo: string): string | null {
  const valor = detalles[campo];
  if (typeof valor !== 'string') return null;
  try {
    return formatearFechaCorta(valor);
  } catch {
    return null;
  }
}

/**
 * Acciones sobre un contrato (incremento, prórroga, aviso, cancelar programado): el mensaje del
 * diccionario, con las fechas, el año o el tope que manda el servidor en `detalles`. Nunca muestra
 * el texto técnico del servidor.
 */
export function mensajeDeErrorAccion(error: unknown): string {
  if (error instanceof ErrorApi) {
    const detalles = textoDeDetalles(error);
    switch (error.codigo) {
      case 'INCREMENTO_ANTES_DE_12_MESES': {
        const desde = fechaDeDetalle(detalles, 'puede_aplicarse_desde');
        if (desde) return `Podrás aplicar el incremento desde el ${desde}.`;
        break;
      }
      case 'IPC_NO_CONFIGURADO': {
        const anio = detalles.anio;
        if (typeof anio === 'number' || typeof anio === 'string') {
          return `El IPC de ${anio} aún no está cargado.`;
        }
        break;
      }
      case 'PORCENTAJE_SUPERIOR_AL_IPC': {
        const tope = formatearPorcentaje(detalles.ipc_referencia_porcentaje as string | number);
        if (tope) return `El máximo permitido es ${tope} %.`;
        break;
      }
      case 'PRORROGA_FUERA_DE_VENTANA': {
        const desde = fechaDeDetalle(detalles, 'puede_prorrogarse_desde');
        const hasta = fechaDeDetalle(detalles, 'puede_prorrogarse_hasta');
        if (desde && hasta) {
          return `La prórroga solo se puede hacer entre el ${desde} y el ${hasta}.`;
        }
        break;
      }
      case 'AVISO_FUERA_DE_PLAZO': {
        const fin = fechaDeDetalle(detalles, 'fecha_fin');
        if (fin) {
          return `El aviso de no renovación ya no se puede dar ni cancelar: el contrato termina el ${fin}.`;
        }
        break;
      }
      default:
        break;
    }
    switch (error.codigo) {
      case 'FECHA_EFECTIVA_INVALIDA': {
        const desde = fechaDeDetalle(detalles, 'desde');
        const hasta = fechaDeDetalle(detalles, 'hasta');
        if (desde && hasta) return `La fecha efectiva debe estar entre ${desde} y ${hasta}.`;
        break;
      }
      case 'CONTRATO_NO_EDITABLE':
        // El servidor dice el motivo (está en español).
        if (error.mensaje.trim() !== '') return error.mensaje;
        break;
      case 'DOCUMENTO_NO_GENERADO':
        return 'No se pudo generar uno de los documentos. Los ya generados se conservaron; inténtalo de nuevo.';
      case 'TRASLAPE_DE_CONTRATOS':
      case 'CONFLICTO':
      case 'SOLICITUD_INVALIDA':
        return mensajeDeErrorContrato(error);
      default:
        break;
    }
    if (error.status === 404) return 'Contrato no encontrado.';
  }
  return mensajeDeError(error);
}

const CODIGOS_DE_ESTADO = new Set([
  'CONTRATO_NO_ACTIVO',
  'CONTRATO_NO_PROGRAMADO',
  'CONTRATO_NO_EDITABLE',
  'CONTRATO_YA_VINCULADO',
  'TERMINACION_YA_SOLICITADA',
  'TERMINACION_NO_SOLICITADA',
  'TERMINACION_YA_CONFIRMADA',
  'AVISO_YA_DADO',
  'AVISO_NO_DADO',
  'AVISO_FUERA_DE_PLAZO',
  'INCREMENTO_YA_APLICADO',
  'PRORROGA_YA_APLICADA',
  'PAGO_YA_PROCESADO',
  'TRANSICION_INVALIDA',
]);

/** 409 por estado desactualizado (alguien cambió el contrato o el pago): conviene recargar el detalle. */
export function esConflictoDeEstado(error: unknown): boolean {
  return (
    error instanceof ErrorApi &&
    error.status === 409 &&
    error.codigo !== null &&
    CODIGOS_DE_ESTADO.has(error.codigo)
  );
}

const MENSAJE_PAGO_SIN_RESPUESTA =
  'No sabemos si el pago se envió. Puedes volver a enviarlo: no se duplicará.';

/**
 * Reportar un pago con comprobante. Por código, en español: los de período, fecha y contrato salen
 * del diccionario; 415 y 413 hablan de "archivo" (foto o PDF), no de "foto". Sin respuesta o tiempo
 * agotado NO se afirma que falló: el envío lleva Idempotency-Key y reenviarlo no duplica.
 */
export function mensajeDeErrorPago(error: unknown): string {
  if (error instanceof ErrorArchivo) {
    return error.motivo === 'grande' ? MENSAJE_ARCHIVO_GRANDE : MENSAJE_ARCHIVO_ILEGIBLE;
  }
  if (pudoLlegar(error)) return MENSAJE_PAGO_SIN_RESPUESTA;
  if (error instanceof ErrorDespertando) return MENSAJE_NO_SE_ENVIO;
  if (error instanceof ErrorApi) {
    if (error.status === 415) return MENSAJE_COMPROBANTE_NO_VALIDO;
    if (error.status === 413 || error.codigo === 'CARGA_DEMASIADO_GRANDE') {
      return MENSAJE_ARCHIVO_GRANDE;
    }
    if (error.codigo === 'SOLICITUD_EN_PROCESO') {
      return 'Tu pago se está procesando. Espera unos segundos y revisa Mis pagos.';
    }
    if (error.codigo === 'IDEMPOTENCY_KEY_REUTILIZADA') {
      return 'Los datos del pago cambiaron mientras se enviaba. Revísalos y vuelve a enviar.';
    }
  }
  return mensajeDeError(error);
}

const MENSAJE_SOLICITUD_SIN_RESPUESTA =
  'No sabemos si tu solicitud llegó. Puedes volver a enviarla: no se duplicará.';
const MENSAJE_SOLICITUD_ARCHIVO_GRANDE = 'El archivo es demasiado grande (máximo 20 MB).';
const MENSAJE_SOLICITUD_ARCHIVO_NO_VALIDO =
  'Ese archivo no es válido. Usa una foto JPG o PNG, o un video MP4.';

/**
 * Crear una solicitud de mantenimiento con adjunto opcional. Por código, en español: 413 y 415 hablan
 * del adjunto (foto o video MP4, hasta 20 MB). Sin respuesta o tiempo agotado NO se afirma que falló:
 * el envío lleva Idempotency-Key y reenviarlo no duplica. Cancelar no es un error de red.
 */
export function mensajeDeErrorSolicitud(error: unknown): string {
  if (error instanceof ErrorCancelado) return 'Envío cancelado.';
  if (error instanceof ErrorArchivo) return error.message;
  if (pudoLlegar(error)) return MENSAJE_SOLICITUD_SIN_RESPUESTA;
  if (error instanceof ErrorDespertando) return MENSAJE_NO_SE_ENVIO;
  if (error instanceof ErrorApi) {
    if (error.status === 415) return MENSAJE_SOLICITUD_ARCHIVO_NO_VALIDO;
    if (error.status === 413 || error.codigo === 'CARGA_DEMASIADO_GRANDE') {
      return MENSAJE_SOLICITUD_ARCHIVO_GRANDE;
    }
    switch (error.codigo) {
      case 'CONTRATO_NO_ACTIVO':
        return 'Solo puedes crear solicitudes con un contrato activo.';
      case 'SOLICITUD_EN_PROCESO':
        return 'Tu solicitud ya se está enviando. Espera unos segundos y revisa la lista antes de volver a enviarla.';
      case 'IDEMPOTENCY_KEY_REUTILIZADA':
        return 'Los datos de la solicitud cambiaron mientras se enviaba. Revísalos y vuelve a enviar.';
      case 'ARCHIVO_CONTENIDO_INVALIDO':
        return MENSAJE_SOLICITUD_ARCHIVO_NO_VALIDO;
      default:
        break;
    }
    if (error.status === 404) return 'No encontramos esa unidad entre tus contratos.';
  }
  return mensajeDeError(error);
}

/**
 * Cambiar el estado de una solicitud de mantenimiento (arrendador). TRANSICION_INVALIDA (409) y 404
 * hablan de la solicitud, no del contrato; lo demás sale del texto de las acciones de siempre.
 */
export function mensajeDeErrorEstadoSolicitud(error: unknown): string {
  if (error instanceof ErrorApi) {
    if (error.codigo === 'TRANSICION_INVALIDA') {
      return 'La solicitud ya cambió de estado. Te mostramos el estado actual.';
    }
    if (error.status === 404) {
      return 'No encontramos esa solicitud. Puede que ya no exista o que no tengas acceso.';
    }
  }
  return mensajeDeErrorAccion(error);
}


export const MENSAJE_ENVIO_REPETIBLE =
  'No sabemos si quedó guardado. Puedes intentarlo otra vez: no se repite.';
export const MENSAJE_ENVIO_INCIERTO =
  'No sabemos si quedó guardado. Mira cómo está antes de intentarlo otra vez.';

/**
 * Los envíos de EA1 (useEnvio). `repetible`: volver a mandarlo no crea otra cosa (lleva clave o el
 * servidor solo lo acepta una vez).
 */
/** Bajar un archivo no guarda nada: sin respuesta, solo se repite. */
export const mensajeDeErrorDescarga = (error: unknown): string =>
  pudoLlegar(error) ? 'No alcanzó a bajar. Inténtalo de nuevo.' : mensajeDeErrorEnvio(error);

export function mensajeDeErrorEnvio(error: unknown, repetible = true): string {
  if (error instanceof ErrorArchivo) {
    return error.motivo === 'grande' ? MENSAJE_ARCHIVO_GRANDE : MENSAJE_ARCHIVO_ILEGIBLE;
  }
  if (pudoLlegar(error)) return repetible ? MENSAJE_ENVIO_REPETIBLE : MENSAJE_ENVIO_INCIERTO;
  if (error instanceof ErrorDespertando) return MENSAJE_NO_SE_ENVIO;
  if (error instanceof ErrorApi) {
    if (error.status === 415) return MENSAJE_COMPROBANTE_NO_VALIDO;
    if (error.status === 413) return MENSAJE_ARCHIVO_GRANDE;
    // Una regla que la app no conoce: el servidor la explica en español.
    if (error.codigo === 'SOLICITUD_INVALIDA' && error.mensaje.trim() !== '') return error.mensaje;
  }
  return mensajeDeError(error);
}

/** Un dato de texto de `detalles` («pago_id», «factura_id»): lo que hace falta para llevar a esa cosa. */
export function detalleDeError(error: unknown, campo: string): string | null {
  if (!(error instanceof ErrorApi)) return null;
  const valor = textoDeDetalles(error)[campo];
  return typeof valor === 'string' ? valor : null;
}

export const esCodigo = (error: unknown, ...codigos: string[]): boolean =>
  error instanceof ErrorApi && error.codigo !== null && codigos.includes(error.codigo);
