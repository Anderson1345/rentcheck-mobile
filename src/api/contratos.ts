// Excepción documentada: faltan esquemas en OpenAPI (B-57). El CUERPO de POST /contratos sale del DTO
// generado (tipos.gen.ts) y, desde B0.7-C, también la LISTA (GET /contratos = ContratoListaDto). El resto
// de las RESPUESTAS (detalle, documentos…) no tienen esquema y se escriben a mano según
// rentcheck-backend (contrato.service.ts), SOLO con los campos que usa la app.

import { api } from './cliente';
import type { TipoUnidad } from './inmuebles';
import type { TipoPlantilla } from '../contratos/plantilla';
import type { CuerpoCorregirContrato, CuerpoCorregirInquilino } from '../contratos/correccion';
import type { CuerpoCrearContrato } from '../contratos/cuerpo';
import type { ConServidorViejo } from './compatibilidad';
import type { components } from './tipos.gen';

export type EstadoContratoApi =
  'PROGRAMADO' | 'ACTIVO' | 'VENCIDO' | 'TERMINADO_ANTICIPADAMENTE' | 'CANCELADO';

/**
 * Elemento de GET /contratos: el tipo GENERADO (ContratoListaDto, B0.7-C) con un nombre corto. Trae todo
 * lo que usaba la app y además `estado_pago` (el guardado). Las fechas llegan como medianoche UTC.
 */
export type ContratoResumen = ConServidorViejo<
  components['schemas']['ContratoListaDto'],
  CamposDeArriendoExistente
>;
/** De dónde salió el contrato y, si ya existía, qué se dijo al registrarlo. */
type CamposDeArriendoExistente =
  | 'origen'
  | 'acuerdo'
  | 'cuentas_desde'
  | 'saldo_anterior_centavos'
  | 'termino_meses'
  | 'ultimo_aumento_previo';
/** Estado de pago guardado del contrato (AL_DIA, EN_MORA o PENDIENTE). */
export type EstadoPagoContratoApi = components['schemas']['EstadoPagoContrato'];

export type TipoDocumentoContrato = components['schemas']['TipoDocumentoContrato'];
export type RolContrato = 'ARRENDADOR' | 'INQUILINO';

export interface IncrementoIpc {
  id: string;
  fecha_aplicacion: string;
  canon_anterior_centavos: number;
  canon_nuevo_centavos: number;
  /** Decimal de Prisma: llega como texto. */
  porcentaje_ipc_aplicado: string | number;
}

/** Resumen del aviso (resumenAvisoNoRenovacion del backend). Los dos booleanos mandan sobre cualquier cálculo. */
export interface ResumenAviso {
  estado: 'NINGUNO' | 'DADO';
  dado_por: RolContrato | null;
  dado_en: string | null;
  motivo: string | null;
  puede_dar?: boolean;
  puede_cancelar?: boolean;
}

/** resumenTerminacion del backend. Los booleanos mandan: no existe puede_solicitar. */
export interface ResumenTerminacionContrato {
  estado: 'NINGUNA' | 'SOLICITADA' | 'CONFIRMADA';
  solicitada_por: RolContrato | null;
  solicitada_en: string | null;
  motivo: string | null;
  fecha_efectiva: string | null;
  confirmada_por?: RolContrato | null;
  confirmada_en?: string | null;
  puede_confirmar?: boolean;
  puede_cancelar?: boolean;
}

/** GET /contratos/:id/documentos. `url_firmada` es temporal: nunca se guarda ni se registra. */
export interface DocumentoContrato {
  id: string;
  tipo: TipoDocumentoContrato;
  version: number;
  generado_en: string;
  hash_sha256: string | null;
  url_firmada: string | null;
}

