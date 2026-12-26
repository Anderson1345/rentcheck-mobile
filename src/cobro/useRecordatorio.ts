import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';

import { anotarAvisoCobro, type MedioAvisoCobro } from '../api/papeles';
import type { PanelArrendador } from '../api/panel';
import { claveAvisosCobro } from '../consultas/papeles';
import { hoyBogota } from '../utilidades/fechas';
import { fechaLimiteDeMora, motivoBloqueo } from './recordatorio';
import { guardarRecordatorio, leerRecordatorio, suscribirRecordatorios } from './registro';
import { type CuotaPorCobrar, type DatosRecordatorio, mensajeRecordatorio, numeroWhatsApp, urlWhatsApp } from './whatsapp';

/** Deja anotado que se abrió el mensaje o la llamada. No espera ni frena nada: si falla, se cobra igual. */
export function useAnotarAviso() {
  const cliente = useQueryClient();
  return (contratoId: string, medio: MedioAvisoCobro) =>
    void (async () => {
      try {
        await anotarAvisoCobro(contratoId, medio);
        await cliente.invalidateQueries({ queryKey: claveAvisosCobro(contratoId) });
      } catch {
        // Es solo un registro: no se le dice a la persona.
      }
    })();
}

export type Moroso = PanelArrendador['morosos'][number];

interface Opciones {
  contratoId: string;
  /** Teléfono del inquilino, tal como está guardado. */
  telefono: string | null | undefined;
  /** Lo que va en el mensaje; se arma al tocar, con el día de ese momento. */
  datos: (hoy: string) => DatosRecordatorio;
  ahora: Date;
  onAbriendo?: () => void;
  onNoAbrio?: () => void;
  /** Ya se abrió hoy desde otro teléfono, según el servidor. Este también lo recuerda por su cuenta. */
  abiertoHoy?: boolean;
}

/**
 * Las reglas de «escribir a quien debe», en un solo sitio para Cobrar, el contrato y el asistente: número
 * válido, horario de la Ley 2300, una vez al día por contrato (registro de cortesía en este teléfono) y sin
 * doble toque. Solo abre WhatsApp con el mensaje escrito: la persona termina el envío allá.
 */
export function useRecordatorio({ contratoId, telefono, datos, ahora, onAbriendo, onNoAbrio, abiertoHoy = false }: Opciones) {
  const anotar = useAnotarAviso();
  // undefined: todavía leyendo el registro del día; null: nunca.
  const [ultimo, setUltimo] = useState<string | null | undefined>(undefined);
  const [fallo, setFallo] = useState(false);
  const enCurso = useRef(false);

  useEffect(() => {
    let vigente = true;
    const leer = () =>
      void leerRecordatorio(contratoId).then((dia) => {
        if (vigente) setUltimo(dia);
      });
    leer();
    // Se pudo escribir desde otra pantalla que sigue abierta debajo (el chat y Cobrar).
    const baja = suscribirRecordatorios(leer);
    return () => {
      vigente = false;
      baja();
    };
  }, [contratoId]);

  const numero = numeroWhatsApp(telefono);
  const motivo = motivoBloqueo({ numero, yaEnviadoHoy: abiertoHoy || ultimo === hoyBogota(ahora), ahora });

  async function escribir() {
    if (enCurso.current || ultimo === undefined || numero === null) return;
    const instante = new Date();
    const hoy = hoyBogota(instante);
    // Se revisa otra vez al tocar: el horario o el día pudieron cambiar desde el último pintado.
    if (motivoBloqueo({ numero, yaEnviadoHoy: abiertoHoy || ultimo === hoy, ahora: instante }) !== null) return;
    const mensaje = mensajeRecordatorio(datos(hoy));
    enCurso.current = true;
    setFallo(false);
    onAbriendo?.();
    try {
      await Linking.openURL(urlWhatsApp(numero, mensaje));
      await guardarRecordatorio(contratoId, hoy);
      setUltimo(hoy);
      anotar(contratoId, 'WHATSAPP');
    } catch {
      onNoAbrio?.();
      setFallo(true);
    } finally {
      enCurso.current = false;
    }
  }

  return {
    escribir,
    /** El mensaje tal como quedaría ahora mismo, para mostrarlo antes de enviarlo. */
    mensaje: mensajeRecordatorio(datos(hoyBogota(ahora))),
    /** Por qué no se puede ahora; null si se puede. */
    motivo,
    /** El teléfono no sirve para WhatsApp. */
    sinNumero: numero === null,
    bloqueado: motivo !== null || ultimo === undefined,
    /** No se pudo abrir WhatsApp. */
    fallo,
    olvidarFallo: () => setFallo(false),
  };
}

/** El mismo hook con los datos de una fila del Panel. */
export function useRecordatorioMoroso(
  m: Moroso,
  {
    cuota = null,
    ...resto
  }: Pick<Opciones, 'ahora' | 'onAbriendo' | 'onNoAbrio' | 'abiertoHoy'> & { cuota?: CuotaPorCobrar | null },
) {
  return useRecordatorio({
    ...resto,
    contratoId: m.contrato_id,
    telefono: m.telefono,
    datos: (hoy) => ({
      nombreInquilino: m.inquilino?.nombre,
      lugar: `${m.unidad.nombre}, ${m.inmueble.direccion}`,
      cantidad: m.periodos,
      totalPendienteCentavos: m.monto_centavos,
      periodoMasAntiguo: m.periodo_mas_antiguo,
      fechaLimiteMasAntiguo: fechaLimiteDeMora(hoy, m.dias_mora),
      cuota,
    }),
  });
}
