// Las decisiones que se piden aparte: salir, el tope legal y seguir uno a medias.
import { StyleSheet, View } from 'react-native';

import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { HojaInferior } from '../HojaInferior';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import { Pantalla } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';
import { NOMBRES_PASO } from './pasos';

export function HojaSalir({
  paso,
  reemplaza = false,
  error,
  onGuardar,
  onDescartar,
  onSeguir,
}: {
  /** Número del paso (1 a 8). */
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
        <Seccion>¿Salir del contrato?</Seccion>
        <Cuerpo>{`Puedes guardarlo y seguir otro día desde el paso ${paso}.`}</Cuerpo>
        {reemplaza ? (
          <Cuerpo>
            Ya tienes otro guardado: si guardas este, lo reemplaza. Si sales sin guardar, el otro sigue
            ahí.
          </Cuerpo>
        ) : null}
        {error ? (
          <Cuerpo accessibilityLiveRegion="polite" color={v6.colores.rojo}>
            {error}
          </Cuerpo>
        ) : null}
        <Boton titulo="Guardar y salir" icono="visto" onPress={onGuardar} />
        <Boton titulo="Salir sin guardar" variante="secundario" icono="cerrar" onPress={onDescartar} />
        <Enlace titulo="Seguir escribiendo" onPress={onSeguir} />
      </View>
    </HojaInferior>
  );
}

/** D-23: el canon supera el tope legal de la vivienda; se advierte y se pide confirmación explícita. */
export function HojaTope({
  canonCentavos,
  topeCentavos,
  titulo = 'Este arriendo pasa del tope',
  confirmar = 'Crear así, bajo mi responsabilidad',
  cambiar = 'Cambiar el arriendo',
  onBajar,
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
  /** Dejarlo en el máximo legal, si se sabe cuál es. */
  onBajar?: (topeCentavos: number) => void;
  onConfirmar: () => void;
  onCambiar: () => void;
  onCerrar: () => void;
}) {
  const maximo = topeCentavos === null ? '' : `: máximo ${centavosAPesosTexto(topeCentavos)}`;
  const bajar = onBajar && topeCentavos !== null ? () => onBajar(topeCentavos) : null;
  return (
    <HojaInferior visible onCerrar={onCerrar} accessibilityLabel="El arriendo supera el tope legal">
      <View style={estilos.hoja}>
        <Dibujo nombre="alerta" tamano={96} />
        <Seccion>{titulo}</Seccion>
        <Cuerpo>
          {`El arriendo de ${centavosAPesosTexto(canonCentavos)} supera el tope legal de esta vivienda, calculado con el avalúo del inmueble${maximo}.`}
        </Cuerpo>
        <Cuerpo>Puedes seguir, pero el inquilino podría reclamarte.</Cuerpo>
        {bajar && topeCentavos !== null ? (
          <Boton
            titulo={`Bajarlo a ${centavosAPesosTexto(topeCentavos)}`}
            icono="visto"
            onPress={bajar}
          />
        ) : (
          <Boton titulo={cambiar} onPress={onCambiar} />
        )}
        <Boton titulo={confirmar} variante="secundario" icono="visto" onPress={onConfirmar} />
        {bajar ? <Enlace titulo={cambiar} onPress={onCambiar} /> : null}
      </View>
    </HojaInferior>
  );
}

/** Se iba a hacer uno nuevo y hay otro guardado. */
export function EleccionBorrador({
  paso,
  pasos = NOMBRES_PASO.length,
  titulo = 'Tienes un contrato a medias',
  quien,
  unidad,
  onContinuar,
  onEmpezar,
  onSalir,
}: {
  /** Número del paso, desde 1. */
  paso: number;
  pasos?: number;
  titulo?: string;
  quien?: string;
  unidad?: string;
  onContinuar: () => void;
  onEmpezar: () => void;
  onSalir: () => void;
}) {
  const cual = [quien ? `el de ${quien}` : null, unidad ? `para ${unidad}` : null].filter(Boolean);
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={titulo}
          bajada={`${cual.length > 0 ? `Es ${cual.join(', ')}. ` : ''}Ibas en el paso ${paso} de ${pasos}.`}
          onVolver={onSalir}
        />
      }
      pie={
        <>
          <Boton titulo="Seguir donde iba" onPress={onContinuar} />
          <Boton titulo="Empezar de cero" variante="secundario" onPress={onEmpezar} />
        </>
      }
    >
      <Cuerpo>
        Está guardado solo en este teléfono. Si empiezas de cero, se borra.
      </Cuerpo>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({ hoja: { gap: 12 } });
