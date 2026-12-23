import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { obtenerReciboInquilino } from '@/api/recibos';
import { Aviso } from '@/componentes/Aviso';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { HojaRecibo, nombreArchivoRecibo, useDescarga } from '@/componentes/recibos/Recibos';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { FilaNavegacion } from '@/componentes/v5/FilaNavegacion';
import { PantallaV5, useVolver } from '@/componentes/v5/PantallaV5';
import { Ventana } from '@/componentes/v2/Ventana';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useEstadoCuentaInquilino, useRefrescarSiNoEncontrado } from '@/consultas/inquilino';
import { clavesRecibos, useRecibosInquilino } from '@/consultas/recibos';
import { mesDePeriodo } from '@/contratos/acciones';
import { useNombreDeUnidad } from '@/inquilino/ContratoSeleccionado';
import { selloDeRecibo } from '@/pagos/presentacion';
import { centavosAPesosTexto } from '@/utilidades/dinero';

const TITULO = 'Mis recibos';
const RESPALDO = '/mi-panel';

// Mis recibos (N1-A; v5, filas de cuaderno): los pagos aprobados del contrato, del más reciente al más antiguo
// (lo ordena el servidor). Con recibo, tocar la fila lo abre en papel (se pide de nuevo); sin él, "Generar
// recibo" lo crea (el servidor lo emite al pedirlo) y lo descarga. La URL firmada nunca se guarda.
export default function MisRecibos() {
  const cliente = useQueryClient();
  // `pagoId` (opcional): el asistente (ASIS-A1) lleva directo al recibo de ese pago.
  const { id, pagoId } = useLocalSearchParams<{ id: string; pagoId?: string }>();
  const consulta = useRecibosInquilino(id);
  const { data, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  const noEncontrado = useRefrescarSiNoEncontrado(error);
  // Solo para el sello (pagado o abono): si no carga, el papel va sin sello.
  const cuenta = useEstadoCuentaInquilino(id);
  const unidad = useNombreDeUnidad(id);
  const [abierto, setAbierto] = useState<string | null>(pagoId ? pagoId : null);
  const [generando, setGenerando] = useState<string | null>(null);
  const descarga = useDescarga();
  const volver = useVolver(RESPALDO);

  /** "Generar recibo": pedirlo lo crea; la lista se vuelve a leer y se descarga con la URL recién pedida. */
  async function generar(pago: string) {
    if (generando !== null) return;
    setGenerando(pago);
    try {
      await descarga.descargar(
        async () => {
          const recibo = await obtenerReciboInquilino(id, pago);
          void cliente.invalidateQueries({ queryKey: clavesRecibos.recibosInquilino(id) });
          return recibo;
        },
        (recibo) => nombreArchivoRecibo(recibo.etiqueta),
        'Compartir recibo',
      );
    } finally {
      setGenerando(null);
    }
  }

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado || data === undefined) {
    return (
      <PantallaV5 titulo={TITULO} respaldo={RESPALDO}>
        {noEncontrado ? (
          <ContratoNoEncontrado textoBoton="Volver" onPress={volver} />
        ) : isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </PantallaV5>
    );
  }

  const elegido = data.find((p) => p.pago_id === abierto);
  return (
    <PantallaV5 titulo={TITULO} ceja={unidad} respaldo={RESPALDO}>
      {descarga.mensaje ? <Aviso mensaje={descarga.mensaje} /> : null}
      {data.length === 0 ? (
        <EstadoVacio
          titulo="Aún no hay recibos"
          detalle="Cuando tu arrendador apruebe un pago, aquí aparecerá su recibo."
        />
      ) : (
        <View testID="lista-recibos">
          {data.map((pago) => (
            <FilaNavegacion
              key={pago.pago_id}
              objeto={<Ventana estado="pagado" tamano="lista" />}
              titulo={mesDePeriodo(pago.periodo)}
              detalle={
                pago.recibo
                  ? pago.recibo.etiqueta
                  : generando === pago.pago_id
                    ? 'Generando recibo…'
                    : 'Generar recibo'
              }
              valor={centavosAPesosTexto(pago.monto_centavos)}
              rol="button"
              onPress={() => (pago.recibo ? setAbierto(pago.pago_id) : void generar(pago.pago_id))}
            />
          ))}
        </View>
      )}
      {abierto ? (
        <HojaRecibo
          contratoId={id}
          pagoId={abierto}
          pago={elegido}
          sello={elegido ? selloDeRecibo(elegido, data, cuenta.data?.periodos) : null}
          alCerrar={() => setAbierto(null)}
        />
      ) : null}
    </PantallaV5>
  );
}
