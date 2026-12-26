// Lo que se hace con el servidor apenas se abre la app, antes de saber si hay sesión: preguntarle si está despierto.
// Mientras se cargan las fuentes y la sesión ya va despertando, y lo que se pida después espera a esa misma pregunta.
import { api } from './cliente';

export function despertarAlAbrir(): void {
  void api.despertar();
}
