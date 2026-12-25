// La historia y el cierre de un mes, en palabras. Qué pasó lo dice el servidor; aquí va quién, el dibujo y a dónde lleva.
import type { Href } from 'expo-router';

import type { CierreMes, EntradaHistoria, GrupoHistoria, TipoEntradaHistoria } from '../api/historia';
import type { Rol, ServicioAlDia } from '../api/servicios';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import { plural } from '../panel/presentacion';
import { textoServicio, valorDeServicio } from '../servicios/textos';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

export type FiltroHistoria = GrupoHistoria | 'TODO';
const FILTRO: Record<FiltroHistoria, string> = {
  TODO: 'Todo',
  PAGOS: 'Pagos',
  ARREGLOS: 'Arreglos',
  CONTRATO: 'Contrato',
  SERVICIOS: 'Servicios',
};
export const FILTROS_HISTORIA = (Object.keys(FILTRO) as FiltroHistoria[]).map((clave) => ({
  clave,
  etiqueta: FILTRO[clave],
}));

// ---- Las entradas ----

type Destino =
  | 'PAGO'
  | 'CUENTA'
  | 'SALDO'
  | 'CIERRE'
  | 'PAZ'
  | 'ENLACES'
  | 'ARREGLO'
  | 'CONTRATO'
  | 'FOTOS'
  | 'FICHA'
  | 'SERVICIOS'
  | 'SERVICIO'
  | 'REGLA'
  | 'PARTE'
  | null;

const ENTRADA: Record<TipoEntradaHistoria, readonly [NombreDibujo, Destino]> = {
  PAGOS_A_TIEMPO: ['calendario_ok', 'CUENTA'],
  PAGO_REPORTADO: ['recibosolo', 'PAGO'],
  PAGO_REEMPLAZADO: ['recibosolo', 'PAGO'],
  PAGO_APROBADO: ['recibo', 'PAGO'],
  PAGO_NO_APROBADO: ['recibosolo', 'PAGO'],
  PAGO_ANOTADO: ['billetes', 'PAGO'],
  PAGO_RESPONDIDO: ['billetes', 'PAGO'],
  PAGO_ANULADO: ['alerta', 'PAGO'],
  RECIBO_EMITIDO: ['recibo', 'PAGO'],
  PAZ_Y_SALVO_EMITIDO: ['medalla', 'PAZ'],
  // Sin pago, el desacuerdo es del saldo de antes.
  DESACUERDO_ABIERTO: ['balanza', 'SALDO'],
  DESACUERDO_VERSION_AGREGADA: ['balanza', 'SALDO'],
  DESACUERDO_RESUELTO: ['balanza', 'SALDO'],
  SALDO_ANTERIOR_CORREGIDO: ['carpeta', 'SALDO'],
  CIERRE_ACEPTADO: ['calendario_ok', 'CIERRE'],
  ENLACE_CREADO: ['enlace', 'ENLACES'],
  ENLACE_ANULADO: ['enlace', 'ENLACES'],
  ARREGLO_PEDIDO: ['herramientas', 'ARREGLO'],
  ARREGLO_CAMBIO_ESTADO: ['herramientas', 'ARREGLO'],
  CONTRATO_CREADO: ['contrato', 'CONTRATO'],
  CONTRATO_VINCULADO: ['celular', 'CONTRATO'],
  CONTRATO_CORREGIDO: ['contrato', 'CONTRATO'],
  CONTRATO_ACTIVADO: ['llave', 'CONTRATO'],
  CONTRATO_VENCIDO: ['bandera', 'CONTRATO'],
  CONTRATO_CANCELADO: ['calendario_x', 'CONTRATO'],
  CONTRATO_TERMINADO: ['bandera', 'CONTRATO'],
  CONTRATO_APORTADO: ['carpeta', 'CONTRATO'],
  INCREMENTO_APLICADO: ['grafica', 'CONTRATO'],
  PRORROGA_APLICADA: ['calendario_ok', 'CONTRATO'],
  AVISO_NO_RENOVACION_DADO: ['sobre', 'CONTRATO'],
  AVISO_NO_RENOVACION_CANCELADO: ['sobre', 'CONTRATO'],
  TERMINACION_SOLICITADA: ['caja', 'CONTRATO'],
  TERMINACION_CONFIRMADA: ['caja', 'CONTRATO'],
  TERMINACION_CANCELADA: ['caja', 'CONTRATO'],
  FOTO_INVENTARIO_AGREGADA: ['camara', 'FOTOS'],
  CODIGO_ACCESO_REGENERADO: ['llave', 'CONTRATO'],
  CUENTA_CERRADA: ['cedula', null],
  FICHA_CAMBIADA: ['regla', 'FICHA'],
  FOTO_FICHA_AGREGADA: ['camara', 'FICHA'],
  FOTO_FICHA_CAMBIADA: ['camara', 'FICHA'],
  FOTO_FICHA_RETIRADA: ['camara', 'FICHA'],
  SERVICIO_CONFIGURADO: ['contador', 'SERVICIOS'],
  FACTURA_SUBIDA: ['factura', 'SERVICIO'],
  FACTURA_PAGO_ANOTADO: ['factura', 'SERVICIO'],
  FACTURA_PAGO_CONFIRMADO: ['factura', 'SERVICIO'],
  FACTURA_ANULADA: ['factura', 'SERVICIO'],
  FACTURA_VALOR_CORREGIDO: ['factura', 'SERVICIO'],
  REGLA_REPARTO_CAMBIADA: ['regla', 'REGLA'],
  PARTE_ENVIADA: ['monedas', 'PARTE'],
  PARTE_DADA: ['monedas', 'PARTE'],
  PARTE_RECIBIDA: ['monedas', 'PARTE'],
  PARTE_NO_RECIBIDA: ['monedas', 'PARTE'],
  PARTE_RECLAMADA: ['chat', 'PARTE'],
  RECLAMO_RESUELTO: ['chat', 'PARTE'],
};

