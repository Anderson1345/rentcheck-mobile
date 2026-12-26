import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { ErrorApi } from '@/api/cliente';
import type { PeriodoCuenta } from '@/api/contratos';
import { NoEncontradoContrato } from '@/componentes/contratos/AccionesContrato';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Edificio, LeyendaVentanas, VENTANA_DE_ESTADO } from '@/componentes/v6/Escena';
import { AvisoV6, Dato } from '@/componentes/v6/Listas';
import { FilaSaldo } from '@/componentes/v6/existente/SaldoDeAntes';
import { DetalleDelMes } from '@/componentes/v6/pagos/DetalleDelMes';
import { VentanasGrandes } from '@/componentes/v6/pagos/VentanasGrandes';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { yaExistia } from '@/existente/reglas';
import { deudaDelContrato, enumerar, mesDelPeriodo, primerNombre } from '@/pagos/presentacion';
import { diaDePeriodo } from '@/pagos/reglas';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaAbreviada } from '@/utilidades/fechas';

/** Más meses que estos quedan detrás de «Ver meses anteriores». */
const MESES_A_LA_VISTA = 12;
/** Con más meses que estos, el aviso dice cuántos son en vez de nombrarlos. */
const MESES_NOMBRADOS = 4;

const clave = (p: PeriodoCuenta) => diaDePeriodo(p.periodo);

/** Con cuál se abre: lo que está por revisar si nadie debe; si no, el último mes pagado; si no, el último. */
function mesInicial(periodos: readonly PeriodoCuenta[], debe: boolean): string {
  const alReves = [...periodos].reverse();
  const porRevisar = debe ? undefined : periodos.find((p) => p.estado === 'EN_REVISION');
  return clave(porRevisar ?? alReves.find((p) => p.estado === 'PAGADO') ?? alReves[0]);
}

// Los pagos de una persona (v6, pantalla 40): cada mes del contrato es una ventana; tocarla dice cómo va y abre su
// recibo o su comprobante. Los meses y sus estados son los del estado de cuenta del servidor (hasta hoy: los que no
// han llegado no se dibujan). El nombre y las condiciones salen del contrato; si este falla, lo demás se ve igual.
export default function EstadoCuenta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const volver = useVolver('/pagos-arrendador');
  const cuenta = useEstadoCuenta(id);
  const contrato = useContrato(id);
  const [refrescando, setRefrescando] = useState(false);
  const [elegidoPorTi, setElegidoPorTi] = useState<string | null>(null);
  const [todos, setTodos] = useState(false);
  const { data, isPending, error } = cuenta;
  const detalle = contrato.data;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([cuenta.refetch(), contrato.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  // Un 404 manda sobre cualquier dato en caché.
  const noEncontrado = error instanceof ErrorApi && error.status === 404;
  const saldo = (
    <FilaSaldo
      saldo={data?.saldo_anterior}
      onPress={() =>
        router.push({ pathname: '/contrato/[id]/saldo', params: { id } } as unknown as Href)
      }
    />
  );
  if (noEncontrado || data === undefined || data.periodos.length === 0) {
    return (
      <Pantalla
        cabecera={<CabeceraTitulo titulo="Pagos del contrato" onVolver={volver} />}
        refrescando={refrescando}
        onRefrescar={noEncontrado ? undefined : () => void arrastrar()}
      >
        {noEncontrado ? (
          <NoEncontradoContrato />
        ) : data !== undefined ? (
          <>
            {saldo}
            <EstadoVacio
              dibujo="calendario"
              titulo="Todavía no hay meses por pagar"
              detalle={
                detalle && yaExistia(detalle) && detalle.cuentas_desde
                  ? `Las cuentas van desde ${mesDelPeriodo(detalle.cuentas_desde)}.`
                  : 'Cuando empiece el contrato, verás aquí cada mes.'
              }
            />
          </>
        ) : isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="los pagos del contrato" error={error} onReintentar={() => void cuenta.refetch()} />
        )}
      </Pantalla>
    );
  }

  const periodos = [...data.periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const deuda = deudaDelContrato(periodos);
  const debe = deuda.periodos.length > 0;
  const ocultos = todos ? 0 : Math.max(0, periodos.length - MESES_A_LA_VISTA);
  const visibles = periodos.slice(ocultos);
  // El año solo se escribe si el mismo mes sale dos veces.
  const conAnio = visibles.length > MESES_A_LA_VISTA;
  const nombreDe = (p: PeriodoCuenta) =>
    conAnio ? `${mesDelPeriodo(p.periodo)} ${p.periodo.slice(0, 4)}` : mesDelPeriodo(p.periodo);
  const elegido =
    periodos.find((p) => clave(p) === elegidoPorTi) ??
    periodos.find((p) => clave(p) === mesInicial(periodos, debe)) ??
    periodos[periodos.length - 1];

  const nombre = detalle ? primerNombre(detalle.inquilino.nombre) : null;
  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraMomento
          tema="cielo"
          recta
          onVolver={volver}
          titulo={nombre ? `Pagos de ${nombre}` : 'Pagos del contrato'}
          bajada={detalle?.unidad ? `${detalle.unidad.nombre}. Toca un mes` : 'Toca un mes'}
        >
          <Edificio>
            <VentanasGrandes
              meses={visibles.map((p) => ({
                clave: clave(p),
                nombre: nombreDe(p),
                clase: VENTANA_DE_ESTADO[p.estado],
              }))}
              elegido={clave(elegido)}
              onElegir={setElegidoPorTi}
            />
          </Edificio>
        </CabeceraMomento>
      }
      pie={
        debe ? (
          <Boton
            titulo="Cobrar"
            detalle={nombre ? `Le escribes a ${nombre}` : undefined}
            onPress={() => router.push({ pathname: '/cobrar', params: { contratoId: id } })}
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      <Grupo>
        <LeyendaVentanas />
        {ocultos > 0 ? (
          <Enlace titulo="Ver meses anteriores" onPress={() => setTodos(true)} />
        ) : null}
      </Grupo>
      <DetalleDelMes
        key={clave(elegido)}
        periodo={elegido}
        contratoId={id}
        conPrincipal={debe}
      />
      {debe ? (
        <AvisoV6
          testID="aviso-deuda"
          tono="rojo"
          dibujo="alerta"
          titulo={
            deuda.periodos.length > MESES_NOMBRADOS
              ? `Debe ${deuda.periodos.length} meses`
              : `Debe ${enumerar(deuda.periodos.map(nombreDe))}`
          }
          texto={`Son ${centavosAPesosTexto(deuda.totalCentavos)} en total.`}
        />
      ) : null}
      {saldo}
      {detalle ? (
        <Grupo>
          <Dato
            nombre="Arriendo"
            valor={`${centavosAPesosTexto(detalle.canon_centavos)}${detalle.dia_pago ? `, el día ${detalle.dia_pago} de cada mes` : ' cada mes'}`}
          />
          <Dato
            nombre={yaExistia(detalle) ? 'Arriendo desde y hasta' : 'Contrato'}
            valor={`${formatearFechaAbreviada(detalle.fecha_inicio)} a ${formatearFechaAbreviada(detalle.fecha_fin)}`}
          />
        </Grupo>
      ) : null}
    </Pantalla>
  );
}
