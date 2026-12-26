// Recordatorio de cobro por WhatsApp (P1-A2): el número, el mensaje y el enlace wa.me. Funciones puras.
// El mensaje es amable, sin amenazas ni datos de terceros, y no lleva la referencia de pago (el arrendador
// no la recibe). Dinero en centavos formateado como siempre; fechas en el calendario de Bogotá.
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/**
 * El número para wa.me (solo dígitos, con el 57 de Colombia) o null si no se puede armar uno válido:
 * 10 dígitos que empiezan por 3 → se antepone 57; 12 dígitos que empiezan por 57 (con o sin "+") → tal cual.
 */
export function numeroWhatsApp(telefono: string | null | undefined): string | null {
  const digitos = (telefono ?? '').replace(/\D/g, '');
  if (digitos.length === 10 && digitos.startsWith('3')) return `57${digitos}`;
  if (digitos.length === 12 && digitos.startsWith('57')) return digitos;
  return null;
}

export function urlWhatsApp(numero: string, mensaje: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

export interface CuotaPorCobrar {
  numero: number;
  falta_centavos: number;
  vence: string;
}

export interface DatosRecordatorio {
  /** Nombre completo del contrato; solo se usa el primer nombre. Vacío o ausente: saludo sin nombre. */
  nombreInquilino: string | null | undefined;
  /** Dónde queda el arriendo, corto: "Apto 501, Los Almendros". */
  lugar: string;
  /** Períodos vencidos (en mora) del contrato. */
  cantidad: number;
  /** Lo que se debe en total, en centavos. */
  totalPendienteCentavos: number;
  /** Primer día del mes del período en mora más antiguo ("AAAA-MM-DD" o medianoche UTC). */
  periodoMasAntiguo: string;
  /** Fecha límite de ese período. */
  fechaLimiteMasAntiguo: string;
  /** Con un acuerdo de pago se habla de la cuota vencida, no del total. */
  cuota?: CuotaPorCobrar | null;
}

/** "2026-09-01" → "septiembre de 2026". */
function mesYAnio(periodo: string): string {
  const [anio, mes] = periodo.slice(0, 10).split('-');
  return `${MESES[Number(mes) - 1]} de ${anio}`;
}

export function mensajeRecordatorio(datos: DatosRecordatorio): string {
  const primerNombre = (datos.nombreInquilino ?? '').trim().split(/\s+/)[0] ?? '';
  const saludo = primerNombre === '' ? 'Hola' : `Hola ${primerNombre}`;
  const monto = centavosAPesosTexto(datos.totalPendienteCentavos);
  const venció = formatearFechaLarga(datos.fechaLimiteMasAntiguo);
  const mes = mesYAnio(datos.periodoMasAntiguo);
  const inicio = `${saludo}, te escribo por el arriendo de ${datos.lugar}.`;
  if (datos.cuota) {
    return `${inicio} Según mis registros, la cuota ${datos.cuota.numero} de nuestro acuerdo de pago (${centavosAPesosTexto(datos.cuota.falta_centavos)}) venció el ${formatearFechaLarga(datos.cuota.vence)}. ¿Me confirmas cuándo podrás pagarla? Si ya la pagaste, envíame el comprobante desde la app. ¡Gracias!`;
  }
  if (datos.cantidad > 1) {
    return `${inicio} Según mis registros, tienes ${datos.cantidad} períodos vencidos por un total de ${monto}; el más antiguo es el de ${mes}, que venció el ${venció}. ¿Me confirmas cuándo podrás ponerte al día? Si ya pagaste, envíame el comprobante desde la app. ¡Gracias!`;
  }
  return `${inicio} Según mis registros, el período de ${mes} (${monto}) venció el ${venció}. ¿Me confirmas cuándo podrás pagarlo? Si ya lo pagaste, envíame el comprobante desde la app. ¡Gracias!`;
}
