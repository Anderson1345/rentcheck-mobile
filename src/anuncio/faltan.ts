// Lo que falta para publicar: qué figura lleva, a qué campo va y qué se sabe ya. Qué falta lo dice solo el servidor.
import type { Href } from 'expo-router';

import type { AnuncioDeUnidad, FaltaParaPublicar } from '../api/anuncios';
import type { UsoPermitido } from '../api/inmuebles';
import type { AnuncioPublico } from '../api/portal';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import { conMayuscula, enumerar } from '../pagos/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

const DIBUJO: Record<FaltaParaPublicar, NombreDibujo> = {
  metros_cuadrados: 'regla',
  numero_habitaciones: 'cama',
  numero_banos: 'tina',
  ocupantes_maximos: 'puerta',
  acepta_mascotas: 'huella',
  piso: 'edificio',
  amoblado: 'sofa',
  parqueadero: 'parqueadero',
  administracion: 'factura',
  administracion_centavos: 'factura',
  servicios_incluidos: 'grifo',
  servicios_estimado_centavos: 'grifo',
  respaldo_pedido: 'escudo',
  disponible_desde: 'calendario',
  fotos: 'camara',
  canon_base_centavos: 'billetes',
  foto_para_mostrar: 'camara',
  matricula_arrendador: 'cedula',
};
export const dibujoDeFalta = (falta: string): NombreDibujo => DIBUJO[falta as FaltaParaPublicar] ?? 'regla';

/** Los que una vivienda responde en Datos; lo demás se responde en la ficha. */
const EN_DATOS: readonly string[] = ['metros_cuadrados', 'numero_habitaciones', 'numero_banos', 'ocupantes_maximos'];

/** El campo de lo que falta. `uso` null: no se sabe todavía. */
export function destinoDeFalta(
  falta: string,
  { inmuebleId, unidadId, uso }: { inmuebleId: string; unidadId: string; uso: UsoPermitido | null },
): Href {
  const en = (pantalla: 'editar' | 'ficha' | 'fotos', campo?: string) =>
    ({
      pathname: `/inmueble/[id]/unidad/[unidadId]/${pantalla}`,
      params: { id: inmuebleId, unidadId, ...(campo ? { campo } : {}) },
    }) as unknown as Href;
  if (falta === 'matricula_arrendador') return { pathname: '/perfil', params: { campo: 'matricula' } } as unknown as Href;
  if (falta === 'fotos' || falta === 'foto_para_mostrar') return en('fotos');
  if (falta === 'canon_base_centavos') return en('editar', 'canon');
  if (EN_DATOS.includes(falta) && uso !== 'COMERCIAL') return en('editar');
  return en('ficha', falta);
}

/** Cuántas respuestas faltan, sin las fotos, el precio ni la matrícula, que tienen su propio puesto. */
export const respuestasDeFicha = (faltan: readonly string[]): number =>
  faltan.filter(
    (f) => !['fotos', 'foto_para_mostrar', 'canon_base_centavos', 'matricula_arrendador'].includes(f),
  ).length;

export const tituloDeFalta = (cuantas: number): string =>
  cuantas === 0 ? 'Ya está todo' : cuantas === 1 ? 'Te falta 1 dato' : `Te faltan ${cuantas} datos`;

const RESPALDO: Record<NonNullable<AnuncioPublico['respaldo_pedido']>, string> = {
  CODEUDOR: 'codeudor o fiador',
  POLIZA: 'póliza',
  NINGUNO: 'sin respaldo',
};

/** «Esto ya salió de la ficha»: solo lo que ya tiene respuesta. */
export function loQueYaEsta(
  previa: AnuncioPublico,
  { fotos_que_no_salen: ocultas }: Pick<AnuncioDeUnidad, 'fotos_que_no_salen'>,
): string[] {
  const cuantas = previa.fotos.length;
  // Las que traen la ubicación ya están en la vista previa: se limpian al publicar.
  const noSalen = ocultas.filter((f) => f.razon !== 'CON_UBICACION').length;
  const { metros_cuadrados: metros, numero_habitaciones: cuartos, numero_banos: banos, al_mes } = previa;
  const valorDe = (concepto: string) =>
    al_mes.renglones.find((r) => r.concepto === concepto && r.valor_centavos > 0)?.valor_centavos;
  const medidas = [
    metros === null ? null : textoArea(metros),
    cuartos === null ? null : `${cuartos} ${cuartos === 1 ? 'habitación' : 'habitaciones'}`,
    banos === null ? null : `${banos} ${banos === 1 ? 'baño' : 'baños'}`,
  ].filter(Boolean);
  const arriendo = valorDe('ARRIENDO');
  const administracion = valorDe('ADMINISTRACION');
  const servicios = valorDe('SERVICIOS');
  const respondidas = [
    previa.acepta_mascotas === null ? null : 'mascotas',
    previa.amoblado === null ? null : 'amoblado',
    previa.parqueadero === null ? null : 'parqueadero',
  ].filter((x): x is string => x !== null);
  const respaldo = previa.respaldo_pedido ? (RESPALDO[previa.respaldo_pedido] ?? null) : null;
  return [
    cuantas > 0
      ? `${cuantas} ${cuantas === 1 ? 'foto' : 'fotos'}${noSalen > 0 ? `, y ${noSalen} que no ${noSalen === 1 ? 'sale' : 'salen'}` : ''}`
      : null,
    medidas.length > 0 ? medidas.join(', ') : null,
    arriendo ? `Arriendo de ${centavosAPesosTexto(arriendo)}` : null,
    administracion
      ? `Administración de ${centavosAPesosTexto(administracion)}`
      : previa.administracion === 'INCLUIDA'
        ? 'Administración incluida'
        : previa.administracion === 'NO_HAY'
          ? 'Sin administración'
          : null,
    servicios
      ? `Servicios, más o menos ${centavosAPesosTexto(servicios)}`
      : previa.servicios_incluidos
        ? 'Servicios incluidos'
        : null,
    respondidas.length > 0 ? conMayuscula(enumerar(respondidas)) : null,
    respaldo ? conMayuscula(respaldo) : null,
    previa.libre_desde ? `Libre desde el ${formatearFechaLarga(previa.libre_desde)}` : null,
  ].filter((x): x is string => x !== null);
}

export const textoArea = (metros: number): string => `${String(metros).replace('.', ',')} m²`;
