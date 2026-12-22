import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../../../tema';
import { Boton } from '../Boton';
import { PantallaV5 } from '../PantallaV5';
import { Titular } from '../Titular';

interface Props {
  titulo: string;
  ceja?: string;
  respaldo: Href;
  /** La acción principal, fija abajo. */
  accion: {
    titulo: string;
    tituloCargando?: string;
    onPress: () => void;
    deshabilitada?: boolean;
  };
  enviando?: boolean;
  /** Lo que respondió el servidor: va pegado al botón, siempre a la vista. */
  error?: string | null;
  /** Otra cosa que va sobre el botón (verificar un envío incierto). */
  sobreElBoton?: ReactNode;
  children: ReactNode;
}

/** Marco de formulario v5: cabecera, campos y pie fijo que el teclado no tapa. */
export function FormularioV5({
  titulo,
  ceja,
  respaldo,
  accion,
  enviando = false,
  error,
  sobreElBoton,
  children,
}: Props) {
  return (
    <PantallaV5
      titulo={titulo}
      ceja={ceja}
      respaldo={respaldo}
      pie={
        <>
          {error ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={estilos.error}>
              {error}
            </Text>
          ) : null}
          {sobreElBoton}
          <Boton
            titulo={accion.titulo}
            tituloCargando={accion.tituloCargando ?? 'Guardando…'}
            cargando={enviando}
            deshabilitado={accion.deshabilitada}
            onPress={accion.onPress}
          />
        </>
      }
    >
      {children}
    </PantallaV5>
  );
}

/** Campos que van juntos, bajo un título de sección. */
export function GrupoCampos({
  titulo,
  explicacion,
  children,
}: {
  titulo?: string;
  explicacion?: string;
  children?: ReactNode;
}) {
  return (
    <View style={estilos.grupo}>
      {titulo ? <Titular nivel="seccion">{titulo}</Titular> : null}
      {explicacion ? <Text style={estilos.explicacion}>{explicacion}</Text> : null}
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  error: {
    fontFamily: fuentes.negrita,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.ladrilloTexto,
  },
  grupo: { gap: 14 },
  explicacion: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
});
