// Paz y salvo en la app (N1-A): la lista de un contrato con descargar y verificar (arrendador e
// inquilino) y, solo para el arrendador, "Emitir paz y salvo". La app no decide si procede: lo decide el
// servidor y aquí solo se explica su respuesta. La fecha de corte es un día calendario (medianoche UTC).

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EstadoContratoApi } from '../../api/contratos';
import {
  obtenerPazYSalvo,
  obtenerPazYSalvoInquilino,
  type PazYSalvo,
  type PazYSalvoVista,
} from '../../api/recibos';
import { useEmitirPazYSalvo, usePazYSalvo, usePazYSalvoInquilino } from '../../consultas/recibos';
import { fuentes, v5 } from '../../tema';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { Boton } from '../Boton';
import { confirmarAccion } from '../contratos/AccionesContrato';
import { EsqueletoCarga } from '../EsqueletoCarga';
import { ErrorConReintento } from '../v5/ErrorConReintento';
import { Titular } from '../v5/Titular';
import { abrirVerificacion, useDescarga } from './Recibos';

/** Lo que dice el aviso antes de emitir: qué certifica y qué no. */
export const AVISO_EMITIR_PAZ_Y_SALVO =
  'Certifica que el inquilino está al día en cánones hasta hoy. No cubre servicios públicos, administración, daños ni depósito.';

/** Estados del contrato con los que el arrendador puede emitirlo (el servidor decide igual). */
const ESTADOS_QUE_ADMITEN: readonly EstadoContratoApi[] = [
  'ACTIVO',
  'VENCIDO',
  'TERMINADO_ANTICIPADAMENTE',
];

const nombreArchivoPazYSalvo = (etiqueta: string) => `paz-y-salvo-${etiqueta}.pdf`;

function FilaPazYSalvo({
  doc,
  obtener,
}: {
  doc: PazYSalvoVista;
  /** Vuelve a pedir el documento (la URL firmada caduca): se usa justo antes de descargar. */
  obtener: (documentoId: string) => Promise<PazYSalvo>;
}) {
  const descarga = useDescarga();
  const [fallo, setFallo] = useState<string | null>(null);

  async function verificar() {
    setFallo(await abrirVerificacion(doc.url_verificacion));
  }

  return (
    <View style={estilos.fila}>
      <Text style={estilos.titulo}>{doc.etiqueta}</Text>
      <Text style={estilos.nota}>{`Corte ${formatearFechaCorta(doc.fecha_corte)}`}</Text>
      {doc.anulado ? <Text style={estilos.anulado}>Anulado</Text> : null}
      <View style={estilos.acciones}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Descargar ${doc.etiqueta}`}
          accessibilityState={{ busy: descarga.ocupado }}
          disabled={descarga.ocupado}
          onPress={() =>
            void descarga.descargar(
              () => obtener(doc.id),
              (fresco) => nombreArchivoPazYSalvo(fresco.etiqueta),
              'Compartir paz y salvo',
            )
          }
          style={estilos.accion}
        >
          <Text style={estilos.textoAccion}>{descarga.ocupado ? 'Descargando…' : 'Descargar'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Verificar ${doc.etiqueta}`}
          onPress={() => void verificar()}
          style={estilos.accion}
        >
          <Text style={estilos.textoAccion}>Verificar</Text>
        </Pressable>
      </View>
      {descarga.mensaje || fallo ? <Aviso mensaje={descarga.mensaje ?? fallo ?? ''} /> : null}
    </View>
  );
}

