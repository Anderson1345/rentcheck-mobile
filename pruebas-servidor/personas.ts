// Cuentas y arriendos de prueba, creados por la API con las mismas funciones que usa la app. Todo es inventado.
import { registrarArrendador, registrarInquilino, completarRegistroInquilino, iniciarSesionArrendador, iniciarSesionInquilino, vincularContrato } from '../src/api/auth';
import type { RespuestaAutenticacion } from '../src/api/auth';
import { crearContrato, type ContratoDetalle } from '../src/api/contratos';
import { obtenerVersionPolitica } from '../src/api/cuenta';
import { registrarExistente } from '../src/api/existente';
import { crearInmueble, crearUnidad } from '../src/api/inmuebles';
import { actualizarPerfil } from '../src/api/perfil';
import type { components } from '../src/api/tipos.gen';
import { hoyBogota } from '../src/utilidades/fechas';
import { carpeta } from './direccion';
import { Telefono } from './telefono';

type Esquemas = components['schemas'];
export const CONTRASENA = 'clave123';
/** Distinto en cada corrida: la base se conserva de una a otra. */
const corrida = Date.now().toString(36);
let consecutivo = 0;
const siguiente = () => (consecutivo += 1);
export const clave = () => `prueba-${corrida}-${siguiente()}-${Math.random().toString(36).slice(2)}`;
/** Al azar: una sacada del reloj se repite entre dos pruebas seguidas, y con la cédula de otra cuenta el contrato es de esa persona. */
export const cedula = () => String(1_000_000_000 + Math.floor(Math.random() * 899_999_999));

/** «AAAA-MM-DD» a tantos días de hoy en Bogotá. */
export function enDias(dias: number): string {
  const d = new Date(`${hoyBogota()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
/** El primer día del mes de hace tantos meses (0: este). */
export function mesHace(meses: number): string {
  const [a, m] = hoyBogota().split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 - meses, 1)).toISOString().slice(0, 10);
}

export class Persona extends Telefono {
  constructor(
    readonly tipo: 'arrendador' | 'inquilino',
    readonly nombre: string,
    readonly correo: string,
  ) {
    super();
  }
  /** Otra sesión con la misma cuenta: hace falta después de adelantar el reloj. */
  async entrar() {
    this.usar();
    const entrar = this.tipo === 'arrendador' ? iniciarSesionArrendador : iniciarSesionInquilino;
    await this.entrarCon(await entrar(this.correo, CONTRASENA));
  }
}

const correoDe = (tipo: string) => `${tipo}-${corrida}-${siguiente()}@prueba.test`;
const conToken = (r: object) => {
  if (!('access_token' in r)) throw new Error('El servidor pide verificar el correo: en estas pruebas va apagado');
  return r as RespuestaAutenticacion;
};

export async function arrendador(nombre = 'Marta Ríos'): Promise<Persona> {
  const persona = new Persona('arrendador', nombre, correoDe('a')).usar();
  const { version } = await obtenerVersionPolitica();
  await persona.entrarCon(
    conToken(
      await registrarArrendador({
        nombre,
        correo: persona.correo,
        telefono: '3001234567',
        contrasena: CONTRASENA,
        acepta_politica: true,
        politica_version: version,
      }),
    ),
  );
  // Sin cédula no se puede crear un contrato.
  await actualizarPerfil({ cedula: cedula() });
  return persona;
}

/** Con cuenta y sin contrato. */
export async function inquilino(nombre = 'Camilo Peña'): Promise<Persona> {
  const persona = new Persona('inquilino', nombre, correoDe('i')).usar();
  const { version } = await obtenerVersionPolitica();
  await persona.entrarCon(
    conToken(
      await registrarInquilino({
        nombre,
        correo: persona.correo,
        contrasena: CONTRASENA,
        telefono: '3109876543',
        acepta_politica: true,
        politica_version: version,
      }),
    ),
  );
  return persona;
}

export async function lugar(a: Persona, datos: Partial<Esquemas['CrearInmuebleDto']> = {}) {
  const n = siguiente();
  const inmueble = await a.pide(() =>
    crearInmueble({
      direccion: `Calle ${n} # 1-23`,
      ciudad: 'Bogotá',
      estrato: 3,
      matricula_inmobiliaria: `50C-${100_000 + n}`,
      ...datos,
    }),
  );
  return { inmueble, unidad: inmueble.unidades[0] };
}
export const otraUnidad = (a: Persona, inmuebleId: string, nombre: string) =>
  a.pide(() =>
    crearUnidad(inmuebleId, {
      nombre,
      tipo: 'APARTAMENTO',
      metros_cuadrados: 60,
      numero_habitaciones: 2,
      numero_banos: 1,
      ocupantes_maximos: 4,
      canon_base_centavos: 100_000_000,
      acepta_mascotas: false,
      uso_permitido: 'RESIDENCIAL',
    }),
  );

