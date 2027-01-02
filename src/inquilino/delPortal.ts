// Lo del portal que espera a quien vive en arriendo: el contrato por aceptar y la visita de hoy. Sin la dirección ni el
// celular: solo los dice la pantalla de la visita (R35).
import type { ConversacionBusca } from '../api/conversaciones';
import type { ContratoInquilinoDetalle } from '../api/inquilino';
import { vaHasta } from '../contratos/presentacion';
import { aQuien } from '../portal/cuidado';
import { rutaCharla } from '../portal/rutas';
import { visitasDeHoy } from '../portal/visitas';
import { formatearFechaLarga } from '../utilidades/fechas';
import type { PendienteInquilino } from './pendientes';

const dondeQueda = ({ anuncio: { titulo, barrio } }: ConversacionBusca) => [titulo, barrio].filter(Boolean).join(', ');

export function pendientesDelPortal(conversaciones: readonly ConversacionBusca[], ahora: Date): PendienteInquilino[] {
  const visitas = visitasDeHoy(conversaciones, ahora).map(({ conversacion: c, hora }): PendienteInquilino => {
    const titulo = `Hoy tienes una visita a las ${hora}`;
    const detalle = dondeQueda(c);
    return {
      clave: `visita-${c.id}`,
      dibujo: 'calendario',
      pagoId: null,
      titulo,
      detalle,
      ruta: rutaCharla('inquilino', c.id, 'visita'),
      escena: { escena: 'buscar', titulo, bajada: detalle, boton: 'Ver la visita' },
    };
  });
  const contratos = conversaciones
    .filter((c) => c.toca === 'ACEPTAR_CONTRATO')
    .map((c): PendienteInquilino => {
      const titulo = 'Tu contrato está listo';
      const detalle = `${dondeQueda(c)}. Léelo y di si lo aceptas`;
      const quien = aQuien(c.anuncio.arrienda);
      return {
        clave: `contrato-${c.id}`,
        dibujo: 'contrato',
        pagoId: null,
        titulo,
        detalle,
        ruta: rutaCharla('inquilino', c.id, 'contrato'),
        escena: {
          escena: 'decidir',
          titulo: quien === c.anuncio.arrienda ? `${quien} te hizo el contrato` : titulo,
          bajada: detalle,
          boton: 'Leerlo',
        },
      };
    });
  return [...visitas, ...contratos];
}

/** ¿Se va de este lugar? null: no. Hasta cuándo, solo si ya es seguro: una terminación sin aceptar todavía no cambia nada. */
export function seVa(contrato: ContratoInquilinoDetalle | undefined): { hasta: string | null } | null {
  // Solo uno en curso: un servidor de antes puede no mandar estos campos.
  if (contrato?.estado !== 'ACTIVO') return null;
  const terminacion = contrato.terminacion_anticipada as typeof contrato.terminacion_anticipada | undefined;
  const aviso = contrato.aviso_no_renovacion as typeof contrato.aviso_no_renovacion | undefined;
  if (terminacion?.estado === 'CONFIRMADA' || aviso?.estado === 'DADO') return { hasta: formatearFechaLarga(vaHasta(contrato)) };
  return terminacion?.estado === 'SOLICITADA' && terminacion.solicitada_por === 'INQUILINO' ? { hasta: null } : null;
}