/** GET /contratos/:id y respuesta 201 de POST /contratos. El código de acceso es un dato sensible. */
export interface ContratoDetalle {
  id: string;
  estado: EstadoContratoApi;
  fecha_inicio: string;
  fecha_fin: string;
  canon_centavos: number;
  tipo_plantilla: TipoPlantilla;
  vinculado: boolean;
  /** Estado de pago guardado (el detalle lo trae con todas las columnas del contrato). */
  estado_pago?: EstadoPagoContratoApi;
  dia_pago?: number;
  forma_pago?: string;
  /** Para el arrendador llega con valor; se tolera null (regla 11 del Contexto aplica al inquilino). */
  datos_recaudo?: string | null;
  deposito_centavos?: number | null;
  datos_fiador_o_poliza?: string | null;
  condicionesParticularesTexto?: string | null;
  inquilino: {
    id: string;
    nombre: string;
    cedula?: string | null;
    telefono?: string;
    /** Solo si el servidor lo envía (la copia del contrato no lo trae hoy). */
    correo?: string | null;
  };
  /** La unidad completa; la app usa estos campos (inmueble_id para leer la dirección de la caché). */
  unidad: {
    id: string;
    nombre: string;
    tipo: TipoUnidad;
    inmueble_id?: string;
    /** URL firmada; no se guarda. */
    foto_principal_url?: string | null;
  };
  codigo_acceso: { codigo: string; expira_en: string } | null;
  incrementos_ipc?: IncrementoIpc[];
  aviso_no_renovacion?: ResumenAviso;
  terminacion_anticipada?: ResumenTerminacionContrato;
  /** Un arriendo que ya existía no tiene contrato de RentCheck. Un servidor viejo no manda estos campos. */
  origen?: ContratoResumen['origen'];
  acuerdo?: ContratoResumen['acuerdo'];
  cuentas_desde?: string | null;
  saldo_anterior_centavos?: number | null;
}

/** GET /inquilinos: datos que escribió el arrendador. */
export interface InquilinoFicha {
  id: string;
  nombre: string;
  /** null si nadie la ha dicho todavía (un arriendo que ya existía). */
  cedula: string | null;
  telefono: string;
  correo: string | null;
  vinculado: boolean;
  creado_en: string;
}

/** El servidor genera el PDF antes de responder: puede tardar. */
export const TIMEOUT_CREAR_CONTRATO_MS = 60_000;

/** Sin Idempotency-Key (B-60): la protección es el botón bloqueado y la recuperación con GET /contratos. */
export const crearContrato = (cuerpo: CuerpoCrearContrato) =>
  api.post<ContratoDetalle>('/contratos', cuerpo, { tiempo: TIMEOUT_CREAR_CONTRATO_MS });

export const listarContratos = () => api.get<ContratoResumen[]>('/contratos');

export const obtenerContrato = (id: string) =>
  api.get<ContratoDetalle>(`/contratos/${encodeURIComponent(id)}`);

export const listarInquilinos = () => api.get<InquilinoFicha[]>('/inquilinos');

export const listarDocumentos = (id: string) =>
  api.get<DocumentoContrato[]>(`/contratos/${encodeURIComponent(id)}/documentos`);

/** El código anterior deja de servir. 404 si el contrato es ajeno o no tiene código. */
export const regenerarCodigo = (id: string) =>
  api.post<{ codigo: string; expira_en: string }>(
    `/contratos/${encodeURIComponent(id)}/regenerar-codigo`,
  );

// ---- Estado de cuenta (camelCase: así lo responde el backend) y acciones (E5-B) ----

export type EstadoPeriodoApi = 'PAGADO' | 'EN_REVISION' | 'PENDIENTE' | 'VENCIDO' | 'PARCIAL';

export interface PeriodoCuenta {
  /** Primer día del mes que cubre (medianoche UTC = día calendario). */
  periodo: string;
  fechaLimite: string;
  canonVigenteCentavos: number;
  estado: EstadoPeriodoApi;
  montoAprobadoCentavos: number;
  // Lo de la etapa 4: falta con un servidor viejo (ver `pagos/cuenta.ts`).
  /** Lo que se acordó descontar de ese mes por un arreglo. */
  descuentoCentavos?: number;
  /** El canon menos el descuento: lo que de verdad toca pagar por el mes. */
  aPagarCentavos?: number;
  /** Lo cubre un acuerdo de pago vigente. */
  en_acuerdo?: boolean;
  /** Si está en mora lo dice esto, no `estado`: un mes en acuerdo sigue `VENCIDO`. */
  en_mora?: boolean;
  desacuerdo_abierto?: boolean;
  /**
   * Referencia de pago del período, "REF-XXXXX-XXXXX" (P1-B1). Solo la trae el estado de cuenta del
   * INQUILINO; el del arrendador no la incluye.
   */
  referencia?: string;
}

