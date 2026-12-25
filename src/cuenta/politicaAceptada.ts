// La versión de la política que la persona aceptó al crear su cuenta, mientras hay sesión para mandarla. Solo en
// memoria y solo para ese correo. Si se pierde, la puerta de la política la vuelve a pedir.
let pendiente: { correo: string; version: string } | null = null;

const igual = (correo: string) => correo.trim().toLowerCase();

export function anotarPoliticaAceptada(correo: string, version: string | null): void {
  pendiente = version === null ? null : { correo: igual(correo), version };
}

/** La versión que aceptó esa persona, una sola vez; null si no es la suya. */
export function tomarPoliticaAceptada(correo: string | null | undefined): string | null {
  const actual = pendiente;
  pendiente = null;
  return actual && correo && igual(correo) === actual.correo ? actual.version : null;
}
