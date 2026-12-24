import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import type { PagoRespuesta } from '@/api/pagos';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import type { NombreDibujo } from '@/componentes/v6/dibujos';
import { nombreDelMes } from '@/componentes/v6/inquilino/formato';
import { Fila, type TonoV6 } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useRefrescarSiNoEncontrado } from '@/consultas/inquilino';
import { useMisPagos } from '@/consultas/pagos';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { ordinalDeEnvio, plegarReemplazados, textoReemplazados } from '@/pagos/historial';
import { textoMotivoRechazo } from '@/pagos/reglas';

const ASPECTO: Record<
  PagoRespuesta['estado'],
  { dibujo: NombreDibujo; texto: string; tono?: TonoV6 }
> = {
  PENDIENTE: { dibujo: 'recibosolo', texto: 'Por revisar', tono: 'azul' },
  APROBADO: { dibujo: 'recibo', texto: 'Aprobado', tono: 'verde' },
  RECHAZADO: { dibujo: 'calendario_x', texto: 'No lo aprobaron', tono: 'rojo' },
  REEMPLAZADO: { dibujo: 'recibosolo', texto: 'Enviaste otro después' },
};

// Todo lo que se ha enviado de un contrato (v6, pantalla 75), del mes más nuevo al más viejo. Los comprobantes que se
// reemplazaron quedan plegados.
export default function Enviados() {
  const router = useRouter();
  const { contratoId } = useLocalSearchParams<{ contratoId?: string }>();
  const { lista, contratoId: elegido } = useContratoSeleccionado();
  const volver = useVolver('/pagos');
  const id = contratoId ?? elegido;
  const contrato = lista.data?.find((c) => c.id === id);
  const conPagos = contrato?.estado !== 'PROGRAMADO' && contrato?.estado !== 'CANCELADO';
  const pagos = useMisPagos(id ?? '', contrato !== undefined && conPagos);
  useRefrescarAlEnfocar(pagos);
  const noEncontrado =
    useRefrescarSiNoEncontrado(pagos.error) || (lista.data !== undefined && !contrato);
  const [refrescando, setRefrescando] = useState(false);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await pagos.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  const datos = contrato && !conPagos ? [] : pagos.data;
  const anios = new Set((datos ?? []).map((p) => p.periodo.slice(0, 4)));
  const abrir = (pagoId: string) =>
    router.push({
      pathname: '/enviado/[id]',
      params: { id: pagoId, contratoId: id ?? '' },
    } as unknown as Href);
  const fila = (pago: PagoRespuesta) => {
    const mes = nombreDelMes(pago.periodo);
    const envio = ordinalDeEnvio(pago, datos ?? []);
    const { dibujo, texto, tono } = ASPECTO[pago.estado];
    const motivo =
      pago.estado === 'RECHAZADO'
        ? textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo).motivo
        : null;
    return (
      <Fila
        key={pago.id}
        testID={`pago-historial-${pago.id}`}
        dibujo={dibujo}
        titulo={[
          anios.size > 1 ? `${mes} de ${pago.periodo.slice(0, 4)}` : mes,
          envio ? `${envio} envío` : null,
        ]
          .filter(Boolean)
          .join(', ')}
        detalle={motivo ? `${texto}. ${motivo}` : texto}
        tono={tono}
        onPress={() => abrir(pago.id)}
      />
    );
  };

  let cuerpo;
  if (noEncontrado) cuerpo = <ContratoNoEncontrado />;
  else if (lista.data === undefined && !lista.isPending) {
    cuerpo = <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />;
  } else if (datos === undefined) {
    cuerpo =
      pagos.isPending || lista.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento error={pagos.error} onReintentar={() => void pagos.refetch()} />
      );
  } else if (datos.length === 0) {
    cuerpo = (
      <EstadoVacio
        dibujo="sobre"
        titulo="Aún no has enviado comprobantes"
        detalle="Cuando envíes uno, verás aquí si lo aprobaron."
      />
    );
  } else {
    cuerpo = (
      <Grupo testID="historial-enviado">
        {plegarReemplazados(datos).map((e) =>
          e.tipo === 'pago' ? (
            fila(e.pago)
          ) : (
            <Reemplazados key={`reemplazados-${e.periodo}`} cuantos={e.pagos.length}>
              {e.pagos.map(fila)}
            </Reemplazados>
          ),
        )}
      </Grupo>
    );
  }

  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={datos === undefined ? undefined : () => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo="Lo que has enviado"
          bajada={
            contrato ? `Comprobantes de ${contrato.unidad.nombre}` : 'Comprobantes de este contrato'
          }
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={datos !== undefined} />
      {cuerpo}
    </Pantalla>
  );
}

function Reemplazados({ cuantos, children }: { cuantos: number; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const texto = textoReemplazados(cuantos);
  return (
    <>
      <Enlace
        alInicio
        titulo={abierto ? `Ocultar ${texto}` : `Ver ${texto}`}
        onPress={() => setAbierto((v) => !v)}
      />
      {abierto ? children : null}
    </>
  );
}
