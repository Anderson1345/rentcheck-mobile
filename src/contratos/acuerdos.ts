// Respaldo y reglas del contrato nuevo (RV6, pasos 6 y 7). El servidor guarda dos textos: `datos_fiador_o_poliza` y
// `condicionesParticularesTexto`. Aquí esos textos se leen como opciones y se vuelven a escribir. La regla: si un
// texto no se puede repartir y escribir IGUAL, se queda completo en el campo libre. Nada se pierde ni se reescribe.
import type { TipoPlantilla } from './plantilla';

export type TipoRespaldo = 'nadie' | 'codeudor' | 'fiador' | 'poliza' | 'libre';

export interface Respaldo {
  tipo: TipoRespaldo;
  /** La persona o la aseguradora. */
  nombre: string;
  cedula: string;
  celular: string;
  /** El número de la póliza. */
  numero: string;
  /** Escrito con las palabras de la persona. */
  libre: string;
}

export const SIN_RESPALDO: Respaldo = {
  tipo: 'nadie',
  nombre: '',
  cedula: '',
  celular: '',
  numero: '',
  libre: '',
};

const POLIZA = 'póliza de arrendamiento';

/** Se lee dentro de la cláusula: «…las partes pactan la siguiente: codeudor Pedro Ruiz, con cédula 10 y celular 31». */
export function escribirRespaldo(r: Respaldo): string {
  const nombre = r.nombre.trim();
  switch (r.tipo) {
    case 'nadie':
      return '';
    case 'libre':
      return r.libre;
    case 'poliza': {
      const numero = r.numero.trim();
      return `${POLIZA}${nombre ? ` con ${nombre}` : ''}${numero ? `, número ${numero}` : ''}`;
    }
    default: {
      const datos = [
        r.cedula.trim() ? `cédula ${r.cedula.trim()}` : null,
        r.celular.trim() ? `celular ${r.celular.trim()}` : null,
      ].filter(Boolean);
      return `${r.tipo}${nombre ? ` ${nombre}` : ''}${datos.length > 0 ? `, con ${datos.join(' y ')}` : ''}`;
    }
  }
}

function repartirRespaldo(texto: string): Respaldo | null {
  const persona = /^(codeudor|fiador)(?: (.*?))?(?:, con (?:cédula (.+?))?(?: y )?(?:celular (.+))?)?$/.exec(
    texto,
  );
  if (persona) {
    const [, tipo, nombre = '', cedula = '', celular = ''] = persona;
    return { ...SIN_RESPALDO, tipo: tipo as 'codeudor' | 'fiador', nombre, cedula, celular };
  }
  const poliza = /^póliza de arrendamiento(?: con (.*?))?(?:, número (.+))?$/.exec(texto);
  if (poliza) {
    const [, nombre = '', numero = ''] = poliza;
    return { ...SIN_RESPALDO, tipo: 'poliza', nombre, numero };
  }
  return null;
}

export function leerRespaldo(texto: string): Respaldo {
  if (texto.trim() === '') return SIN_RESPALDO;
  const repartido = repartirRespaldo(texto);
  return repartido && escribirRespaldo(repartido) === texto
    ? repartido
    : { ...SIN_RESPALDO, tipo: 'libre', libre: texto };
}

/** Se escogió quién responde pero no se dijo su nombre. */
export function errorDeRespaldo(texto: string): string | null {
  const r = leerRespaldo(texto);
  if (r.tipo === 'nadie' || r.tipo === 'libre' || r.nombre.trim() !== '') return null;
  return r.tipo === 'poliza'
    ? 'Escribe la aseguradora, o elige «Nadie».'
    : `Escribe el nombre del ${r.tipo}, o elige «Nadie».`;
}

export type ClaveRegla = 'mascotas' | 'serviciosArrendador' | 'serviciosArrendatario' | 'administracion';

export interface Regla {
  clave: ClaveRegla;
  /** Lo que queda escrito en el contrato. */
  frase: string;
  para: readonly TipoPlantilla[];
}

/**
 * Solo lo que la plantilla del servidor no dice o deja cambiar. En vivienda los servicios ya los paga EL ARRENDATARIO
 * «salvo que las condiciones particulares indiquen algo distinto»: por eso allí se ofrece lo contrario. Subarrendar sin
 * permiso ya está prohibido en las tres plantillas: no es una opción.
 */
export const REGLAS: readonly Regla[] = [
  { clave: 'mascotas', frase: 'Se aceptan mascotas.', para: ['VIVIENDA_URBANA_LEY_820'] },
  {
    clave: 'serviciosArrendador',
    frase: 'EL ARRENDADOR paga los servicios públicos domiciliarios del inmueble.',
    para: ['VIVIENDA_URBANA_LEY_820'],
  },
  {
    clave: 'serviciosArrendatario',
    frase: 'EL ARRENDATARIO paga los servicios de luz, agua, gas e internet.',
    para: ['LOCAL_COMERCIAL'],
  },
  {
    clave: 'administracion',
    frase: 'El canon incluye la cuota de administración.',
    para: ['VIVIENDA_URBANA_LEY_820', 'LOCAL_COMERCIAL', 'PARQUEADERO'],
  },
];

export interface Acuerdos {
  claves: ClaveRegla[];
  /** Cualquier otra cosa, con las palabras de la persona. */
  otra: string;
}

export function escribirReglas({ claves, otra }: Acuerdos): string {
  return [...REGLAS.filter((r) => claves.includes(r.clave)).map((r) => r.frase), otra.trim()]
    .filter(Boolean)
    .join(' ');
}

export function leerReglas(texto: string): Acuerdos {
  const claves: ClaveRegla[] = [];
  let otra = texto;
  for (const { clave, frase } of REGLAS) {
    if (otra !== frase && !otra.startsWith(`${frase} `)) continue;
    claves.push(clave);
    otra = otra.slice(frase.length + 1);
  }
  return escribirReglas({ claves, otra }) === texto ? { claves, otra } : { claves: [], otra: texto };
}
