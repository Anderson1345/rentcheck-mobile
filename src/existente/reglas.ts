// Lo que se escribe de un arriendo que ya existe, y lo que ayuda a escribirlo bien. El servidor decide; aquí solo se
// avisa antes. Dinero en centavos; fechas «AAAA-MM-DD».
import type { AcuerdoContrato, OrigenContrato, RegistrarExistente } from '../api/existente';
import type { TipoUnidad, UnidadInmueble } from '../api/inmuebles';
import { sumarMeses } from '../contratos/fechasContrato';
import { esPlantillaVivienda, plantillaParaUnidad } from '../contratos/plantilla';
import { mesDelPeriodo } from '../pagos/presentacion';

export interface DatosExistente {
  /** Una unidad que ya está en la app; manda si `lugar` es MIO. */
  unidadId: string | null;
  lugar: 'NUEVO' | 'MIO';
  lugarNombre: string;
  direccion: string;
  ciudad: string;
  tipo: TipoUnidad | null;
  /** Alguien que ya le arrienda o le arrendó. */
  inquilinoId: string | null;
  nombre: string;
  telefono: string;
  canonCentavos: number | null;
  diaPago: string;
  inicio: string;
  /** Vacía: no se sabe (solo en vivienda). */
  fin: string;
  acuerdo: AcuerdoContrato | null;
  /** Vacía: no ha subido, o no se sabe. */
  ultimoAumento: string;
  desde: DesdeCuando;
  /** Al tomar una invitación: el primer mes que anotó quien vive ahí. */
  primerAnotado?: string;
  debe: boolean;
  saldoCentavos: number | null;
}

/** `ANOTADO`: desde el primer mes de una invitación, que no es el día en que empezó el arriendo. */
export type DesdeCuando = 'ENTRANTE' | 'ESTE' | 'INICIO' | 'ANOTADO';
export type ErroresExistente = Partial<Record<keyof DatosExistente, string>>;

export const DATOS_VACIOS: DatosExistente = {
  unidadId: null,
  lugar: 'NUEVO',
  lugarNombre: '',
  direccion: '',
  ciudad: '',
  tipo: null,
  inquilinoId: null,
  nombre: '',
  telefono: '',
  canonCentavos: null,
  diaPago: '',
  inicio: '',
  fin: '',
  acuerdo: null,
  ultimoAumento: '',
  desde: 'ENTRANTE',
  debe: false,
  saldoCentavos: null,
};

/** ¿Es vivienda? Un lugar nuevo lo dice su tipo; uno que ya está, su uso. null si todavía no se sabe. */
export function esVivienda(
  d: Pick<DatosExistente, 'lugar' | 'tipo'>,
  unidad: Pick<UnidadInmueble, 'tipo' | 'uso_permitido'> | undefined,
): boolean | null {
  if (d.lugar === 'MIO') {
    return unidad ? esPlantillaVivienda(plantillaParaUnidad(unidad.tipo, unidad.uso_permitido)) : null;
  }
  return d.tipo === null ? null : d.tipo !== 'LOCAL' && d.tipo !== 'PARQUEADERO';
}

const primerDia = (fecha: string) => `${fecha.slice(0, 7)}-01`;

type Desde = Pick<DatosExistente, 'desde' | 'inicio' | 'primerAnotado'>;

/** El día 1 del primer mes que se lleva. Nunca antes de que empezara. */
export function cuentasDesde(d: Desde, hoy: string): string {
  if (d.desde === 'ANOTADO' && d.primerAnotado) {
    const primero = primerDia(d.inicio);
    return d.primerAnotado > primero ? d.primerAnotado : primero;
  }
  if (d.desde === 'INICIO' || d.desde === 'ANOTADO') return primerDia(d.inicio);
  return d.desde === 'ESTE' ? primerDia(hoy) : sumarMeses(primerDia(hoy), 1);
}

const numeroDeMes = (fecha: string) => Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7));

/** Cuántos meses van desde ese hasta el de hoy, los dos incluidos. */
export const mesesHastaHoy = (desde: string, hoy: string) =>
  Math.max(0, numeroDeMes(hoy) - numeroDeMes(desde) + 1);

export interface OpcionDesde {
  clave: DesdeCuando;
  titulo: string;
  detalle: string;
}

/** Si empezó este mes, «desde el inicio» y «desde este mes» son lo mismo. */
export function desdeElegido(d: Desde, hoy: string): DesdeCuando {
  if (d.desde !== 'INICIO' && d.desde !== 'ANOTADO') return d.desde;
  const primero = cuentasDesde(d, hoy);
  if (mesesHastaHoy(primero, hoy) <= 1) return 'ESTE';
  return primero === primerDia(d.inicio) ? 'INICIO' : 'ANOTADO';
}

export function opcionesDesde(inicio: string, hoy: string, primerAnotado?: string): OpcionDesde[] {
  const anotado = { desde: 'ANOTADO', inicio, primerAnotado } as const;
  const conAnotado = Boolean(primerAnotado) && desdeElegido(anotado, hoy) === 'ANOTADO';
  const mes = (desde: DesdeCuando) => mesDelPeriodo(cuentasDesde({ desde, inicio }, hoy));
  const meses = mesesHastaHoy(inicio, hoy);
  return [
    ...(conAnotado
      ? [
          {
            clave: 'ANOTADO' as const,
            titulo: `Desde ${mesDelPeriodo(cuentasDesde(anotado, hoy))} de ${cuentasDesde(anotado, hoy).slice(0, 4)}`,
            detalle: 'El primer mes que te compartieron',
          },
        ]
      : []),
    {
      clave: 'ENTRANTE',
      titulo: `Desde ${mes('ENTRANTE')}`,
      detalle: 'Lo más fácil: empiezas de cero',
    },
    { clave: 'ESTE', titulo: `Desde ${mes('ESTE')}`, detalle: 'Si quieres anotar este mes' },
    ...(meses > 1
      ? [
          {
            clave: 'INICIO' as const,
            titulo: `Desde ${mes('INICIO')} de ${inicio.slice(0, 4)}`,
            detalle: `Tendrías que anotar ${meses} meses`,
          },
        ]
      : []),
  ];
}

