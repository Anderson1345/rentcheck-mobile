/** Un número de `detalles` de un error del servidor (`tope_centavos`), o null si no viene. */
export const numeroDe = (detalles: unknown, clave: string): number | null => {
  const valor = (detalles as Record<string, unknown> | null | undefined)?.[clave];
  return typeof valor === 'number' ? valor : null;
};
