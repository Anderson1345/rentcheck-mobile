// La cuenta y sus datos, igual para los dos roles (BK1-B): política, mis datos, sesiones y cierre.

import { api } from './cliente';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type VersionPolitica = Esquemas['VersionPoliticaDto'];
export type MisDatos = Esquemas['MisDatosDto'];

export const obtenerVersionPolitica = () => api.get<VersionPolitica>('/legal/politica/version');

/** 409 POLITICA_DESACTUALIZADA si ya hay una más nueva que la que se leyó. */
export const aceptarPolitica = (version: string) =>
  api.post<Esquemas['PoliticaAceptadaDto']>('/cuenta/politica/aceptar', { version });

/** Datos personales: solo pasan a un archivo para compartir. Nunca a la caché. */
export const obtenerMisDatos = () => api.get<MisDatos>('/cuenta/mis-datos');

/** Cierra las demás; la de este celular sigue con el token que responde. */
export const cerrarOtrasSesiones = () => api.post<Esquemas['SesionNuevaDto']>('/cuenta/cerrar-sesiones');

/** 403 CONTRASENA_INCORRECTA (no cierra la sesión); 409 TIENE_CONTRATOS_VIGENTES. */
export const cerrarCuenta = (contrasena: string) =>
  api.post<Esquemas['CuentaCerradaDto']>('/cuenta/baja', { contrasena, entiendo: true });