export const DIAS_DE_PAGO = ['1', '5', '10', '15', '20', '25', '30'] as const;
const LEE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function erroresExistente(
  paso: number,
  d: DatosExistente,
  { hoy, vivienda }: { hoy: string; vivienda: boolean | null },
): ErroresExistente {
  const e: ErroresExistente = {};
  const falta = (campo: keyof DatosExistente, mensaje: string) => {
    if (!String(d[campo] ?? '').trim()) e[campo] = mensaje;
  };
  if (paso === 0) {
    if (d.lugar === 'MIO') falta('unidadId', 'Escoge el lugar.');
    else {
      falta('lugarNombre', 'Escribe cómo le dices.');
      falta('direccion', 'Escribe la dirección.');
      falta('ciudad', 'Escribe la ciudad.');
      falta('tipo', 'Escoge qué es.');
    }
    if (!d.inquilinoId) {
      falta('nombre', 'Escribe el nombre.');
      falta('telefono', 'Escribe el celular.');
    }
  }
  if (paso === 1) {
    if (d.canonCentavos === null || d.canonCentavos < 1) e.canonCentavos = 'Escribe cuánto paga.';
    const dia = d.diaPago.trim();
    if (!/^\d+$/.test(dia) || Number(dia) < 1 || Number(dia) > 31) {
      e.diaPago = 'Escoge un día, del 1 al 31.';
    }
    if (!LEE_FECHA.test(d.inicio)) e.inicio = 'Escoge desde cuándo.';
    else if (d.inicio > hoy) e.inicio = 'Tiene que ser hoy o antes: el arriendo ya empezó.';
    if (d.fin) {
      if (d.fin <= hoy) e.fin = 'Tiene que ser después de hoy.';
    } else if (vivienda === false) {
      e.fin = 'En un local o un parqueadero hay que decir hasta cuándo va.';
    }
    if (d.ultimoAumento && (d.ultimoAumento < d.inicio || d.ultimoAumento > hoy)) {
      e.ultimoAumento = 'Va entre el día en que empezó y hoy.';
    }
    if (d.acuerdo === null) e.acuerdo = 'Escoge una de las dos.';
  }
  if (paso === 2 && d.debe && (d.saldoCentavos === null || d.saldoCentavos < 1)) {
    e.saldoCentavos = 'Escribe cuánto te debe, o marca que no.';
  }
  return e;
}

/** El primer paso con algo por corregir; null si se puede enviar. */
export function pasoConErrores(
  d: DatosExistente,
  contexto: { hoy: string; vivienda: boolean | null },
): number | null {
  const paso = [0, 1, 2].find((p) => Object.keys(erroresExistente(p, d, contexto)).length > 0);
  return paso ?? null;
}

/** Lo que se envía. Llamar solo sin errores. */
export function cuerpoExistente(d: DatosExistente, hoy: string): RegistrarExistente {
  return {
    ...(d.lugar === 'MIO'
      ? { unidad_id: d.unidadId ?? '' }
      : {
          lugar_nuevo: {
            nombre: d.lugarNombre.trim(),
            direccion: d.direccion.trim(),
            ciudad: d.ciudad.trim(),
            tipo: d.tipo as TipoUnidad,
          },
        }),
    ...(d.inquilinoId
      ? { inquilino_id: d.inquilinoId }
      : { inquilino_nuevo: { nombre: d.nombre.trim(), telefono: d.telefono.trim() } }),
    canon_centavos: d.canonCentavos ?? 0,
    dia_pago: Number(d.diaPago),
    fecha_inicio: d.inicio,
    ...(d.fin ? { fecha_fin: d.fin } : {}),
    acuerdo: d.acuerdo ?? 'DE_PALABRA',
    cuentas_desde: cuentasDesde(d, hoy),
    ...(d.debe && d.saldoCentavos ? { saldo_anterior_centavos: d.saldoCentavos } : {}),
    ...(d.ultimoAumento ? { ultimo_aumento: d.ultimoAumento } : {}),
  };
}

type PasoDeError = 0 | 1 | 2;

/** A qué paso volver con lo que respondió el servidor. */
export const PASO_DEL_CODIGO: Record<string, PasoDeError> = {
  LUGAR_REQUERIDO: 0,
  LUGAR_AMBIGUO: 0,
  INQUILINO_REQUERIDO: 0,
  INQUILINO_AMBIGUO: 0,
  TRASLAPE_DE_CONTRATOS: 0,
  FECHA_INICIO_FUTURA: 1,
  FECHA_FIN_PASADA: 1,
  FECHA_FIN_REQUERIDA: 1,
  ULTIMO_AUMENTO_INVALIDO: 1,
  CUENTAS_DESDE_INVALIDA: 2,
};

/** Un arriendo que ya existía: no tiene contrato ni otrosíes de RentCheck. Un servidor viejo no manda el origen. */
export const yaExistia = (c: { origen?: OrigenContrato | null }) => c.origen === 'YA_EXISTIA';

export const textoAcuerdo = (acuerdo: AcuerdoContrato | null | undefined): string | null =>
  acuerdo === 'DE_PALABRA' ? 'De palabra' : acuerdo === 'ESCRITO' ? 'Escrito' : null;