function ListaPazYSalvo({
  consulta,
  obtener,
  textoVacio,
}: {
  consulta: {
    data: PazYSalvoVista[] | undefined;
    isPending: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  obtener: (documentoId: string) => Promise<PazYSalvo>;
  textoVacio: string;
}) {
  const { data, isPending, error, refetch } = consulta;
  if (data === undefined) {
    return isPending ? (
      <EsqueletoCarga filas={1} />
    ) : (
      <ErrorConReintento error={error} onReintentar={() => void refetch()} />
    );
  }
  if (data.length === 0) {
    return <Text style={estilos.nota}>{textoVacio}</Text>;
  }
  return (
    <View testID="lista-paz-y-salvo">
      {data.map((doc) => (
        <FilaPazYSalvo key={doc.id} doc={doc} obtener={obtener} />
      ))}
    </View>
  );
}

/** "Paz y salvo" del portal del inquilino: solo lectura (regla 37: el inquilino no lo emite). */
export function PazYSalvoInquilino({ contratoId }: { contratoId: string }) {
  const consulta = usePazYSalvoInquilino(contratoId);
  return (
    <View testID="seccion-paz-y-salvo" style={estilos.seccion}>
      <Titular nivel="seccion">Paz y salvo</Titular>
      <ListaPazYSalvo
        consulta={consulta}
        obtener={(documentoId) => obtenerPazYSalvoInquilino(contratoId, documentoId)}
        textoVacio="Tu arrendador puede emitirte un paz y salvo cuando estés al día."
      />
    </View>
  );
}

/** "Emitir paz y salvo": confirmación, doble toque bloqueado y cada 409 explicado por su motivo. */
function EmitirPazYSalvo({ contratoId }: { contratoId: string }) {
  const router = useRouter();
  const emision = useEmitirPazYSalvo(contratoId);
  const ocupado = emision.fase === 'enviando' || emision.fase === 'verificando';

  function pedir() {
    if (emision.fase !== 'inactivo') return;
    confirmarAccion('Emitir paz y salvo', AVISO_EMITIR_PAZ_Y_SALVO, 'Emitir', () => {
      void emision.emitir();
    });
  }

  return (
    <View style={estilos.grupo}>
      {emision.emitido ? (
        <Aviso
          tono="exito"
          mensaje={
            emision.emitido.nuevo
              ? `Paz y salvo ${emision.emitido.etiqueta} emitido`
              : 'Ya emitiste el paz y salvo de hoy'
          }
        />
      ) : null}
      {emision.error ? <Aviso mensaje={emision.error.mensaje} /> : null}
      {emision.error?.motivo === 'PAGO_EN_REVISION' ? (
        <Boton
          titulo="Ir a Validar pagos"
          variante="secundario"
          ancho="completo"
          onPress={() => router.push('/pagos-arrendador')}
        />
      ) : null}
      {emision.fase === 'incierto' ? (
        <Boton
          titulo="Verificar"
          variante="secundario"
          ancho="completo"
          onPress={() => void emision.verificar()}
        />
      ) : (
        <Boton
          titulo="Emitir paz y salvo"
          tituloCargando={emision.fase === 'verificando' ? 'Verificando…' : 'Emitiendo…'}
          variante="acento"
          ancho="completo"
          cargando={ocupado}
          onPress={pedir}
        />
      )}
    </View>
  );
}

/**
 * "Paz y salvo" de un contrato del arrendador: la lista y, con el contrato ACTIVO, VENCIDO o
 * TERMINADO_ANTICIPADAMENTE, el botón para emitirlo. Sin conocer el estado del contrato no se ofrece.
 */
export function PazYSalvoArrendador({
  contratoId,
  estadoContrato,
}: {
  contratoId: string;
  estadoContrato: EstadoContratoApi | undefined;
}) {
  const consulta = usePazYSalvo(contratoId);
  return (
    <View testID="seccion-paz-y-salvo" style={estilos.seccion}>
      <Titular nivel="seccion">Paz y salvo</Titular>
      <ListaPazYSalvo
        consulta={consulta}
        obtener={(documentoId) => obtenerPazYSalvo(contratoId, documentoId)}
        textoVacio="Aún no has emitido paz y salvo."
      />
      {estadoContrato && ESTADOS_QUE_ADMITEN.includes(estadoContrato) ? (
        <EmitirPazYSalvo contratoId={contratoId} />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  seccion: { gap: 12 },
  grupo: { gap: 12 },
  fila: { gap: 2, paddingVertical: 12, borderTopWidth: 1, borderTopColor: v5.colores.divisor },
  titulo: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  nota: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  anulado: { fontFamily: fuentes.extranegrita, fontSize: 14, color: v5.colores.ladrilloTexto },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 },
  accion: { minHeight: v5.medidas.areaTactil, justifyContent: 'center' },
  textoAccion: { fontFamily: fuentes.extranegrita, fontSize: 15, color: v5.colores.tinta },
});
