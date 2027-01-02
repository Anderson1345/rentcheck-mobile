/** Las únicas 20 de Bogotá, como las escribe la Alcaldía y las espera el servidor (GET /portal/zonas). */
export const LOCALIDADES = [
  'Antonio Nariño',
  'Barrios Unidos',
  'Bosa',
  'Chapinero',
  'Ciudad Bolívar',
  'Engativá',
  'Fontibón',
  'Kennedy',
  'La Candelaria',
  'Los Mártires',
  'Puente Aranda',
  'Rafael Uribe Uribe',
  'San Cristóbal',
  'Santa Fe',
  'Suba',
  'Sumapaz',
  'Teusaquillo',
  'Tunjuelito',
  'Usaquén',
  'Usme',
] as const;

/** «Bogotá», «bogota» y «Bogotá D.C.» son la misma ciudad. */
export const esBogota = (ciudad: string): boolean =>
  /^bogota([ ,]*d[. ]*c\.?)?$/.test(
    ciudad
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase(),
  );
