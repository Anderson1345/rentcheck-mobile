// Controles de los formularios v5: campo de caja, opciones en fichas y fila de elección con punto.

import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { cifras, fuentes, v5 } from '../../../tema';

interface PropsCampo extends Pick<
  TextInputProps,
  | 'keyboardType'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'returnKeyType'
  | 'maxLength'
  | 'multiline'
  | 'placeholder'
  | 'editable'
> {
  etiqueta: string;
  valor: string;
  onCambio: (texto: string) => void;
  error?: string;
  ayuda?: string;
  onBlur?: () => void;
}

/** Etiqueta arriba y caja de 56 px; el error reemplaza a la ayuda. No corrige lo que escribe la persona. */
export function CampoV5({ etiqueta, valor, onCambio, error, ayuda, onBlur, ...entrada }: PropsCampo) {
  const [enfocado, setEnfocado] = useState(false);
  return (
    <View style={estilos.campo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        {...entrada}
        value={valor}
        onChangeText={onCambio}
        onFocus={() => setEnfocado(true)}
        onBlur={() => {
          setEnfocado(false);
          onBlur?.();
        }}
        placeholderTextColor={v5.colores.textoTer}
        autoCorrect={false}
        spellCheck={false}
        accessibilityLabel={etiqueta}
        cursorColor={v5.colores.tinta}
        selectionColor={v5.colores.ambar}
        style={[
          estilos.caja,
          entrada.multiline && estilos.varias,
          enfocado && estilos.enfocada,
          error ? estilos.conError : null,
        ]}
      />
      {error ? <MensajeError mensaje={error} /> : ayuda ? <Ayuda>{ayuda}</Ayuda> : null}
    </View>
  );
}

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
            <Text style={[estilos.textoFicha, activa && estilos.sobreTinta]}>{opcion.etiqueta}</Text>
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
  children,
}: {
  elegida: boolean;
  onElegir: () => void;
  accessibilityLabel: string;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: elegida }}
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
  campo: { gap: 6 },
  etiqueta: estilosPaso.etiqueta,
  caja: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: v5.colores.campoBorde,
    backgroundColor: v5.colores.campoFondo,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontFamily: fuentes.media,
    fontSize: 17,
    color: v5.colores.tinta,
    ...cifras,
  },
  varias: { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 },
  enfocada: { borderColor: v5.colores.tinta, borderWidth: 2 },
  conError: { borderColor: v5.colores.ladrillo, borderWidth: 2 },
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
