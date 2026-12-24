// Sistema visual v6 (docs/diseno/v6/LEEME-implementacion-v6.md §2). Los valores viven en `v6` y `tipografiaV6`.
// Los grupos `colores`, `v2` y `v5` son los nombres que usan las pantallas que aún no se migran: apuntan a la
// paleta y a la letra v6 para que se vean coherentes, y se borran en el cierre (F8). Solo modo claro.

/** Figtree por peso: en Android cada peso es una familia distinta. */
export const fuentes = {
  regular: 'Figtree_400Regular',
  media: 'Figtree_500Medium',
  seminegrita: 'Figtree_600SemiBold',
  negrita: 'Figtree_700Bold',
  extranegrita: 'Figtree_800ExtraBold',
} as const;

/** Colores v6. El color nunca va solo: siempre lleva palabra. */
export const v6 = {
  colores: {
    fondo: '#FFFFFF',
    relleno: '#F3F5F4',
    separador: '#E7EBE9',
    tinta: '#0F1A17',
    apoyo: '#56615D',
    ambar: '#FFC443',
    ambarSuave: '#FFEDC2',
    // Debe, urgente, efecto legal
    rojo: '#B42318',
    rojoSuave: '#FDECEA',
    // Al día, resuelto
    verde: '#0B6B4F',
    verdeSuave: '#DDF1E6',
    // Por revisar, en curso
    azul: '#1F5C99',
    azulSuave: '#E3EEF9',
    // Temas
    cielo: '#CFE6F5',
    menta: '#CDEBDA',
    durazno: '#FFDFD1',
    gris: '#E4E9E7',
    edificio: '#2F6694',
    anden: '#C3CBCE',
    piso: '#F6F6F3',
    // Gráficas
    dato: '#2366A8',
    datoPista: '#DCE7F2',
    datoSuave: '#BFD5EA', // la banda «Lo usual» del precio sugerido
    anterior: '#8A9591',
    guia: '#E1E6E4',
    promedio: '#6B7672',
    // Trazos de los controles
    bordeCampo: '#C5CDCA',
    bordeControl: '#7C8783',
    subrayado: '#A9B3AF',
    flecha: '#6B7672',
    sobreTinta: '#FFFFFF',
    velo: 'rgba(15,26,23,0.55)',
  },
  medidas: {
    margen: 18,
    areaTactil: 48,
    boton: 64,
    perilla: 48,
    pildora: 46,
    fila: 76,
    imagenFila: 62,
    portada: 214,
    radioBanda: 30,
    radioCampo: 15,
  },
} as const;

/** El color de cada tema de cabecera (LEEME §2). */
export type TemaV6 = 'ambar' | 'cielo' | 'menta' | 'ambarSuave' | 'durazno' | 'rojoSuave' | 'azulSuave' | 'gris';

/** Escala v6: mínimo 14; solo la barra inferior baja a 13. */
export const tipografiaV6 = {
  titulo: { fontFamily: fuentes.extranegrita, fontSize: 31, lineHeight: 35, letterSpacing: -0.9 },
  cifra: {
    fontFamily: fuentes.extranegrita,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1.8,
    fontVariant: ['tabular-nums'],
  },
  lugar: { fontFamily: fuentes.extranegrita, fontSize: 29, lineHeight: 34, letterSpacing: -0.8 },
  pendiente: { fontFamily: fuentes.extranegrita, fontSize: 26, lineHeight: 30, letterSpacing: -0.6 },
  seccion: { fontFamily: fuentes.extranegrita, fontSize: 22, lineHeight: 27, letterSpacing: -0.4 },
  raiz: { fontFamily: fuentes.extranegrita, fontSize: 21, lineHeight: 27, letterSpacing: -0.3 },
  fila: { fontFamily: fuentes.negrita, fontSize: 19, lineHeight: 24 },
  boton: { fontFamily: fuentes.negrita, fontSize: 19, lineHeight: 23 },
  cuerpo: { fontFamily: fuentes.regular, fontSize: 18, lineHeight: 25 },
  bajada: { fontFamily: fuentes.regular, fontSize: 17, lineHeight: 23 },
  apoyo: { fontFamily: fuentes.regular, fontSize: 16, lineHeight: 22 },
  dato: { fontFamily: fuentes.seminegrita, fontSize: 19, lineHeight: 25 },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 17, lineHeight: 22 },
  chica: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 20 },
  barra: { fontFamily: fuentes.seminegrita, fontSize: 13, lineHeight: 17 },
} as const;

