// A dónde se vuelve desde una pantalla pública, según quién mira.
import type { Href } from 'expo-router';

import { RUTA_BUSCAR, RUTA_PESTANA_BUSCAR } from '../../../portal/rutas';
import { rutaInicioPorRol } from '../../../sesion/rutaInicio';
import type { EstadoSesion } from '../../../sesion/tipos';

/** Donde cada quien busca: con la sesión de quien busca es la pestaña. */
export const rutaDeBuscar = (estado: EstadoSesion): Href => (estado === 'inquilino' ? RUTA_PESTANA_BUSCAR : RUTA_BUSCAR);

/** Desde un enlace, sin pantalla anterior: a buscar; quien arrienda, a su inicio. */
export const respaldoDeAnuncio = (estado: EstadoSesion): Href =>
  estado === 'arrendador' ? rutaInicioPorRol(estado) : rutaDeBuscar(estado);
