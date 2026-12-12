import { StyleSheet } from 'react-native';

import { fuentes, v5 } from '../../../tema';

/** Lo que comparten las piezas del inquilino (v5). */
export const estilosInquilino = StyleSheet.create({
  seccion: { gap: 12, paddingHorizontal: 22 },
  parrafo: { fontFamily: fuentes.media, fontSize: 16, lineHeight: 23, color: v5.colores.texto },
  fuerte: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  nota: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  alerta: {
    fontFamily: fuentes.negrita,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.ladrilloTexto,
  },
  caja: {
    gap: 8,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: v5.colores.divisor,
    backgroundColor: v5.colores.campoFondo,
  },
});
