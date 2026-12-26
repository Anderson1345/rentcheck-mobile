import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { PagoRespuesta } from '@/api/pagos';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Fila } from '@/componentes/v6/Listas';
import { Lugar } from '@/componentes/v6/Lugar';
import { dibujoDeUnidad } from '@/componentes/v6/lugares';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { usePagos } from '@/consultas/pagos';
import { textoMotivoAnulacion } from '@/pagos/anulacion';
import { estaAbierto } from '@/pagos/desacuerdo';
import { textoPeriodoDeRechazado } from '@/pagos/presentacion';
import { motivoParaQuienArrienda } from '@/pagos/reglas';
import { esSaldoAnterior, tituloDeLoQueCubre } from '@/pagos/situacion';
import { centavosAPesosTexto } from '@/utilidades/dinero';

function FilaNoAprobado({ pago, orden }: { pago: PagoRespuesta; orden: number }) {
  const router = useRouter();
  const { inquilino, unidad } = pago.contrato;
  const enDesacuerdo = estaAbierto(pago.desacuerdo);
  const anulado = pago.estado === 'ANULADO';
  const { motivo, mensaje } = anulado
    ? { motivo: textoMotivoAnulacion(pago.motivo_anulacion), mensaje: pago.mensaje_anulacion ?? null }
    : motivoParaQuienArrienda(pago);
  const que = `${tituloDeLoQueCubre(pago)}, ${centavosAPesosTexto(pago.monto_centavos)}`;
  const despues = enDesacuerdo
    ? 'No coinciden: falta aclararlo'
    : anulado || esSaldoAnterior(pago)
      ? null
      : textoPeriodoDeRechazado(pago.periodo_cuenta);
  const lineas = [que, motivo, mensaje, despues].filter(
    (l): l is string => Boolean(l),
  );
  return (
    <Fila
      testID={anulado ? 'fila-anulado' : 'fila-rechazado'}
      titulo={inquilino.nombre}
      detalle={lineas.join('\n')}
      accessibilityLabel={[inquilino.nombre, unidad.nombre, ...lineas].join('. ')}
      imagen={<Lugar uri={unidad.foto_principal_url} dibujo={dibujoDeUnidad(unidad.tipo, orden)} />}
      onPress={() => router.push({ pathname: '/pago/[id]', params: { id: pago.id } })}
    />
  );
}

// Pagos que no aprobaste (v6, pantalla 20): quién, qué mes, por qué y qué pasó después con ese mes (de
// `periodo_cuenta` del propio pago). Tocar uno lo abre en solo lectura.
export default function PagosNoAprobados() {
  const volver = useVolver('/pagos-arrendador');
  const consulta = usePagos('RECHAZADO');
  // Un servidor viejo no conoce los anulados: si falla, simplemente no se listan.
  const anulados = usePagos('ANULADO');
  const [refrescando, setRefrescando] = useState(false);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([consulta.refetch(), anulados.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  let cuerpo;
  if (consulta.data === undefined) {
    cuerpo = consulta.isPending ? (
      <Esqueleto filas={3} />
    ) : (
      <ErrorConReintento que="los pagos que no aprobaste" error={consulta.error} onReintentar={() => void consulta.refetch()} />
    );
  } else if (consulta.data.length === 0 && !anulados.data?.length) {
    cuerpo = (
      <EstadoVacio
        dibujo="recibo"
        titulo="No hay ninguno"
        detalle="Si un comprobante no te cuadra y no lo apruebas, queda aquí con su motivo."
      />
    );
  } else {
    cuerpo = (
      <>
        {consulta.data.length > 0 ? (
          <Grupo testID="lista-rechazados">
            {consulta.data.map((p, i) => (
              <FilaNoAprobado key={p.id} pago={p} orden={i} />
            ))}
          </Grupo>
        ) : null}
        {anulados.data?.length ? (
          <Grupo testID="lista-anulados">
            <Seccion>Los que anulaste</Seccion>
            {anulados.data.map((p, i) => (
              <FilaNoAprobado key={p.id} pago={p} orden={i} />
            ))}
          </Grupo>
        ) : null}
        <Apoyo>Se guardan por si después hay una duda. No se borran.</Apoyo>
      </>
    );
  }
  return (
    <Pantalla
      cabecera={<CabeceraTitulo titulo="Pagos que no aprobaste" onVolver={volver} />}
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
    >
      {cuerpo}
    </Pantalla>
  );
}
