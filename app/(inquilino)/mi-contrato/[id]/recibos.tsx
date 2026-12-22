import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { obtenerReciboInquilino, type PagoConReciboVista } from '@/api/recibos';
import { Aviso } from '@/componentes/Aviso';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { FilaLista } from '@/componentes/FilaLista';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import {
  PantallaInquilino as PantallaPila,
  SeccionInquilino as Superficie,
  TextoInquilino as Texto,
} from '@/componentes/v2/inquilino/BaseInquilino';
import { HojaRecibo, nombreArchivoRecibo, useDescarga } from '@/componentes/recibos/Recibos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useRefrescarSiNoEncontrado } from '@/consultas/inquilino';
import { clavesRecibos, useRecibosInquilino } from '@/consultas/recibos';
import { mesDePeriodo } from '@/contratos/acciones';
import { colores, espaciado } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';

// Mis recibos (N1-A): los pagos aprobados del contrato, del más reciente al más antiguo (lo ordena el
// servidor). Con recibo, tocar la fila abre la hoja (pide el recibo de nuevo); sin él, "Generar recibo"
// lo crea (el servidor lo emite al pedirlo) y lo descarga. La URL firmada nunca se guarda.
export default function MisRecibos() {
  const router = useRouter();
  const cliente = useQueryClient();
  // `pagoId` (opcional): el asistente (ASIS-A1) lleva directo al recibo de ese pago.
  const { id, pagoId } = useLocalSearchParams<{ id: string; pagoId?: string }>();
  const consulta = useRecibosInquilino(id);
  const { data, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  const noEncontrado = useRefrescarSiNoEncontrado(error);
  const [abierto, setAbierto] = useState<string | null>(pagoId ? pagoId : null);
  const [generando, setGenerando] = useState<string | null>(null);
  const descarga = useDescarga();

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/mi-panel');
  }

  /** "Generar recibo": pedirlo lo crea; la lista se vuelve a leer y se descarga con la URL recién pedida. */
  async function generar(pagoId: string) {
    if (generando !== null) return;
    setGenerando(pagoId);
    try {
      await descarga.descargar(
        async () => {
          const recibo = await obtenerReciboInquilino(id, pagoId);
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
  if (noEncontrado) {
    return (
      <PantallaPila>
        <ContratoNoEncontrado textoBoton="Volver" onPress={volver} />
      </PantallaPila>
    );
  }
  if (data === undefined) {
    return (
      <PantallaPila>
        {isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </PantallaPila>
    );
  }

  return (
    <PantallaPila>
      {descarga.mensaje ? <Aviso mensaje={descarga.mensaje} /> : null}
      {data.length === 0 ? (
        <Superficie>
          <Texto variante="cuerpo" color={colores.textoSecundario}>
            Cuando tu arrendador apruebe un pago, aquí aparecerá su recibo.
          </Texto>
        </Superficie>
      ) : (
        <View testID="lista-recibos" style={estilos.lista}>
          <Superficie relleno="ninguno">
            {data.map((pago: PagoConReciboVista, indice) => (
              <FilaLista
                key={pago.pago_id}
                icono="documento"
                titulo={mesDePeriodo(pago.periodo)}
                subtitulo={pago.recibo ? pago.recibo.etiqueta : 'Generar recibo'}
                valor={centavosAPesosTexto(pago.monto_centavos)}
                separador={indice > 0}
                conChevron
                onPress={() =>
                  pago.recibo ? setAbierto(pago.pago_id) : void generar(pago.pago_id)
                }
              />
            ))}
          </Superficie>
        </View>
      )}
      {abierto ? (
        <HojaRecibo contratoId={id} pagoId={abierto} alCerrar={() => setAbierto(null)} />
      ) : null}
    </PantallaPila>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: espaciado.xs },
});
