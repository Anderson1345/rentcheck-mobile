import { caminoDeEnlace } from '@/portal/enlace';

// Un enlace de la página pública («https://…/a/<codigo>») abre el mismo anuncio que «rentcheck://anuncio/<codigo>».
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return caminoDeEnlace(path);
}
