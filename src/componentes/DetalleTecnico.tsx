import { Apoyo } from './v6/Textos';

/**
 * Línea pequeña bajo el mensaje de un fallo ("Detalle técnico: HTTP 415 · ERROR_415"): permite
 * diagnosticar sin conectar el teléfono. El texto ya viene saneado (sin URLs, tokens ni rutas).
 */
export function DetalleTecnico({ detalle }: { detalle: string | null | undefined }) {
  return detalle ? <Apoyo>{`Detalle técnico: ${detalle}`}</Apoyo> : null;
}
