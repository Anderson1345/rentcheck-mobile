// Controles de los formularios v5: opciones en fichas y fila de elección con punto. El campo de texto es
// CampoTexto y el de dinero, CampoDinero.

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../../../tema';

export function MensajeError({ mensaje }: { mensaje: string }) {
  return (
    <Text accessibilityLiveRegion="polite" style={estilos.error}>
      {mensaje}
    </Text>
  );
}

export function Ayuda({ children }: { children: ReactNode }) {
  return <Text style={estilos.ayuda}>{children}</Text>;
}

export interface Ficha<C> {
  clave: C;
  etiqueta: string;
  /** Segunda línea en cifra («8 de diciembre»). */
  sub?: string;
  accesible?: string;
}

/** Una pregunta con respuestas grandes: fichas de 48 px o más; la elegida va en tinta. */
export function Fichas<C extends string | number>({
  opciones,
  elegida,
  onElegir,
  grupo,
}: {
  opciones: readonly Ficha<C>[];
  elegida: C | null;
  onElegir: (clave: C) => void;
  /** Qué se elige («Duración»). */
  grupo: string;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={grupo} style={estilos.fichas}>
      {opciones.map((opcion) => {
        const activa = opcion.clave === elegida;
        return (
          <Pressable
            key={String(opcion.clave)}
            accessibilityRole="radio"
            accessibilityState={{ checked: activa }}
            accessibilityLabel={opcion.accesible ?? opcion.etiqueta}
            onPress={() => onElegir(opcion.clave)}
            style={[estilos.ficha, activa && estilos.fichaElegida]}
          >
            <Text style={[estilos.textoFicha, activa && estilos.sobreTinta]}>
              {opcion.etiqueta}
            </Text>
            {opcion.sub ? (
              <Text style={[estilos.subFicha, activa && estilos.sobreTinta]}>{opcion.sub}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fila con punto de elección a la derecha (forma de pago, inquilino). */
export function FilaEleccion({
  elegida,
  onElegir,
  accessibilityLabel,
  deshabilitada = false,
  children,
}: {
  elegida: boolean;
  onElegir: () => void;
  accessibilityLabel: string;
  deshabilitada?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: elegida, disabled: deshabilitada }}
      disabled={deshabilitada}
      accessibilityLabel={accessibilityLabel}
      onPress={onElegir}
      style={estilos.fila}
    >
      <View style={estilos.cuerpoFila}>{children}</View>
      <Punto elegido={elegida} />
    </Pressable>
  );
}

export function Punto({ elegido }: { elegido: boolean }) {
  return <View style={estilos.aro}>{elegido ? <View style={estilos.punto} /> : null}</View>;
}

export const estilosPaso = StyleSheet.create({
  grupo: { gap: 12 },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.tinta },
  titulo: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  detalle: { fontFamily: fuentes.media, fontSize: 14, color: v5.colores.texto },
});

const estilos = StyleSheet.create({
  error: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.ladrilloTexto },
  ayuda: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  fichas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha: {
    flexGrow: 1,
    minWidth: 76,
    minHeight: v5.medidas.areaTactil,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v5.colores.segmentoFondo,
  },
  fichaElegida: { backgroundColor: v5.colores.tinta },
  textoFicha: {
    fontFamily: fuentes.extranegrita,
    fontSize: 15,
    color: v5.colores.tinta,
    textAlign: 'center',
  },
  subFicha: { fontFamily: fuentes.media, fontSize: 12, color: v5.colores.tinta, marginTop: 2 },
  sobreTinta: { color: v5.colores.crema },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  cuerpoFila: { flex: 1, minWidth: 0, gap: 2 },
  aro: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: v5.colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  punto: { width: 12, height: 12, borderRadius: 6, backgroundColor: v5.colores.tinta },
});