/** Uno que esta versión no conoce se cuenta igual: el texto es del servidor. */
export const dibujoDeEntrada = (tipo: TipoEntradaHistoria): NombreDibujo =>
  ENTRADA[tipo]?.[0] ?? 'cuaderno';

export const SIN_REGISTRO = 'No hay registro de quién lo hizo';

/** Quién y por dónde. Lo que no se sabe se dice; lo que son varios meses no tiene un solo quién. */
export function quienLoHizo(e: EntradaHistoria, rol: Rol, otra: string): string | null {
  if (e.tipo === 'PAGOS_A_TIEMPO') return null;
  if (e.reconstruido) return SIN_REGISTRO;
  if (e.actor === null) return null;
  if (e.actor === 'SISTEMA') return 'Quedó solo, por la fecha o por RentCheck';
  const quien = (e.actor === 'ARRENDADOR') === (rol === 'arrendador') ? 'Tú' : otra;
  return e.medio === 'ENLACE' ? `${quien}, desde un enlace` : quien;
}

const texto = (datos: EntradaHistoria['despues'], campo: string): string | null => {
  const valor = datos?.[campo];
  return typeof valor === 'string' && valor !== '' ? valor : null;
};

/** La pantalla de esa cosa, si existe para ese rol y se sabe cuál es. */
export function destinoDeEntrada(
  e: EntradaHistoria,
  {
    rol,
    contratoId,
    inmuebleId,
    unidadId,
  }: { rol: Rol; contratoId: string; inmuebleId: string | null; unidadId: string },
): Href | null {
  const suyo = rol === 'arrendador';
  const ruta = (pathname: string, params: Record<string, string> = {}) =>
    ({ pathname, params }) as unknown as Href;
  const contrato = (pantalla = '', params: Record<string, string> = {}) =>
    ruta(`/${suyo ? 'contrato' : 'mi-contrato'}/[id]${pantalla}`, { id: contratoId, ...params });
  if (e.pago_id) {
    return suyo
      ? ruta('/pago/[id]', { id: e.pago_id })
      : ruta('/enviado/[id]', { id: e.pago_id, contratoId });
  }
  if (e.solicitud_id) {
    return ruta(suyo ? '/mantenimiento/[id]' : '/solicitud/[id]', { id: e.solicitud_id });
  }
  const mes = texto(e.despues, 'mes');
  const servicio = texto(e.despues, 'servicio');
  const factura = texto(e.despues, 'factura');
  switch (ENTRADA[e.tipo]?.[1]) {
    case 'CUENTA':
      return contrato('/estado-cuenta');
    case 'SALDO':
      return contrato('/saldo');
    case 'CIERRE':
      return mes ? contrato('/cierre', { mes }) : null;
    case 'PAZ':
      return contrato('/paz-y-salvo');
    case 'ENLACES':
      return suyo ? ruta('/enlaces') : null;
    case 'CONTRATO':
      return contrato();
    case 'FOTOS':
      return contrato(suyo ? '/inventario' : '/fotos');
    case 'FICHA':
      return suyo && inmuebleId
        ? ruta('/inmueble/[id]/unidad/[unidadId]/ficha', { id: inmuebleId, unidadId })
        : null;
    case 'SERVICIOS':
      return suyo && inmuebleId
        ? ruta('/inmueble/[id]/unidad/[unidadId]/servicios', { id: inmuebleId, unidadId })
        : contrato('/al-dia');
    case 'SERVICIO':
      return mes && servicio ? contrato('/servicio', { servicio, mes }) : null;
    case 'REGLA':
      if (!suyo) return contrato('/partes');
      return inmuebleId && servicio ? ruta('/inmueble/[id]/regla', { id: inmuebleId, servicio }) : null;
    case 'PARTE':
      if (!factura) return null;
      return suyo
        ? ruta('/recibo-compartido/[id]/parte', { id: factura, contratoId })
        : contrato('/parte', { facturaId: factura });
    default:
      return null;
  }
}

