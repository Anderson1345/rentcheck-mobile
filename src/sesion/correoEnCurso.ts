// El correo que pasa de una pantalla de entrada a la siguiente (entrar, verificar, recuperar, restablecer). Vive solo
// en memoria: es un dato personal y no debe ir en la ruta, en disco ni en logs. Cada pantalla lo toma una sola vez.

let correoEnCurso = '';

export function guardarCorreoEnCurso(correo: string): void {
  correoEnCurso = correo;
}

/** Devuelve el correo y lo borra: una segunda llamada devuelve ''. */
export function tomarCorreoEnCurso(): string {
  const correo = correoEnCurso;
  correoEnCurso = '';
  return correo;
}
