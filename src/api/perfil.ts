// Excepción documentada: faltan esquemas en OpenAPI (B-57). El cuerpo de PATCH sale del DTO
// generado; la respuesta de /arrendadores/perfil se escribe a mano según rentcheck-backend.

import { api } from './cliente';
import type { ArchivoFoto } from './inmuebles';
import type { components } from './tipos.gen';

export type DatosActualizarPerfil = components['schemas']['ActualizarPerfilArrendadorDto'];

export interface PerfilArrendador {
  id: string;
  nombre: string;
  /** Solo lectura: el correo no se puede cambiar. */
  correo: string;
  telefono: string;
  cedula: string | null;
  /** Llave Bre-B (P1-B1) con la que el inquilino le paga; null si no la ha guardado. */
  llave_breb: string | null;
  /** URL firmada (1 hora) o null. DOCUMENTO SENSIBLE: nunca se guarda ni se registra. */
  foto_cedula_nit_url: string | null;
  /** Llegó con el portal. */
  matricula_arrendador?: string | null;
  creado_en: string;
  /** Falta con un servidor viejo. */
  requiere_aceptar_politica?: boolean;
}

export const obtenerPerfil = () => api.get<PerfilArrendador>('/arrendadores/perfil');

/** Solo los campos que cambian (nombre, telefono, cedula, llave_breb; null borra la llave). */
export const actualizarPerfil = (cambios: DatosActualizarPerfil) =>
  api.patch<PerfilArrendador>('/arrendadores/perfil', cambios);

/** Campo multipart "foto"; responde el perfil con la foto de cédula firmada. */
export const subirFotoCedula = (foto: ArchivoFoto) =>
  api.subirArchivo<PerfilArrendador>('/arrendadores/perfil/foto-cedula', 'foto', foto);
