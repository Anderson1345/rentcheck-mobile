// El marco del contrato nuevo (v6): arriba el papel sobre la mesa, con el paso y cómo devolverse; abajo, la acción.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tipografiaV6, v6 } from '../../../tema';
import { Pildora } from '../Acciones';
import { Boton } from '../Boton';
import { NOMBRES_PASO, PASO_NUEVO } from './pasos';

const c = v6.colores;

interface PropsCabecera {
  paso: number;
  pregunta: string;
  bajada?: string;
  /** Sin él (el primer paso), a la izquierda va «Salir». */
  onAtras?: () => void;
  onSalir: () => void;
  deshabilitada?: boolean;
  /** El papel: mientras se arma o, en el último paso, entero. */
  children: ReactNode;
}

export function CabeceraPaso({
  paso,
  pregunta,
  bajada,
  onAtras,
  onSalir,
  deshabilitada = false,
  children,
}: PropsCabecera) {
  const { top } = useSafeAreaInsets();
  const total = NOMBRES_PASO.length;
  const ultimo = paso === PASO_NUEVO.REVISAR;
  const titulo = (
    <View style={estilos.pregunta}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {pregunta}
      </Text>
      {bajada ? <Text style={estilos.bajada}>{bajada}</Text> : null}
    </View>
  );
  return (
    <>
      <View style={[estilos.mesa, ultimo && estilos.mesaEntera, { paddingTop: top + 12 }]}>
        <View style={estilos.barra}>
          {onAtras ? (
            <Pildora
              titulo="Atrás"
              icono="atras"
              sobreColor
              deshabilitado={deshabilitada}
              onPress={onAtras}
            />
          ) : (
            <Pildora
              testID="salir-contrato"
              titulo="Salir"
              icono="cerrar"
              sobreColor
              accessibilityLabel="Salir del contrato"
              deshabilitado={deshabilitada}
              onPress={onSalir}
            />
          )}
          <Text
            accessibilityRole="header"
            accessibilityLabel={`Paso ${paso + 1} de ${total}, ${NOMBRES_PASO[paso]}`}
            style={estilos.paso}
          >
            {`Paso ${paso + 1} de ${total}`}
          </Text>
        </View>
        <View
          testID="progreso"
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: total, now: paso + 1 }}
          style={estilos.via}
        >
          <View style={[estilos.avance, { width: `${((paso + 1) / total) * 100}%` }]} />
        </View>
        {ultimo ? titulo : null}
        {children}
      </View>
      {ultimo ? null : <View style={estilos.fuera}>{titulo}</View>}
    </>
  );
}

interface PropsPie {
  titulo: string;
  detalle?: string;
  icono?: 'sigue' | 'visto';
  onPrincipal: () => void;
  cargando?: boolean;
  tituloCargando?: string;
  error?: string;
  detalles?: string[];
  onVerificar?: () => void;
}

/** La acción principal; encima, lo que respondió el servidor. */
export function PieDelPaso({
  titulo,
  detalle,
  icono = 'sigue',
  onPrincipal,
  cargando,
  tituloCargando,
  error,
  detalles,
  onVerificar,
}: PropsPie) {
  return (
    <>
      {error ? (
        <View accessibilityLiveRegion="polite">
          <Text style={estilos.error}>{error}</Text>
          {detalles?.map((d) => (
            <Text key={d} style={estilos.detalleError}>
              {`• ${d}`}
            </Text>
          ))}
        </View>
      ) : null}
      {onVerificar ? (
        <Boton
          titulo="Verificar si se creó"
          variante="secundario"
          deshabilitado={cargando}
          onPress={onVerificar}
        />
      ) : null}
      <Boton
        titulo={titulo}
        detalle={detalle}
        icono={icono}
        tituloCargando={tituloCargando}
        cargando={cargando}
        onPress={onPrincipal}
      />
    </>
  );
}

const estilos = StyleSheet.create({
  mesa: {
    paddingHorizontal: v6.medidas.margen,
    gap: 14,
    overflow: 'hidden',
    backgroundColor: c.ambarSuave,
  },
  mesaEntera: { paddingBottom: 30 },
  barra: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  paso: { ...tipografiaV6.etiqueta, color: c.tinta },
  via: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: c.fondo },
  avance: { height: 8, borderRadius: 4, backgroundColor: c.tinta },
  fuera: { paddingTop: 24, paddingHorizontal: v6.medidas.margen },
  pregunta: { gap: 5 },
  titulo: { ...tipografiaV6.titulo, color: c.tinta },
  bajada: { ...tipografiaV6.bajada, color: c.apoyo },
  error: { ...tipografiaV6.etiqueta, color: c.rojo },
  detalleError: { ...tipografiaV6.apoyo, color: c.tinta },
});
