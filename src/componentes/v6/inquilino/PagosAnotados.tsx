// Varios pagos que anotó quien arrienda y esperan respuesta: decir que están bien, todos o los que se dejen marcados. Lo
// que no fue así se cuenta de a uno. Cada pago se responde por aparte: si alguno no se pudo, se dice cuál.
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MENSAJES_ERROR, MENSAJE_GENERICO } from '../../../api/errores';
import { confirmarPagos, type PagoRespuesta } from '../../../api/pagos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useMisPagos } from '../../../consultas/pagos';
import { useEnvio } from '../../../consultas/useEnvio';
import { comoSePago } from '../../../pagos/desacuerdo';
import { esDeUnMes, esperaRespuesta, tituloDeLoQueCubre } from '../../../pagos/situacion';
import { plural } from '../../../panel/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { AvisoV6 } from '../Listas';
import { Casilla } from '../Opciones';
import { Pantalla } from '../Pantalla';
import type { Arriendo } from '../servicios/ConArriendo';

/** Con el año si no es de este: con tres años anotados hay tres eneros. */
const nombreDe = (p: PagoRespuesta) => {
  const anio = p.periodo.slice(0, 4);
  const deOtroAnio = esDeUnMes(p) && anio !== hoyBogota().slice(0, 4);
  return `${tituloDeLoQueCubre(p)}${deOtroAnio ? ` de ${anio}` : ''}, ${centavosAPesosTexto(p.monto_centavos)}`;
};
/** Del mes más viejo al más nuevo. */
const porMes = (a: PagoRespuesta, b: PagoRespuesta) => a.periodo.localeCompare(b.periodo);

export function PagosAnotados({ arriendo }: { arriendo: Arriendo }) {
  const { contratoId, otra } = arriendo;
  const router = useRouter();
  const volver = useVolver('/mi-panel');
  const consulta = useMisPagos(contratoId);
  useRefrescarAlEnfocar(consulta);
  const envio = useEnvio('inquilino');
  const [quitados, setQuitados] = useState<ReadonlySet<string>>(new Set());
  const [respondidos, setQuedo] = useState<{ bien: number; fallas: string[] } | null>(null);
  const [enviados, setEnviados] = useState<readonly string[]>([]);
  // La respuesta se perdió, pero en la lista ya salen confirmados: quedó hecho.
  const siQuedaron =
    envio.error !== null &&
    enviados.length > 0 &&
    enviados.every(
      (id) => consulta.data?.find((p) => p.id === id)?.respuesta_inquilino === 'CONFIRMO',
    );
  const quedo = respondidos ?? (siQuedaron ? { bien: enviados.length, fallas: [] } : null);

  if (quedo) {
    return (
      <ResultadoAccion
        dibujo="recibo"
        titulo={
          quedo.bien === 0
            ? 'No se pudo confirmar ninguno'
            : `${quedo.bien} ${plural(quedo.bien, 'pago quedó confirmado', 'pagos quedaron confirmados')}`
        }
        acciones={
          <>
            <Boton titulo="Volver al inicio" onPress={() => router.dismissTo('/mi-panel')} />
            <Boton
              variante="secundario"
              titulo="Ver mis pagos"
              onPress={() => router.dismissTo('/pagos')}
            />
          </>
        }
      >
        {quedo.bien > 0 ? <LineaResultado>{`${otra} lo ve en su cuenta.`}</LineaResultado> : null}
        {quedo.fallas.map((f) => (
          <LineaResultado key={f}>{f}</LineaResultado>
        ))}
      </ResultadoAccion>
    );
  }

  const pagos = consulta.data?.filter(esperaRespuesta).sort(porMes);
  const marcados = (pagos ?? []).filter((p) => !quitados.has(p.id));
  const marcar = (id: string, si: boolean) =>
    setQuitados((antes) => {
      const nuevos = new Set(antes);
      if (si) nuevos.delete(id);
      else nuevos.add(id);
      return nuevos;
    });

  function confirmar() {
    const ids = marcados.map((p) => p.id);
    setEnviados(ids);
    void envio.enviar(() => confirmarPagos(contratoId, ids), {
      alExito: (respuestas) => {
        const fallas = respuestas
          .filter((r) => !r.confirmado)
          .map((r) => {
            const pago = marcados.find((p) => p.id === r.pago_id);
            const porque = (r.codigo && MENSAJES_ERROR[r.codigo]) || MENSAJE_GENERICO;
            return `${pago ? nombreDe(pago) : 'Un pago'}: ${porque}`;
          });
        setQuedo({ bien: respuestas.length - fallas.length, fallas });
      },
    });
  }

  const todos = pagos !== undefined && marcados.length === pagos.length;
  return (
    <Pantalla
      testID="pagos-anotados"
      cabecera={
        <CabeceraTitulo
          titulo="¿Están bien estos pagos?"
          bajada={`Los anotó ${otra}. Quita el que no esté bien.`}
          onVolver={volver}
        />
      }
      pie={
        pagos?.length ? (
          <>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="estan-bien"
              titulo={
                todos
                  ? 'Están bien todos'
                  : marcados.length === 0
                    ? 'Marca los que están bien'
                    : marcados.length === 1
                      ? 'Está bien ese'
                      : `Están bien esos ${marcados.length}`
              }
              cargando={envio.enviando}
              tituloCargando="Enviando…"
              deshabilitado={marcados.length === 0}
              onPress={confirmar}
            />
          </>
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos={pagos !== undefined} />
      {pagos === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="los pagos que te anotaron"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : pagos.length === 0 ? (
        <EstadoVacio
          dibujo="medalla"
          titulo="No hay pagos por responder"
          detalle="Cuando te anoten uno, lo ves en Inicio."
        />
      ) : (
        <>
          <View style={{ gap: 14 }}>
            {pagos.map((p) => (
              <View key={p.id}>
                <Casilla
                  testID={`pago-${p.id}`}
                  titulo={nombreDe(p)}
                  detalle={[comoSePago(p), `el ${formatearFechaLarga(p.fecha_reportada)}`]
                    .filter(Boolean)
                    .join(', ')
                    .replace(/^./, (l) => l.toUpperCase())}
                  valor={!quitados.has(p.id)}
                  deshabilitado={envio.enviando}
                  onCambiar={(si) => marcar(p.id, si)}
                />
                <Enlace
                  testID={`no-fue-asi-${p.id}`}
                  alInicio
                  titulo="No fue así"
                  accessibilityLabel={`No fue así: ${nombreDe(p)}`}
                  deshabilitado={envio.enviando}
                  style={{ marginLeft: 48 }}
                  onPress={() =>
                    router.push({
                      pathname: '/enviado/[id]',
                      params: { id: p.id, contratoId },
                    } as unknown as Href)
                  }
                />
              </View>
            ))}
          </View>
          <AvisoV6
            dibujo="recibo"
            titulo="Los recibos ya están listos"
            texto="Decir que están bien queda con la fecha de hoy."
          />
        </>
      )}
    </Pantalla>
  );
}