export interface EstadoCuenta {
  estadoPago: 'al_dia' | 'en_mora' | 'pendiente';
  periodos: PeriodoCuenta[];
  /** Lo que se debía antes de llevar las cuentas aquí; null si no hay. Falta con un servidor viejo. */
  saldo_anterior?: components['schemas']['SaldoAnteriorDto'] | null;
  // Lo de la etapa 4. Falta con un servidor viejo.
  /** Partes de un arreglo que quien vive ahí aceptó pagar. No son de ningún mes. */
  otros_cobros?: OtroCobro[];
  descuentos_por_venir?: components['schemas']['DescuentoDeMesDto'][];
  acuerdo_vigente?: AcuerdoVigente | null;
  saldo_a_favor_centavos?: number;
}

/** Lo perdonado llegó con el portal. */
export type OtroCobro = ConServidorViejo<components['schemas']['OtroCobroDto'], 'perdonado'>;
export type AcuerdoVigente = components['schemas']['AcuerdoVigenteDto'];
export type CuotaConEstado = components['schemas']['CuotaConEstadoDto'];

export const obtenerEstadoCuenta = (id: string) =>
  api.get<EstadoCuenta>(`/contratos/${encodeURIComponent(id)}/estado-cuenta`);

/** Fila IncrementoIPC que devuelve el servidor al aplicar el incremento. */
export interface IncrementoAplicado {
  id: string;
  fecha_aplicacion: string;
  canon_anterior_centavos: number;
  canon_nuevo_centavos: number;
  porcentaje_ipc_aplicado: string | number;
}

/** Fila Prorroga que devuelve el servidor al prorrogar. */
export interface ProrrogaAplicada {
  id: string;
  fecha_aplicacion: string;
  fecha_fin_anterior: string;
  fecha_fin_nueva: string;
  meses: number;
  tipo: 'MANUAL' | 'AUTOMATICA';
}

/**
 * Sin porcentaje, el servidor usa el IPC del año anterior. Genera el otrosí (PDF) antes de responder:
 * mismo tiempo de espera largo que crear un contrato. Sin Idempotency-Key. La respuesta NO tiene la
 * forma de ContratoDetalle: después hay que volver a pedir el detalle. `confirmarSuperaTope` solo va cuando
 * la persona aceptó el aviso de CANON_SUPERA_TOPE_LEGAL.
 */
export const aplicarIncremento = (id: string, porcentaje?: number, confirmarSuperaTope = false) =>
  api.post<{ incremento_ipc: IncrementoAplicado }>(
    `/contratos/${encodeURIComponent(id)}/aplicar-incremento`,
    porcentaje === undefined && !confirmarSuperaTope
      ? undefined
      : {
          ...(porcentaje === undefined ? {} : { porcentaje }),
          ...(confirmarSuperaTope ? { confirmar_supera_tope: true } : {}),
        },
    { tiempo: TIMEOUT_CREAR_CONTRATO_MS },
  );

/** Sin meses, el término inicial del contrato. También genera un otrosí. */
export const prorrogar = (id: string, meses?: number) =>
  api.post<{ prorroga: ProrrogaAplicada }>(
    `/contratos/${encodeURIComponent(id)}/prorrogar`,
    meses === undefined ? undefined : { meses },
    { tiempo: TIMEOUT_CREAR_CONTRATO_MS },
  );

/** Vista previa del incremento (B-90): lo que pasaría al aplicarlo, sin guardar nada. */
export type VistaPreviaIncremento = components['schemas']['VistaPreviaIncrementoDto'];
/** Vista previa de la prórroga (B-90). */
export type VistaPreviaProrroga = components['schemas']['VistaPreviaProrrogaDto'];

/**
 * Mismas reglas y mismos errores que el POST (CONTRATO_NO_ACTIVO, INCREMENTO_ANTES_DE_12_MESES,
 * IPC_NO_CONFIGURADO, PORCENTAJE_SUPERIOR_AL_IPC…). Sin porcentaje, el IPC del año anterior.
 */
