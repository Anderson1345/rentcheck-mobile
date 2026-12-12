/** Si el servidor devuelve la URL que ya falló, FranjaFoto pasa al respaldo. */
export function fotoRenovada(anterior: string | null, nueva: string | null | undefined) {
  return nueva && nueva !== anterior ? nueva : null;
}
