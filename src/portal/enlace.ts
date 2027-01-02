// El enlace de un anuncio: «rentcheck://anuncio/<codigo>» y el de la página pública, «https://<servidor>/a/<codigo>».

/** Letras y números, como los hace el servidor. Otra cosa no se toma por un código. */
const CODIGO = /^[A-Za-z0-9]{4,20}$/;
const PAGINA = /^(?:https?:\/\/[^/]+)?\/a\/([^/?#]+)\/?(?:[?#].*)?$/;

/** El código de un enlace pegado o recibido, o escrito tal cual; null si no es de un anuncio. */
export function codigoDeEnlace(texto: string): string | null {
  const limpio = texto.trim();
  const deApp = /^rentcheck:\/\/\/?anuncio\/([^/?#]+)/.exec(limpio);
  const codigo = (PAGINA.exec(limpio) ?? deApp)?.[1];
  return codigo && CODIGO.test(codigo) ? codigo.toUpperCase() : null;
}

/** A qué pantalla lleva lo que abre el teléfono. Lo que no es de un anuncio queda igual. */
export function caminoDeEnlace(camino: string): string {
  const codigo = codigoDeEnlace(camino);
  return codigo ? `/anuncio/${codigo}` : camino;
}