const c6 = v6.colores;

/** Colores por rol. */
export const colores = {
  // Tinta: acción primaria, cabeceras y datos sobre fondo claro
  tinta: c6.tinta,
  tintaElevada: c6.tinta, // parte alta del degradado del botón primario
  tintaPresionada: c6.tinta,
  tintaPresionadaBase: c6.tinta,
  tintaCapa: '#33403B', // pista del anillo, foco del campo, capa sobre tinta

  // Acento lima: acción sobre tinta y dato clave
  lima: c6.ambar,
  limaDuotono: c6.ambar, // segunda capa de los iconos duotono y punto de gráficas
  limaClara: c6.ambarSuave,
  limaBase: c6.ambar,
  limaPresionada: c6.ambar,
  limaPresionadaBase: c6.ambar,

  // Superficies
  fondo: c6.fondo, // v2: yeso (RD3)
  superficie: '#FFFFFF',
  deshabilitado: c6.gris,

  // Texto
  texto: c6.tinta,
  textoFuerte: c6.apoyo, // etiquetas de grupo y pestañas inactivas
  textoSecundario: c6.apoyo,
  textoDeshabilitado: c6.apoyo,
  iconoTenue: c6.flecha, // chevrones de fila
  sobreTinta: '#FFFFFF',

  // Destructivo
  peligro: c6.rojo,
  peligroBase: c6.rojo,
  peligroTexto: c6.rojo,

  // Gráficas
  serie: c6.dato, // relleno del área de ingresos
  enRevisionSobreTinta: '#8CC0DD', // segmento "En revisión" del anillo
} as const;

/** Colores de los estados: la señal (luz) y el texto que la acompaña. */
export const coloresEstado = {
  exito: { senal: c6.verde, texto: c6.verde },
  advertencia: { senal: c6.ambar, texto: '#7A4E00' },
  peligro: { senal: c6.rojo, texto: c6.rojo },
  informacion: { senal: c6.azul, texto: c6.azul },
  programado: { senal: c6.azul, texto: c6.azul },
  neutro: { senal: c6.anterior, texto: c6.apoyo },
  tinta: { senal: c6.tinta, texto: c6.tinta },
} as const;

export type TonoEstado = keyof typeof coloresEstado;

/** Transparencias de tinta usadas para fondos tonales y separadores. */
export const tintaAlfa = (alfa: number) => `rgba(15,26,23,${alfa})`;
export const blancoAlfa = (alfa: number) => `rgba(255,255,255,${alfa})`;

