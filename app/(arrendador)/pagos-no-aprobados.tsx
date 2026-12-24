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
import { Apoyo } from '@/componentes/v6/Textos';
import { usePagos } from '@/consultas/pagos';
import {
  conMayuscula,
  mesDelPeriodo,
  textoPeriodoDeRechazado,
} from '@/pagos/presentacion';
import { textoMotivoRechazo } from '@/pagos/reglas';
import { centavosAPesosTexto } from '@/utilidades/dinero';

function FilaNoAprobado({ pago, orden }: { pago: PagoRespuesta; orden: number }) {
  const router = useRouter();
  const { inquilino, unidad } = pago.contrato;
  const { motivo, mensaje } = textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo);
  const que = `${conMayuscula(mesDelPeriodo(pago.periodo))}, ${centavosAPesosTexto(pago.monto_centavos)}`;
  const lineas = [que, motivo, mensaje, textoPeriodoDeRechazado(pago.periodo_cuenta)].filter(
    (l): l is string => Boolean(l),
  );
  return (
    <Fila
      testID="fila-rechazado"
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
  const [refrescando, setRefrescando] = useState(false);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  let cuerpo;
  if (consulta.data === undefined) {
    cuerpo = consulta.isPending ? (
      <Esqueleto filas={3} />
    ) : (
      <ErrorConReintento error={consulta.error} onReintentar={() => void consulta.refetch()} />
    );
  } else if (consulta.data.length === 0) {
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
        <Grupo testID="lista-rechazados">
          {consulta.data.map((p, i) => (
            <FilaNoAprobado key={p.id} pago={p} orden={i} />
          ))}
        </Grupo>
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
