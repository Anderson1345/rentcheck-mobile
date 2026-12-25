// El contrato que se está armando, en cláusulas: lo mismo que se manda al crearlo.
import type { Inmueble, UnidadInmueble } from '../../../api/inmuebles';
import type { BorradorContrato } from '../../../contratos/esquemas';
import { esPlantillaVivienda } from '../../../contratos/plantilla';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { PASO_NUEVO } from './pasos';

export type ClaveClausula =
  | 'unidad'
  | 'inquilino'
  | 'arriendo'
  | 'fechas'
  | 'pago'
  | 'respaldo'
  | 'reglas';

export interface ClausulaNueva {
  clave: ClaveClausula;
  nombre: string;
  texto: string;
  /** El paso donde se cambia. */
  paso: number;
}

/** Termina en punto, sin repetirlo. */
const frase = (texto: string) => (/[.!?]$/.test(texto) ? texto : `${texto}.`);
const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
const fecha = (texto: string) => (texto ? formatearFechaLarga(texto) : '');

export function clausulasNuevas({
  valores: v,
  inmueble,
  unidad,
  inquilino,
}: {
  valores: BorradorContrato;
  inmueble: Inmueble | undefined;
  unidad: UnidadInmueble | undefined;
  inquilino: { nombre: string; cedula: string; telefono: string };
}): ClausulaNueva[] {
  const canon = v.canonCentavos === null ? '' : centavosAPesosTexto(v.canonCentavos);
  const conDeposito = v.plantilla !== null && !esPlantillaVivienda(v.plantilla) && v.depositoCentavos;
  const respaldo = v.datosFiador.trim();
  const reglas = v.condiciones.trim();
  return [
    {
      clave: 'unidad',
      nombre: 'Inmueble',
      texto: frase([unidad?.nombre, inmueble?.direccion, inmueble?.ciudad].filter(Boolean).join(', ')),
      paso: PASO_NUEVO.UNIDAD,
    },
    {
      clave: 'inquilino',
      nombre: 'Arrendatario',
      texto: `${inquilino.nombre}, ${inquilino.cedula ? `con cédula ${inquilino.cedula}` : 'sin cédula'} y celular ${inquilino.telefono}.`,
      paso: PASO_NUEVO.INQUILINO,
    },
    {
      clave: 'arriendo',
      nombre: 'Arriendo',
      texto: `${canon} cada mes. ${conDeposito ? `Depósito de ${centavosAPesosTexto(conDeposito)}.` : 'Sin depósito.'}`,
      paso: PASO_NUEVO.ARRIENDO,
    },
    {
      clave: 'fechas',
      nombre: 'Fechas',
      texto: `Del ${fecha(v.fechaInicio)} al ${fecha(v.fechaFin)}. Paga el día ${v.diaPago} de cada mes.`,
      paso: PASO_NUEVO.FECHAS,
    },
    {
      clave: 'pago',
      nombre: 'Cómo paga',
      texto: `${frase(v.formaPago)} ${frase(v.datosRecaudo.trim())}`,
      paso: PASO_NUEVO.PAGA,
    },
    {
      clave: 'respaldo',
      nombre: 'Respaldo',
      texto: respaldo ? frase(conMayuscula(respaldo)) : 'Sin codeudor, fiador ni póliza.',
      paso: PASO_NUEVO.RESPALDO,
    },
    {
      clave: 'reglas',
      nombre: 'Reglas',
      texto: reglas ? frase(reglas) : 'Las normales de la plantilla.',
      paso: PASO_NUEVO.REGLAS,
    },
  ];
}