/** Convierte "#RRGGBB" a "rgba(r,g,b,alfa)". */
export function conAlfa(hex: string, alfa: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alfa})`;
}

/**
 * Escala tipográfica. Mínimo 14 sp; solo `pestana` (barra inferior) baja a 12 sp.
 * El interlineado sigue al diseño (1,45 en párrafos).
 */
export const tipografia = {
  cifraProtagonista: { fontFamily: fuentes.extranegrita, fontSize: 46, letterSpacing: -1.6 },
  cifraMedia: { fontFamily: fuentes.extranegrita, fontSize: 28, letterSpacing: -1.1 },
  titulo: { fontFamily: fuentes.extranegrita, fontSize: 24, letterSpacing: -0.6 },
  tituloSeccion: {
    fontFamily: fuentes.extranegrita,
    fontSize: 20,
    letterSpacing: -0.5,
  },
  valorGrande: { fontFamily: fuentes.negrita, fontSize: 22, letterSpacing: -0.4 },
  valor: { fontFamily: fuentes.extranegrita, fontSize: 16 },
  cuerpoFuerte: { fontFamily: fuentes.negrita, fontSize: 16, letterSpacing: -0.1 },
  cuerpo: { fontFamily: fuentes.regular, fontSize: 16, lineHeight: 23 },
  filaTitulo: { fontFamily: fuentes.negrita, fontSize: 15, letterSpacing: -0.15 },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 14 },
  secundario: { fontFamily: fuentes.regular, fontSize: 14, lineHeight: 20 },
  pestana: { fontFamily: fuentes.seminegrita, fontSize: 13, letterSpacing: -0.2 },
} as const;

/** Cifras con ancho fijo para que los montos no "bailen". */
export const cifras = { fontVariant: ['tabular-nums' as const] };

/** Espaciado (dp). */
export const espaciado = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

/**
 * Radios. El diseño usa 8, 10, 12, 16, 20, 24 y 32; se reducen a tres pasos más la píldora:
 * pequeño 10 (chips, celdas, teclas), medio 16 (botones, campos, mosaicos de icono) y grande
 * 24 (tarjetas, hojas, cabeceras). Los avatares usan su propia proporción (0,32 del lado).
 */
export const radios = {
  pequeno: 10,
  medio: 16,
  grande: 24,
  pildora: 999,
} as const;

/**
 * Sombras teñidas de tinta (boxShadow de React Native 0.86). El "brillo interior" de los botones
 * (inset) va aparte porque se dibuja sobre el degradado, en una capa encima.
 */
export const sombras = {
  tarjeta: '0 1px 2px rgba(15,26,23,0.05), 0 14px 32px -14px rgba(15,26,23,0.24)',
  botonPrimario: '0 1px 2px rgba(15,26,23,0.2), 0 10px 22px -10px rgba(15,26,23,0.6)',
  botonAcento: '0 12px 28px -12px rgba(197,240,106,0.6)',
  botonPeligro: '0 10px 22px -10px rgba(180,35,42,0.6)',
  brillo: (alfa: number) => `inset 0 1px 0 rgba(255,255,255,${alfa})`,
  segmentoActivo: '0 1px 2px rgba(15,26,23,0.08), 0 4px 12px -4px rgba(15,26,23,0.18)',
  barraInferior: '0 -1px 0 rgba(15,26,23,0.06), 0 -16px 32px -20px rgba(15,26,23,0.3)',
  barraAccion: '0 -1px 0 rgba(15,26,23,0.05), 0 -18px 36px -18px rgba(15,26,23,0.32)',
  avatar: 'inset 0 0 0 1px rgba(255,255,255,0.08), 0 6px 14px -8px rgba(15,26,23,0.5)',
  campoEnfocado: '0 0 0 4px #FFEDC2',
} as const;

/** Alturas táctiles. */
export const alturas = {
  boton: 54,
  botonIcono: 48,
  botonIconoCompacto: 44,
  /** Caja de los campos de formulario (R1: etiqueta fuera, ya no flotante). */
  campo: 56,
  segmentado: 48,
  barraInferior: 80,
} as const;

// ---------------------------------------------------------------------------------------------
// Rediseño v2 «Ventanas encendidas» (..\_diseno\v2\LEEME-diseno.md, sección 2). Convive con los
// tokens "Medianoche" de arriba: las pantallas viejas siguen usándolos hasta que se rediseñen.
// ---------------------------------------------------------------------------------------------

/**
 * Colores v2. Un color = un significado: el ámbar es SOLO pagado / al día / ocupado / pestaña activa;
 * el ladrillo es SOLO mora y acciones con efecto legal; el rayado (en revisión) y el contorno (sin
 * reportar) no son colores sino patrones.
 */
export const v2 = {
  colores: {
    yeso: c6.fondo, // fondo de pantallas operativas
    tinta: c6.tinta, // texto principal, acciones, línea gruesa; fondo de Acceso
    textoSec: c6.apoyo,
    textoTer: c6.apoyo, // etiquetas, metadatos
    linea: c6.separador, // separador de filas
    lineaFuerte: c6.separador, // separador de pestañas y barra inferior
    ambar: c6.ambar,
    ambarTexto: c6.verde, // «Aprobado / Al día» sobre yeso
    ambarSuave: c6.ambarSuave, // fondo claro del rayado de la fachada
    ambarApagado: '#E9C976', // barras de gráfica no seleccionadas (el ámbar, atenuado)
    lineaGuia: c6.guia, // líneas guía de las gráficas
    textoMes: c6.apoyo, // etiquetas de ejes y meses
    contornoSuave: c6.anterior, // ventana de la barra inferior sin actividad
    ladrillo: c6.rojo, // relleno (mora)
    ladrilloTexto: c6.rojo, // texto y borde de acciones con efecto legal
    exito: c6.verde, // «✓ coincide»
    // Ilustraciones
    fachada: '#B3441D',
    fachadaHilada: '#9E3A17',
    fachadaLateral: '#8A3212',
    fachadaLateralHilada: '#7A2C10',
    casa: '#C9A27A',
    casaHilada: '#B88D63',
    techo: '#7E2E10',
    brasa: '#E8693F', // ventana en mora de la fachada
    ventanaApagada: '#1E2D28',
  },
  /** Texto y superficies de las pantallas de Acceso (fondo tinta). */
  acceso: {
    texto: '#F4EEE4',
    textoSec: '#B9C6C0',
    textoTer: '#8FA19A',
    borde: '#2E423A',
    separador: '#24352E',
    celdaVacia: '#13201C',
    errorFondo: '#3A1B12',
    errorBorde: '#F08A62',
    enlace: '#F6C453',
  },
  /** Brillos (boxShadow) de las ventanas encendidas. */
  brillos: {
    ambar: '0 0 10px 2px rgba(246,196,83,0.7)',
    ambarAcceso: '0 0 16px 3px rgba(246,196,83,0.55)',
    ambarFachada: '0 0 16px 2px rgba(246,196,83,0.5)',
    brasa: '0 0 12px 2px rgba(232,105,63,0.5)',
  },
  /** Medidas del sistema. */
  medidas: {
    barraInferior: 74,
    areaTactilMinima: 48,
    accionPrincipal: 58,
    radioAccion: 18,
    pistaLlave: 62,
    umbralLlave: 0.85,
    duracionMantener: 1500,
    lineaGruesa: 1.5,
  },
  /** Fuentes v2 (el cuerpo sigue en Manrope, ver `fuentes`). */
  fuentes: {
    tituloMedio: fuentes.media,
    titulo: fuentes.negrita,
    tituloFuerte: fuentes.extranegrita,
    mono: fuentes.media,
    monoFuerte: fuentes.negrita,
  },
} as const;

/** Escala tipográfica v2. Bricolage para títulos y cifras, Plex Mono para etiquetas de grupo. */
export const tipografiaV2 = {
  /** Cifra protagonista: 46–56 px, cifras tabulares. */
  cifra: { fontFamily: v2.fuentes.tituloFuerte, fontSize: 52, letterSpacing: -2.4, lineHeight: 55 },
  tituloPantalla: {
    fontFamily: v2.fuentes.tituloFuerte,
    fontSize: 36,
    letterSpacing: -1.3,
    lineHeight: 37,
  },
  tituloGrande: {
    fontFamily: v2.fuentes.tituloFuerte,
    fontSize: 40,
    letterSpacing: -1.6,
    lineHeight: 40,
  },
  tituloFila: { fontFamily: v2.fuentes.titulo, fontSize: 26, letterSpacing: -0.6 },
  marca: { fontFamily: v2.fuentes.tituloFuerte, fontSize: 20, letterSpacing: -0.5 },
  /** Etiqueta de grupo: mono, 11 px, mayúsculas, espaciado 1,2 (las mayúsculas las pone el componente). */
  etiquetaGrupo: { fontFamily: v2.fuentes.mono, fontSize: 14, letterSpacing: 0 },
  cuerpo: { fontFamily: fuentes.regular, fontSize: 16, lineHeight: 23 },
  cuerpoMedio: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 21 },
  filaTitulo: { fontFamily: fuentes.negrita, fontSize: 15 },
  filaSubtitulo: { fontFamily: fuentes.regular, fontSize: 14, lineHeight: 19 },
  accion: { fontFamily: fuentes.extranegrita, fontSize: 17 },
  accionFila: { fontFamily: fuentes.extranegrita, fontSize: 14 },
  enlace: { fontFamily: fuentes.negrita, fontSize: 15 },
  campo: { fontFamily: fuentes.seminegrita, fontSize: 20 },
  pestana: { fontFamily: fuentes.seminegrita, fontSize: 15 },
  barra: { fontFamily: fuentes.seminegrita, fontSize: 13 },
} as const;

// ---------------------------------------------------------------------------------------------
// Rediseño v5 «Lo real, con marca» (docs/diseno/v5/LEEME-implementacion-v5.md §2). Misma paleta y
// fuentes que la v2 (se reutilizan por referencia) más los colores de los objetos reales.
// ---------------------------------------------------------------------------------------------

export const v5 = {
  colores: {
    // Los de la v2, con el nombre que usa la v5.
    crema: v2.colores.yeso,
    tinta: v2.colores.tinta,
    ambar: v2.colores.ambar,
    ladrillo: v2.colores.ladrillo,
    ladrilloTexto: v2.colores.ladrilloTexto,
    texto: v2.colores.textoSec,
    textoTer: v2.colores.textoTer,
    divisor: v2.colores.linea,
    ventanaApagada: v2.colores.ventanaApagada,
    // Nuevos (LEEME §2.1).
    papel: c6.fondo, // recibo, contrato, fichas del asistente
    sello: c6.verde, // sellos PAGADO y ABONO; contorno del mes parcial
    campoFondo: c6.fondo,
    campoBorde: c6.bordeCampo,
    segmentoFondo: c6.gris,
    resaltado: c6.ambarSuave,
    navTexto: '#C9D2CE',
    insignia: c6.rojo,
    emergenciaFondo: c6.rojoSuave,
    emergenciaTexto: c6.rojo,
    tintaSuave: '#C9D2CE', // texto secundario sobre tinta
    anotacion: c6.azul, // solo en la Galería: «necesita backend»
    // Tomados de los estilos de las pantallas (docs/diseno/v5/pantallas/V5Sistema.dc.html).
    pagadoTexto: c6.verde, // «Pagado» sobre crema y el ✓ de la ventana
    bordeFuera: c6.subrayado, // ventana punteada (fuera del contrato)
    sinConexionFondo: '#33403B',
    sobreLadrillo: c6.sobreTinta,
  },
  medidas: {
    areaTactil: 48,
    boton: 54,
    barraInferior: 80,
    radioBoton: 16,
  },
} as const;

/** Escala tipográfica v5 (LEEME §2.2). El cuerpo de lectura sigue en Manrope (`fuentes`). */
export const tipografiaV5 = {
  /** Una frase o cifra dominante por pantalla: 28–46 (el componente `Titular` fija el tamaño). */
  titular: { fontFamily: v2.fuentes.tituloFuerte, fontSize: 34, letterSpacing: -1 },
  /** «Por hacer», «Cuaderno de pagos»: 20–26. */
  tituloSeccion: { fontFamily: v2.fuentes.tituloFuerte, fontSize: 22, letterSpacing: -0.6 },
  /** Montos, fechas y numeración: 13–24, cifras de ancho fijo. */
  cifra: { fontFamily: v2.fuentes.mono, fontSize: 16, letterSpacing: -0.2, ...cifras },
  /** Encima del titular y en grupos. */
  ceja: {
    fontFamily: v2.fuentes.mono,
    fontSize: 15,
    letterSpacing: 0,
  },
} as const;
