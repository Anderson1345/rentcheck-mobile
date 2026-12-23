// Las dos decisiones que se piden en hoja (salir y tope legal) y la de retomar un borrador.

import { StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { HojaInferior } from '../../v2/HojaInferior';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { MensajeError } from '../formulario/Controles';
import { BotonSalir } from './Marco';

export function HojaSalir({
  paso,
  reemplaza = false,
  error,
  onGuardar,
  onDescartar,
  onSeguir,
}: {
  /** Número del paso (1 a 6). */
  paso: number;
  /** Hay otro contrato guardado, que este reemplazaría. */
  reemplaza?: boolean;
  error: string | null;
  onGuardar: () => void;
  onDescartar: () => void;
  onSeguir: () => void;
}) {
  return (
    <HojaInferior visible onCerrar={onSeguir} accessibilityLabel="¿Salir del contrato?">
      <View style={estilos.hoja}>
        <Titular nivel="seccion">¿Salir del contrato?</Titular>
        <Text style={estilos.texto}>
          {`Puedes guardarlo como borrador y seguir en el paso ${paso} cuando vuelvas.`}
        </Text>
        {reemplaza ? (
          <Text style={estilos.texto}>
            Ya tienes otro borrador guardado: si guardas este, lo reemplaza. Si sales sin guardar, el otro
            sigue ahí.
          </Text>
        ) : null}
        {error ? <MensajeError mensaje={error} /> : null}
        <Boton titulo="Guardar borrador y salir" onPress={onGuardar} />
        <Boton titulo="Salir sin guardar" variante="linea" onPress={onDescartar} />
        <BotonTexto titulo="Seguir editando" onPress={onSeguir} style={estilos.centrado} />
      </View>
    </HojaInferior>
  );
}

/** D-23: el canon supera el tope legal de la vivienda; se advierte y se pide confirmación explícita. */
export function HojaTope({
  canonCentavos,
  topeCentavos,
  titulo = '¿Crear con este arriendo?',
  confirmar = 'Crear con este canon',
  cambiar = 'Cambiar el arriendo',
  onConfirmar,
  onCambiar,
  onCerrar,
}: {
  canonCentavos: number;
  topeCentavos: number | null;
  /** La pregunta y los botones, según lo que se esté haciendo (crear, corregir o incrementar). */
  titulo?: string;
  confirmar?: string;
  cambiar?: string;
  onConfirmar: () => void;
  onCambiar: () => void;
  onCerrar: () => void;
}) {
  const maximo = topeCentavos === null ? '' : `: máximo ${centavosAPesosTexto(topeCentavos)}`;
  return (
    <HojaInferior visible onCerrar={onCerrar} accessibilityLabel="El arriendo supera el tope legal">
      <View style={estilos.hoja}>
        <Titular nivel="seccion">{titulo}</Titular>
        <Text style={estilos.texto}>
          {`El arriendo de ${centavosAPesosTexto(canonCentavos)} supera el tope legal de esta vivienda, calculado con el avalúo del inmueble${maximo}.`}
        </Text>
        <Boton titulo={confirmar} variante="ladrillo" onPress={onConfirmar} />
        <Boton titulo={cambiar} variante="linea" onPress={onCambiar} />
      </View>
    </HojaInferior>
  );
}

export function EleccionBorrador({
  paso,
  onContinuar,
  onEmpezar,
  onSalir,
  arriba,
}: {
  /** Número del paso (1 a 6). */
  paso: number;
  onContinuar: () => void;
  onEmpezar: () => void;
  onSalir: () => void;
  arriba: number;
}) {
  return (
    <View style={[estilos.eleccion, { paddingTop: arriba + 8 }]}>
      <BotonSalir onPress={onSalir} />
      <Ceja>Nuevo contrato</Ceja>
      <Titular>Tienes un contrato a medias</Titular>
      <Text style={estilos.texto}>
        Guardaste un borrador en este teléfono. Si empiezas de cero, el borrador se borra.
      </Text>
      <Boton titulo={`Continuar borrador · paso ${paso} de 6`} onPress={onContinuar} />
      <Boton titulo="Empezar de cero" variante="linea" onPress={onEmpezar} />
    </View>
  );
}

const estilos = StyleSheet.create({
  hoja: { gap: 10 },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  centrado: { alignSelf: 'center' },
  eleccion: { flex: 1, paddingHorizontal: 20, gap: 14, backgroundColor: v5.colores.crema },
});
