import { EsqueletoV2 } from './v2/EsqueletoV2';

interface Props {
  /** Cantidad de filas con la forma de una lista (glifo + dos líneas). */
  filas?: number;
}

/** Esqueleto con la forma del contenido (v2: filas de líneas finas). Sin animación. */
export function EsqueletoCarga({ filas = 3 }: Props) {
  return <EsqueletoV2 filas={filas} />;
}
