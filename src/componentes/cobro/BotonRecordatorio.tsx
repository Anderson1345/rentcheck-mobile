import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { TEXTO_FUERA_DE_HORARIO } from '../../cobro/horario';
import { motivoBloqueo } from '../../cobro/recordatorio';
import { guardarRecordatorio, leerRecordatorio } from '../../cobro/registro';
import {
  type DatosRecordatorio,
  mensajeRecordatorio,
  numeroWhatsApp,
  urlWhatsApp,
} from '../../cobro/whatsapp';
import { colores, espaciado, v2 } from '../../tema';
import { hoyBogota } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { Boton } from '../Boton';
import { Texto } from '../Texto';
import { TextoV2 } from '../v2/TextoV2';

export const TEXTO_SIN_TELEFONO = 'Sin teléfono válido';
export const TEXTO_YA_ENVIADO = 'Hoy ya le enviaste un recordatorio a este inquilino';
export const TEXTO_NOTA_RECORDATORIO = 'Recordatorio de cortesía; no sustituye asesoría legal.';

const MINUTO_MS = 60_000;

/** La hora actual, refrescada cada minuto: el botón se habilita o se bloquea al cambiar el horario. */
export function useAhora(): Date {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const intervalo = setInterval(() => setAhora(new Date()), MINUTO_MS);
    return () => clearInterval(intervalo);
  }, []);
  return ahora;
}

/** La nota de cortesía; cada pantalla la pone UNA vez, debajo de todos sus botones. */
export function NotaRecordatorio() {
  return (
    <Texto variante="secundario" color={colores.textoSecundario} testID="nota-recordatorio">
      {TEXTO_NOTA_RECORDATORIO}
    </Texto>
  );
}

/** El texto de la ley, con el que cada pantalla explica por qué el botón está bloqueado fuera de horario. */
export function AvisoFueraDeHorario() {
  return (
    <Texto variante="secundario" color={colores.textoSecundario}>
      {TEXTO_FUERA_DE_HORARIO}
    </Texto>
  );
}

interface Props {
  contratoId: string;
  /** Teléfono del inquilino del contrato, tal como está guardado. */
  telefono: string | null | undefined;
  /** Lo que va en el mensaje (quién, dónde y cuánto debe). */
  datos: DatosRecordatorio;
  /**
   * Dice el texto de la ley debajo del botón cuando está fuera de horario. Con varios botones en una
   * pantalla (Quién te debe) lo dice la pantalla una sola vez y aquí se apaga.
   */
  explicarHorario?: boolean;
  /** `v2`: acción de texto («Recordar por WhatsApp →») del rediseño «Ventanas encendidas». */
  variante?: 'boton' | 'v2';
}

/**
 * "Recordar por WhatsApp" (P1-A2): abre wa.me con un mensaje amable para el inquilino en mora. Solo en el
 * horario de contacto de la Ley 2300 de 2023, una vez al día por contrato (registro de cortesía en este
 * dispositivo) y con un teléfono válido; si no, queda deshabilitado y dice por qué. No envía nada por sí
 * mismo: la persona termina el envío en WhatsApp.
 */
export function BotonRecordatorio({
  contratoId,
  telefono,
  datos,
  explicarHorario = true,
  variante = 'boton',
}: Props) {
  const ahora = useAhora();
  // undefined: todavía leyendo el registro; null: nunca se ha enviado.
  const [ultimo, setUltimo] = useState<string | null | undefined>(undefined);
  const [fallo, setFallo] = useState(false);
  const enCurso = useRef(false);
  const numero = numeroWhatsApp(telefono);

  useEffect(() => {
    let vigente = true;
    void leerRecordatorio(contratoId).then((dia) => {
      if (vigente) setUltimo(dia);
    });
    return () => {
      vigente = false;
    };
  }, [contratoId]);

  const motivo = motivoBloqueo({
    numero,
    yaEnviadoHoy: ultimo === hoyBogota(ahora),
    ahora,
  });

  async function recordar() {
    if (enCurso.current || ultimo === undefined || numero === null) return;
    const instante = new Date();
    const hoy = hoyBogota(instante);
    // Se vuelve a revisar al tocar: el horario o el día pudieron cambiar desde el último pintado.
    if (motivoBloqueo({ numero, yaEnviadoHoy: ultimo === hoy, ahora: instante }) !== null) return;
    enCurso.current = true;
    setFallo(false);
    try {
      await Linking.openURL(urlWhatsApp(numero, mensajeRecordatorio(datos)));
      await guardarRecordatorio(contratoId, hoy);
      setUltimo(hoy);
    } catch {
      setFallo(true);
    } finally {
      enCurso.current = false;
    }
  }

  return (
    <View testID="recordatorio-whatsapp" style={estilos.contenedor}>
      {variante === 'v2' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: motivo !== null || ultimo === undefined }}
          disabled={motivo !== null || ultimo === undefined}
          onPress={() => void recordar()}
          hitSlop={6}
          style={[estilos.accionV2, (motivo !== null || ultimo === undefined) && estilos.apagada]}
        >
          <TextoV2 variante="accionFila">Recordar por WhatsApp</TextoV2>
          <TextoV2 variante="accionFila">→</TextoV2>
        </Pressable>
      ) : (
        <Boton
          titulo="Recordar por WhatsApp"
          variante="secundario"
          deshabilitado={motivo !== null || ultimo === undefined}
          onPress={() => void recordar()}
        />
      )}
      {motivo === 'sin_telefono' ? (
        <Texto variante="secundario" color={colores.textoSecundario}>
          {TEXTO_SIN_TELEFONO}
        </Texto>
      ) : null}
      {motivo === 'ya_enviado' ? (
        <Texto variante="secundario" color={colores.textoSecundario}>
          {TEXTO_YA_ENVIADO}
        </Texto>
      ) : null}
      {motivo === 'fuera_de_horario' && explicarHorario ? <AvisoFueraDeHorario /> : null}
      {fallo ? <Aviso mensaje="No pudimos abrir WhatsApp." /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: espaciado.xs, alignItems: 'flex-start' },
  accionV2: {
    minHeight: v2.medidas.areaTactilMinima,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  apagada: { opacity: 0.45 },
});
