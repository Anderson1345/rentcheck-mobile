import { useEffect, useState } from 'react';

import { TEXTO_FUERA_DE_HORARIO } from '../../cobro/horario';
import { Apoyo } from './Textos';

// Lo que comparten Cobrar y los cobros del asistente. Las reglas (horario, una vez al día, número válido) están en
// src/cobro/useRecordatorio.ts: aquí solo se dicen.
export const TEXTO_SIN_TELEFONO = 'Sin teléfono válido';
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
  return <Apoyo testID="nota-recordatorio">{TEXTO_NOTA_RECORDATORIO}</Apoyo>;
}

/** El texto de la ley, con el que cada pantalla explica por qué no se puede escribir fuera de horario. */
export function AvisoFueraDeHorario() {
  return <Apoyo>{TEXTO_FUERA_DE_HORARIO}</Apoyo>;
}
