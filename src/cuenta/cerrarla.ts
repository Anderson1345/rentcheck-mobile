// Cerrar la cuenta con mala señal: si la respuesta se perdió, la cuenta pudo quedar cerrada, y entonces este celular ya no
// entra. Solo se dice que quedó cerrada con dos pruebas: la sesión dejó de servir y esa contraseña ya no entra.
import { iniciarSesionArrendador, iniciarSesionInquilino } from '../api/auth';
import { obtenerPreferencias } from '../api/avisos';
import { ErrorApi, pudoLlegar } from '../api/cliente';
import { cerrarCuenta } from '../api/cuenta';
import type { RolSesion } from '../sesion/tipos';

const rechazado = async (pedir: () => Promise<unknown>) => {
  try {
    await pedir();
    return false;
  } catch (falla) {
    return falla instanceof ErrorApi && falla.status === 401;
  }
};

/** Termina bien solo si la cuenta quedó cerrada. */
export async function cerrarla(rol: RolSesion, correo: string | null, contrasena: string): Promise<void> {
  const entrar = rol === 'arrendador' ? iniciarSesionArrendador : iniciarSesionInquilino;
  try {
    await cerrarCuenta(contrasena);
  } catch (falla) {
    if (!pudoLlegar(falla) || correo === null) throw falla;
    // En orden: preguntar primero por la sesión, que es lo que cierra la baja.
    if (!(await rechazado(obtenerPreferencias)) || !(await rechazado(() => entrar(correo, contrasena)))) throw falla;
  }
}
