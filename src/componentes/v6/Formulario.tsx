import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { useVolver } from '../navegacion/useVolver';
import { Boton, type PropsBotonV6 } from './Boton';
import { CabeceraTitulo } from './Cabeceras';
import { Pantalla } from './Pantalla';
import { Cuerpo, Seccion } from './Textos';

interface Props {
  titulo: string;
  bajada?: string;
  respaldo: Href;
  /** La acción principal, fija abajo. */
  accion: {
    titulo: string;
    detalle?: string;
    tituloCargando?: string;
    /** El círculo del botón; por defecto confirma. */
    icono?: PropsBotonV6['icono'];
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

/** Marco de todo formulario: título, campos y pie fijo que el teclado no tapa. */
export function Formulario({
  titulo,
  bajada,
  respaldo,
  accion,
  enviando = false,
  error,
  sobreElBoton,
  children,
}: Props) {
  const volver = useVolver(respaldo);
  return (
    <Pantalla
      cabecera={<CabeceraTitulo titulo={titulo} bajada={bajada} onVolver={volver} />}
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
            detalle={accion.detalle}
            tituloCargando={accion.tituloCargando ?? 'Guardando…'}
            icono={accion.icono ?? 'visto'}
            cargando={enviando}
            deshabilitado={accion.deshabilitada}
            onPress={accion.onPress}
          />
        </>
      }
    >
      {children}
    </Pantalla>
  );
}

/** Campos que van juntos, bajo un título. */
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
      {titulo ? <Seccion>{titulo}</Seccion> : null}
      {explicacion ? <Cuerpo color={v6.colores.apoyo}>{explicacion}</Cuerpo> : null}
      {children}
    </View>
  );
}

/** Dos campos cortos en la misma fila («Área en m²» y «Personas»). */
export function DosCampos({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={estilos.dos}>
      <View style={estilos.mitad}>{children[0]}</View>
      <View style={estilos.mitad}>{children[1]}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  error: { ...tipografiaV6.etiqueta, color: v6.colores.rojo },
  grupo: { gap: 16 },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  mitad: { flexGrow: 1, flexBasis: 140 },
});
