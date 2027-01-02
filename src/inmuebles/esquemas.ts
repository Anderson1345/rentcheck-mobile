// Esquemas de los formularios de inmueble. Solo ayudan al usuario (campos vacíos, estrato según el
// uso): el servidor manda. Reflejan CrearInmuebleDto y ActualizarInmuebleDto del backend.

import { z } from 'zod';

import { esBogota } from '../anuncio/localidades';
import type { DatosActualizarInmueble, DatosCrearInmueble } from '../api/inmuebles';
import { hoyBogota } from '../utilidades/fechas';

const texto = (mensaje: string) => z.string().trim().min(1, mensaje);

const campos = {
  direccion: texto('Escribe la dirección.'),
  ciudad: texto('Escribe la ciudad.'),
  matricula_inmobiliaria: texto('Escribe la matrícula inmobiliaria.'),
  /** Estrato 1 a 6; null mientras no se elija. */
  estrato: z.number().int().min(1).max(6).nullable(),
  /** Opcional: null si se deja vacío. */
  avaluoCentavos: z
    .number()
    .int()
    .min(1, 'El avalúo debe ser mayor que cero.')
    .nullable()
    .default(null),
  /** Texto del campo; vacío si no se sabe. */
  avaluoAnio: z
    .string()
    .trim()
    .refine(
      (anio) =>
        anio === '' || (/^\d{4}$/.test(anio) && Number(anio) >= 2000 && anio <= anioActual()),
      'Escribe un año entre 2000 y el actual.',
    )
    .default(''),
  /** Para el anuncio: opcionales, y solo se preguntan con el portal activo. */
  barrio: z.string().trim().max(100, 'Escribe solo el nombre del barrio.').optional(),
  localidad: z.string().trim().optional(),
};

/** El año de hoy en Bogotá («2026»): el servidor no acepta un avalúo de un año futuro. */
const anioActual = () => hoyBogota().slice(0, 4);

const anioDe = (texto: string): number | null => (texto === '' ? null : Number(texto));

export const MENSAJE_ESTRATO = 'Elige el estrato (1 a 6).';

/** Crear: el estrato es obligatorio solo si la unidad principal es residencial. */
export const esquemaCrearInmueble = z
  .object({
    ...campos,
    uso_unidad_principal: z.enum(['RESIDENCIAL', 'COMERCIAL']),
  })
  .superRefine((datos, contexto) => {
    if (datos.uso_unidad_principal === 'RESIDENCIAL' && datos.estrato === null) {
      contexto.addIssue({ code: 'custom', path: ['estrato'], message: MENSAJE_ESTRATO });
    }
  });

/** Editar: el estrato puede quedar vacío; si el servidor no lo permite, responde ESTRATO_REQUERIDO. */
export const esquemaEditarInmueble = z.object(campos);
/** Un lugar registrado sin matrícula se puede cambiar sin tener que escribirla. */
export const esquemaEditarSinMatricula = z.object({
  ...campos,
  matricula_inmobiliaria: z.string().trim(),
});

export type DatosFormularioCrear = z.infer<typeof esquemaCrearInmueble>;
export type DatosFormularioEditar = z.infer<typeof esquemaEditarInmueble>;

/**
 * Cuerpo de POST /inmuebles. El estrato solo se envía si el uso es residencial: con Comercial el
 * campo está oculto y un valor elegido antes no debe viajar.
 */
export function armarCuerpoCrear(datos: DatosFormularioCrear): DatosCrearInmueble {
  const cuerpo: DatosCrearInmueble = {
    direccion: datos.direccion,
    ciudad: datos.ciudad,
    matricula_inmobiliaria: datos.matricula_inmobiliaria,
    uso_unidad_principal: datos.uso_unidad_principal,
  };
  if (datos.uso_unidad_principal === 'RESIDENCIAL' && datos.estrato !== null) {
    cuerpo.estrato = datos.estrato;
  }
  if (datos.avaluoCentavos !== null) cuerpo.avaluo_catastral_centavos = datos.avaluoCentavos;
  if (datos.avaluoAnio !== '') cuerpo.avaluo_anio = Number(datos.avaluoAnio);
  if (datos.barrio) cuerpo.barrio = datos.barrio;
  if (datos.localidad && esBogota(datos.ciudad)) cuerpo.localidad = datos.localidad;
  return cuerpo;
}

/**
 * Solo los campos que cambiaron respecto al inmueble guardado (los textos nuevos ya vienen recortados;
 * el estrato vacío se envía como null).
 */
export function camposCambiados(
  original: DatosFormularioEditar,
  nuevos: DatosFormularioEditar,
): DatosActualizarInmueble {
  const cambios: DatosActualizarInmueble = {};
  if (nuevos.direccion !== original.direccion.trim()) cambios.direccion = nuevos.direccion;
  if (nuevos.ciudad !== original.ciudad.trim()) cambios.ciudad = nuevos.ciudad;
  if (nuevos.matricula_inmobiliaria !== original.matricula_inmobiliaria.trim()) {
    cambios.matricula_inmobiliaria = nuevos.matricula_inmobiliaria;
  }
  if (nuevos.estrato !== original.estrato) cambios.estrato = nuevos.estrato;
  if (nuevos.avaluoCentavos !== original.avaluoCentavos) {
    cambios.avaluo_catastral_centavos = nuevos.avaluoCentavos;
  }
  if (nuevos.avaluoAnio !== original.avaluoAnio) cambios.avaluo_anio = anioDe(nuevos.avaluoAnio);
  const barrio = nuevos.barrio ?? '';
  if (barrio !== (original.barrio ?? '').trim()) cambios.barrio = barrio === '' ? null : barrio;
  // Al pasar de Bogotá a otra ciudad, la localidad que tenía deja de ser cierta.
  const seFue = esBogota(original.ciudad) && !esBogota(nuevos.ciudad);
  const localidad = seFue ? '' : (nuevos.localidad ?? '');
  if (localidad !== (original.localidad ?? '').trim()) cambios.localidad = localidad === '' ? null : localidad;
  return cambios;
}
