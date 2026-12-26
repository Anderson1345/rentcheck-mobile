// Sistema visual v6 (docs/diseno/v6/LEEME-implementacion-v6.md §2). Solo modo claro.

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
    // La losa de la fachada: de arriba abajo
    losa: '#EFEBE2',
    losaSombra: '#DFDACE',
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
    fila: 80,
    imagenFila: 68,
    portada: 214,
    radioBanda: 30,
    radioCampo: 15,
  },
} as const;

/** El color de cada tema de cabecera (LEEME §2). */
export type TemaV6 = 'ambar' | 'cielo' | 'menta' | 'ambarSuave' | 'durazno' | 'rojoSuave' | 'azulSuave' | 'gris';

/** Escala v6: mínimo 14. */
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
  barra: { fontFamily: fuentes.seminegrita, fontSize: 14, lineHeight: 18 },
} as const;

/** Cifras con ancho fijo para que los montos no "bailen". */
export const cifras = { fontVariant: ['tabular-nums' as const] };

/** Convierte "#RRGGBB" a "rgba(r,g,b,alfa)". */
export function conAlfa(hex: string, alfa: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alfa})`;
}