export const obtenerVistaPreviaIncremento = (id: string, porcentaje?: number) =>
  api.get<VistaPreviaIncremento>(
    `/contratos/${encodeURIComponent(id)}/incremento/vista-previa${
      porcentaje === undefined ? '' : `?porcentaje=${porcentaje}`
    }`,
  );

export type VistaPreviaPrimerCobro = components['schemas']['VistaPreviaPrimerCobroDto'];

/** Lo que el servidor necesita para decir cuál sería el primer cobro de un contrato sin crear. */
export interface DatosPrimerCobro {
  /** "AAAA-MM-DD". */
  fechaInicio: string;
  fechaFin: string;
  diaPago: number;
  canonCentavos: number;
}

export const obtenerVistaPreviaPrimerCobro = (d: DatosPrimerCobro) =>
  api.get<VistaPreviaPrimerCobro>(
    `/contratos/vista-previa-primer-cobro?fecha_inicio=${d.fechaInicio}&fecha_fin=${d.fechaFin}&dia_pago=${d.diaPago}&canon_centavos=${d.canonCentavos}`,
  );

/** Sin meses, el término inicial del contrato. Errores como los del POST (PRORROGA_FUERA_DE_VENTANA…). */
export const obtenerVistaPreviaProrroga = (id: string, meses?: number) =>
  api.get<VistaPreviaProrroga>(
    `/contratos/${encodeURIComponent(id)}/prorroga/vista-previa${
      meses === undefined ? '' : `?meses=${meses}`
    }`,
  );

export const darAvisoNoRenovacion = (id: string, motivo?: string) => {
  const texto = motivo?.trim();
  return api.post<unknown>(
    `/contratos/${encodeURIComponent(id)}/aviso-no-renovacion`,
    texto ? { motivo: texto } : undefined,
  );
};

export const cancelarAvisoNoRenovacion = (id: string) =>
  api.post<unknown>(`/contratos/${encodeURIComponent(id)}/cancelar-aviso-no-renovacion`);

/** No borra nada: el contrato queda CANCELADO. */
export const cancelarProgramado = (id: string) =>
  api.post<unknown>(`/contratos/${encodeURIComponent(id)}/cancelar-programado`);

// ---- Terminación anticipada, correcciones y documentos (E5-C) ----

/** El motivo es obligatorio (≤1000); la fecha efectiva va "AAAA-MM-DD". */
export const solicitarTerminacion = (id: string, motivo: string, fechaEfectiva: string) =>
  api.post<unknown>(`/contratos/${encodeURIComponent(id)}/solicitar-terminacion-anticipada`, {
    motivo: motivo.trim(),
    fecha_efectiva: fechaEfectiva,
  });

/** IRREVERSIBLE; solo la contraparte de quien solicitó. */
export const confirmarTerminacion = (id: string) =>
  api.post<unknown>(`/contratos/${encodeURIComponent(id)}/confirmar-terminacion-anticipada`);

export const cancelarTerminacion = (id: string) =>
  api.post<unknown>(`/contratos/${encodeURIComponent(id)}/cancelar-terminacion-anticipada`);

export interface DocumentoCorregido {
  id: string;
  tipo: TipoDocumentoContrato;
  version: number;
}

/** Respuesta de los PATCH: el contrato más `documento` (null si el PDF falló) y, si cambió la cédula, el código nuevo. */
export interface RespuestaCorreccion {
  documento: DocumentoCorregido | null;
  codigo_acceso?: { codigo: string; expira_en: string };
}

/** Sin cambios reales responde 200 sin versión nueva; es seguro reintentar. */
export const corregirContrato = (id: string, cuerpo: CuerpoCorregirContrato) =>
  api.patch<RespuestaCorreccion>(`/contratos/${encodeURIComponent(id)}`, cuerpo);

export const corregirInquilino = (id: string, cuerpo: CuerpoCorregirInquilino) =>
  api.patch<RespuestaCorreccion>(`/contratos/${encodeURIComponent(id)}/inquilino`, cuerpo);

/** Idempotente: genera solo lo que falta. 500 DOCUMENTO_NO_GENERADO si alguno falla. */
export const regenerarDocumentos = (id: string) =>
  api.post<{ generados: { tipo: TipoDocumentoContrato; version: number }[]; ya_existian: number }>(
    `/contratos/${encodeURIComponent(id)}/documentos/regenerar`,
  );