/** Contrato hecho en RentCheck, de $1.000.000 al mes. Empezó hace 100 días si no se dice otra cosa. */
export async function contrato(
  a: Persona,
  datos: Partial<Esquemas['CrearContratoDto']> = {},
  nombre = 'Camilo Peña',
): Promise<ContratoDetalle> {
  const unidad_id = datos.unidad_id ?? (await lugar(a)).unidad.id;
  return a.pide(() =>
    crearContrato({
      unidad_id,
      inquilino_nuevo: { nombre, cedula: cedula(), telefono: '3109876543' },
      tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
      canon_centavos: 100_000_000,
      dia_pago: 5,
      forma_pago: 'Transferencia',
      datos_recaudo: 'Cuenta de ahorros 000-000000-00',
      fecha_inicio: enDias(-100),
      fecha_fin: enDias(265),
      ...datos,
    }),
  );
}

/** Un arriendo que ya existía: por defecto, de hace casi tres años y con cuentas desde hace dos meses. */
export async function existente(
  a: Persona,
  datos: Partial<Esquemas['RegistrarExistenteDto']> = {},
  nombre = 'Camilo Peña',
) {
  const n = siguiente();
  return a.pide(() =>
    registrarExistente(
      {
        ...(datos.unidad_id
          ? {}
          : { lugar_nuevo: { nombre: `Apto ${n}`, direccion: `Carrera ${n} # 4-56`, ciudad: 'Tunja', tipo: 'APARTAMENTO' } }),
        inquilino_nuevo: { nombre, telefono: '3109876543' },
        canon_centavos: 100_000_000,
        dia_pago: 5,
        fecha_inicio: enDias(-1000),
        acuerdo: 'DE_PALABRA',
        cuentas_desde: mesHace(2),
        ...datos,
      },
      clave(),
    ),
  );
}

/** Crea la cuenta de quien vive ahí con el código del contrato. */
export async function activar(codigo: string, nombre = 'Camilo Peña'): Promise<Persona> {
  const persona = new Persona('inquilino', nombre, correoDe('i')).usar();
  const { version } = await obtenerVersionPolitica();
  await persona.entrarCon(
    conToken(
      await completarRegistroInquilino({
        codigo,
        correo: persona.correo,
        contrasena: CONTRASENA,
        acepta_politica: true,
        politica_version: version,
      }),
    ),
  );
  return persona;
}
export const vincular = (i: Persona, codigo: string) => i.pide(() => vincularContrato(codigo));

export interface Pareja {
  a: Persona;
  i: Persona;
  /** Id del contrato. */
  id: string;
  unidadId: string;
  inmuebleId: string;
}
/** Las dos cuentas unidas por un contrato hecho en RentCheck. */
export async function pareja(datos: Partial<Esquemas['CrearContratoDto']> = {}): Promise<Pareja> {
  const a = await arrendador();
  const { inmueble, unidad } = await lugar(a);
  const c = await contrato(a, { unidad_id: unidad.id, ...datos });
  if (!c.codigo_acceso) throw new Error('El contrato no trajo código');
  const i = await activar(c.codigo_acceso.codigo);
  return { a, i, id: c.id, unidadId: unidad.id, inmuebleId: inmueble.id };
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('node:fs') as { writeFileSync(r: string, c: string): void };
/**
 * Deja las sesiones y las direcciones para mirarlas en el navegador (visor/mirar.mjs). La sesión es de una cuenta
 * inventada del servidor de esta máquina.
 */
export function guardarEscenario(nombre: string, personas: Record<string, { de?: Telefono; rutas: string[] }>): string {
  const archivo = `${carpeta()}/${nombre}.json`;
  const escena = Object.fromEntries(
    Object.entries(personas).map(([quien, { de, rutas }]) => [quien, { sesion: de?.guardada ?? null, rutas }]),
  );
  fs.writeFileSync(archivo, JSON.stringify(escena));
  return archivo;
}