// ---- El cierre de un mes ----

function detalleDelArriendo({ arriendo, pagos }: CierreMes): string {
  switch (arriendo.estado) {
    case 'PAGADO': {
      const ultimo = pagos.filter((p) => p.estado === 'APROBADO').at(-1);
      if (!ultimo) return 'Pagado';
      return `Pagado el ${formatearFechaLarga(ultimo.fecha)}${ultimo.recibo === null ? '' : `, recibo ${ultimo.recibo}`}`;
    }
    case 'POR_CONFIRMAR':
      return 'Falta confirmarlo';
    case 'FALTA':
      return arriendo.pagado_centavos > 0
        ? `Van ${centavosAPesosTexto(arriendo.pagado_centavos)}`
        : 'Sin pagar';
    case 'NO_LE_TOCA':
      return 'Ese mes no se cobraba';
    default:
      return 'Por verificar';
  }
}

function detalleDelServicio(s: ServicioAlDia): string {
  switch (s.estado) {
    case 'PAGADO':
      return s.con_comprobante ? 'Pagado, con comprobante' : 'Pagado';
    case 'POR_CONFIRMAR':
      return 'Falta confirmarlo';
    case 'FALTA':
      return 'Sin pagar';
    case 'SIN_RECIBO':
      return 'Nadie subió el recibo';
    case 'NO_LE_TOCA':
      return s.modo === 'VA_EN_EL_ARRIENDO' ? 'Va en el arriendo' : 'No tocaba';
    default:
      return 'Por verificar';
  }
}

export interface RenglonDelMes {
  clave: string;
  dibujo: NombreDibujo;
  nombre: string;
  detalle: string;
  valor?: string;
}

export function renglonesDelCierre(cierre: CierreMes): RenglonDelMes[] {
  const { arriendo, arreglos, desacuerdos } = cierre;
  const sinResolver = arreglos.filter((a) => a.estado !== 'RESUELTO').length;
  const abiertos = desacuerdos.filter((d) => d.abierto).length;
  return [
    {
      clave: 'ARRIENDO',
      dibujo: 'billetes',
      nombre: 'Arriendo',
      detalle: detalleDelArriendo(cierre),
      valor: arriendo.valor_centavos === null ? undefined : centavosAPesosTexto(arriendo.valor_centavos),
    },
    ...cierre.servicios
      .filter((s) => s.modo !== 'NO_HAY')
      .map((s) => {
        const { nombre, dibujo } = textoServicio(s.servicio);
        return {
          clave: s.servicio,
          dibujo,
          nombre,
          detalle: detalleDelServicio(s),
          valor: s.valor_centavos === null ? undefined : (valorDeServicio(s) ?? undefined),
        };
      }),
    {
      clave: 'ARREGLOS',
      dibujo: 'grifo',
      nombre: 'Arreglos',
      detalle:
        arreglos.length === 0
          ? 'Ese mes no se pidió ninguno'
          : sinResolver === 0
            ? 'Quedaron resueltos'
            : `${sinResolver} sin resolver al terminar el mes`,
      valor: arreglos.length === 0 ? 'Ninguno' : String(arreglos.length),
    },
    ...(desacuerdos.length > 0
      ? [
          {
            clave: 'DESACUERDOS',
            dibujo: 'balanza' as const,
            nombre: 'Lo que no coincidía',
            detalle:
              abiertos === 0
                ? 'Ya se aclaró'
                : `${abiertos} ${plural(abiertos, 'sigue', 'siguen')} sin aclarar`,
            valor: String(desacuerdos.length),
          },
        ]
      : []),
  ];
}

/** Solo si todo lo que tocaba está pagado y nada quedó por aclarar. */
export const todoPagado = ({ arriendo, servicios, desacuerdos }: CierreMes): boolean =>
  arriendo.estado === 'PAGADO' &&
  servicios.every((s) => s.estado === 'PAGADO' || s.estado === 'NO_LE_TOCA') &&
  desacuerdos.every((d) => !d.abierto);

export function textoConforme(
  { estado, aceptado_en }: CierreMes['conformes']['arrendador'],
  mio: boolean,
): string {
  const dia = aceptado_en ? formatearFechaLarga(aceptado_en) : null;
  switch (estado) {
    case 'VIGENTE':
      return ['De acuerdo', dia].filter(Boolean).join(', ');
    case 'CAMBIO':
      return `${mio ? 'Estuviste' : 'Estuvo'} de acuerdo${dia ? ` el ${dia}` : ''}, pero después algo cambió`;
    case 'SIN_RESPONDER':
      return mio ? 'Falta tu respuesta' : 'Falta que responda';
    default:
      return 'Por verificar';
  }
}

export const esCierre = (x: unknown): x is CierreMes => {
  const cierre = x as Partial<CierreMes> | null | undefined;
  return !!cierre?.arriendo && !!cierre.conformes && Array.isArray(cierre.servicios) && Array.isArray(cierre.arreglos);
};
