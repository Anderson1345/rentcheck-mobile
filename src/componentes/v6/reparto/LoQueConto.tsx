// Un reclamo sobre una parte: qué dijo, su foto y qué le respondieron. Nadie queda señalado.
import type { Reclamo } from '../../../api/reparto';
import { textoReclamo } from '../../../servicios/reparto';
import { tipoDeArchivo } from '../../../servicios/textos';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { CajaComprobante } from '../pagos/CajaComprobante';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

export function LoQueConto({
  reclamo: r,
  titulo,
  quienResponde,
  renovar,
}: {
  reclamo: Reclamo;
  /** «Lo que dijo Laura», «Lo que contaste». */
  titulo: string;
  /** «tú» o el nombre. */
  quienResponde: string;
  /** Vuelve a pedir el reclamo: la dirección de su foto caduca. */
  renovar: () => Promise<Reclamo | null>;
}) {
  const respondio = quienResponde === 'tú' ? 'Respondiste' : `${quienResponde} respondió`;
  return (
    <Grupo testID={`reclamo-${r.id}`}>
      <Seccion>{titulo}</Seccion>
      <Cuerpo>{[textoReclamo(r.motivo), r.texto].filter(Boolean).join('. ')}</Cuerpo>
      <Apoyo>{`El ${formatearFechaLarga(r.creado_en)}`}</Apoyo>
      {r.foto_url ? (
        <CajaComprobante
          pagoId={r.id}
          tipo={tipoDeArchivo(r.foto_url)}
          url={r.foto_url}
          descripcion="La foto que puso"
          que="Foto"
          obtenerFresco={async () => {
            const url = (await renovar())?.foto_url ?? null;
            return { comprobante_url: url, comprobante_tipo: tipoDeArchivo(url) };
          }}
        />
      ) : null}
      {r.resuelto_en ? (
        <Cuerpo>
          {r.resolucion === 'RECHAZADO'
            ? `${respondio} que la parte queda igual${r.explicacion ? `: ${r.explicacion}` : '.'}`
            : r.resolucion === 'ACEPTADO'
              ? `El ${formatearFechaLarga(r.resuelto_en)} se corrigió el reparto.`
              : `Respondido el ${formatearFechaLarga(r.resuelto_en)}.`}
        </Cuerpo>
      ) : null}
    </Grupo>
  );
}
