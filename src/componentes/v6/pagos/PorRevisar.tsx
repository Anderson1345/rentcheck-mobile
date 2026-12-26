import { useRouter } from 'expo-router';

import type { PagoRespuesta } from '../../../api/pagos';
import type { usePagos } from '../../../consultas/pagos';
import { diaMesCorto, primerNombre } from '../../../pagos/presentacion';
import { esEfectivo, tituloDeLoQueCubre } from '../../../pagos/situacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Esqueleto } from '../Esqueleto';
import { ErrorConReintento } from '../ErrorConReintento';
import { AvisoV6, Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';

function FilaPorRevisar({ pago, orden }: { pago: PagoRespuesta; orden: number }) {
  const router = useRouter();
  const { inquilino, unidad } = pago.contrato;
  const que = `${tituloDeLoQueCubre(pago)}, ${centavosAPesosTexto(pago.monto_centavos)}`;
  const efectivo = esEfectivo(pago);
  const titulo = efectivo ? `${primerNombre(inquilino.nombre)} pagó en efectivo` : inquilino.nombre;
  const llego = efectivo
    ? 'Falta que digas si la recibiste'
    : `Llegó el ${diaMesCorto(pago.creado_en)}`;
  return (
    <Fila
      testID="fila-pago"
      titulo={titulo}
      tono={efectivo ? 'azul' : undefined}
      detalle={`${que}\n${llego}`}
      accessibilityLabel={`${inquilino.nombre}, ${unidad.nombre}, ${que}, ${llego}`}
      imagen={<Lugar uri={unidad.foto_principal_url} dibujo={dibujoDeUnidad(unidad.tipo, orden)} />}
      onPress={() => router.push({ pathname: '/pago/[id]', params: { id: pago.id } })}
    />
  );
}

/** «Te toca revisar»: los comprobantes que esperan, en el orden del servidor. */
export function PorRevisar({ consulta }: { consulta: ReturnType<typeof usePagos> }) {
  let cuerpo;
  if (consulta.data === undefined) {
    cuerpo = consulta.isPending ? (
      <Esqueleto filas={2} />
    ) : (
      <ErrorConReintento que="los pagos por revisar" error={consulta.error} onReintentar={() => void consulta.refetch()} />
    );
  } else if (consulta.data.length === 0) {
    cuerpo = (
      <AvisoV6
        dibujo="medalla"
        titulo="Ya revisaste todo"
        texto="Te avisamos cuando llegue otro comprobante."
      />
    );
  } else {
    cuerpo = consulta.data.map((p, i) => <FilaPorRevisar key={p.id} pago={p} orden={i} />);
  }
  return (
    <Grupo testID="lista-por-revisar">
      <Seccion>Te toca revisar</Seccion>
      {cuerpo}
    </Grupo>
  );
}
