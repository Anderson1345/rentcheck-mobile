import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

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
  /** Otra cabecera, cuando el formulario empieza por lo que la persona quería hacer. */
  cabecera?: (volver: () => void) => ReactNode;
  /** La acción principal, fija abajo. */
  accion: {
    titulo: string;
    detalle?: string;
    tituloCargando?: string;
    icono?: PropsBotonV6['icono'];
    onPress: () => void;
    deshabilitada?: boolean;
  };
  enviando?: boolean;
  /** Lo que respondió el servidor: va pegado al botón, siempre a la vista. */
  error?: string | null;
  /** Otra cosa que va sobre el botón (verificar un envío incierto). */
  sobreElBoton?: ReactNode;
  /** Otra forma de terminar, en texto («Poner las fotos ahora»). */
  bajoElBoton?: ReactNode;
  /** Se guardó y sigue aquí. */
  guardado?: boolean;
  children: ReactNode;
}

/** Marco de todo formulario: título, campos y pie fijo que el teclado no tapa. */
export function Formulario({
  titulo,
  bajada,
  respaldo,
  cabecera,
  accion,
  enviando = false,
  error,
  sobreElBoton,
  bajoElBoton,
  guardado,
  children,
}: Props) {
  const volver = useVolver(respaldo);
  return (
    <Pantalla
      guardado={guardado}
      cabecera={cabecera?.(volver) ?? <CabeceraTitulo titulo={titulo} bajada={bajada} onVolver={volver} />}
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
            icono={accion.icono}
            cargando={enviando}
            deshabilitado={accion.deshabilitada}
            onPress={accion.onPress}
          />
          {bajoElBoton}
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

/** Dos campos cortos en la misma fila («Área en m²» y «Personas»). Con letra grande van uno debajo del otro. */
export function DosCampos({ children }: { children: [ReactNode, ReactNode] }) {
  const { fontScale } = useWindowDimensions();
  const mitad = [estilos.mitad, { flexBasis: Math.round(110 * Math.max(1, fontScale)) }];
  return (
    <View style={estilos.dos}>
      <View style={mitad}>{children[0]}</View>
      <View style={mitad}>{children[1]}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  error: { ...tipografiaV6.etiqueta, color: v6.colores.rojo },
  grupo: { gap: 16 },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  mitad: { flexGrow: 1 },
});
