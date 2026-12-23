import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TEXTO_FUERA_DE_HORARIO } from '../../cobro/horario';
import { useRecordatorio } from '../../cobro/useRecordatorio';
import type { DatosRecordatorio } from '../../cobro/whatsapp';
import { colores, espaciado, v2 } from '../../tema';
import { Aviso } from '../Aviso';
import { Boton } from '../Boton';
import { Texto } from '../Texto';
import { TextoV2 } from '../v2/TextoV2';

export const TEXTO_SIN_TELEFONO = 'Sin teléfono válido';
export const TEXTO_YA_ENVIADO = 'Hoy ya le enviaste un recordatorio a este inquilino';
export const TEXTO_YA_ABIERTO_HOY = 'Hoy ya abriste WhatsApp para este contrato.';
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
  const { escribir, motivo, bloqueado, fallo } = useRecordatorio({
    contratoId,
    telefono,
    datos: () => datos,
    ahora,
  });

  return (
    <View testID="recordatorio-whatsapp" style={estilos.contenedor}>
      {variante === 'v2' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: bloqueado }}
          disabled={bloqueado}
          onPress={() => void escribir()}
          hitSlop={6}
          style={[estilos.accionV2, bloqueado && estilos.apagada]}
        >
          <TextoV2 variante="accionFila">Recordar por WhatsApp</TextoV2>
          <TextoV2 variante="accionFila">→</TextoV2>
        </Pressable>
      ) : (
        <Boton
          titulo="Recordar por WhatsApp"
          variante="secundario"
          deshabilitado={bloqueado}
          onPress={() => void escribir()}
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
