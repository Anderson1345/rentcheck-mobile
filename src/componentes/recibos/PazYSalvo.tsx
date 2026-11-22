// Paz y salvo en la app (N1-A): la lista de un contrato con descargar y verificar (arrendador e
// inquilino) y, solo para el arrendador, "Emitir paz y salvo". La app no decide si procede: lo decide el
// servidor y aquí solo se explica su respuesta. La fecha de corte es un día calendario (medianoche UTC).

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { EstadoContratoApi } from '../../api/contratos';
import { mensajeDeError } from '../../api/errores';
import {
  obtenerPazYSalvo,
  obtenerPazYSalvoInquilino,
  type PazYSalvo,
  type PazYSalvoVista,
} from '../../api/recibos';
import {
  useEmitirPazYSalvo,
  usePazYSalvo,
  usePazYSalvoInquilino,
} from '../../consultas/recibos';
import { colores, coloresEstado, conAlfa, espaciado, radios } from '../../tema';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { Boton } from '../Boton';
import { confirmarAccion } from '../contratos/AccionesContrato';
import { EsqueletoCarga } from '../EsqueletoCarga';
import { FilaLista } from '../FilaLista';
import { Superficie } from '../Superficie';
import { Texto } from '../Texto';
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

function ChipAnulado() {
  const tono = coloresEstado.peligro;
  return (
    <View style={[estilos.chip, { backgroundColor: conAlfa(tono.senal, 0.12) }]}>
      <Texto variante="etiqueta" color={tono.texto}>
        Anulado
      </Texto>
    </View>
  );
}

function FilaPazYSalvo({
  doc,
  separador,
  obtener,
}: {
  doc: PazYSalvoVista;
  separador: boolean;
  /** Vuelve a pedir el documento (la URL firmada caduca): se usa justo antes de descargar. */
  obtener: (documentoId: string) => Promise<PazYSalvo>;
}) {
  const descarga = useDescarga();
  const [fallo, setFallo] = useState<string | null>(null);

  async function verificar() {
    setFallo(await abrirVerificacion(doc.url_verificacion));
  }

  return (
    <View>
      <FilaLista
        icono="documento"
        titulo={doc.etiqueta}
        subtitulo={`Corte ${formatearFechaCorta(doc.fecha_corte)}`}
        valor={doc.anulado ? <ChipAnulado /> : undefined}
        separador={separador}
      />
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
          <Texto variante="etiqueta" color={colores.tintaCapa}>
            {descarga.ocupado ? 'Descargando…' : 'Descargar'}
          </Texto>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Verificar ${doc.etiqueta}`}
          onPress={() => void verificar()}
          style={estilos.accion}
        >
          <Texto variante="etiqueta" color={colores.tintaCapa}>
            Verificar
          </Texto>
        </Pressable>
      </View>
      {descarga.mensaje || fallo ? (
        <View style={estilos.error}>
          <Aviso mensaje={descarga.mensaje ?? fallo ?? ''} />
        </View>
      ) : null}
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
      <>
        <Aviso mensaje={mensajeDeError(error)} />
        <Boton
          titulo="Reintentar"
          variante="secundario"
          ancho="completo"
          onPress={() => void refetch()}
        />
      </>
    );
  }
  if (data.length === 0) {
    return (
      <Texto variante="cuerpo" color={colores.textoSecundario}>
        {textoVacio}
      </Texto>
    );
  }
  return (
    <View testID="lista-paz-y-salvo">
      <Superficie relleno="ninguno">
        {data.map((doc, indice) => (
          <FilaPazYSalvo key={doc.id} doc={doc} separador={indice > 0} obtener={obtener} />
        ))}
      </Superficie>
    </View>
  );
}

/** "Paz y salvo" del portal del inquilino: solo lectura (regla 37: el inquilino no lo emite). */
export function PazYSalvoInquilino({ contratoId }: { contratoId: string }) {
  const consulta = usePazYSalvoInquilino(contratoId);
  return (
    <View testID="seccion-paz-y-salvo" style={estilos.seccion}>
      <Texto variante="tituloSeccion" accessibilityRole="header">
        Paz y salvo
      </Texto>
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
      <Texto variante="tituloSeccion" accessibilityRole="header">
        Paz y salvo
      </Texto>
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
  seccion: { gap: espaciado.sm },
  grupo: { gap: espaciado.xs },
  acciones: {
    flexDirection: 'row',
    gap: espaciado.md,
    paddingHorizontal: espaciado.md,
    paddingBottom: espaciado.xs,
  },
  accion: { minHeight: 44, justifyContent: 'center' },
  error: { paddingHorizontal: espaciado.md, paddingBottom: espaciado.sm },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radios.pildora,
  },
});
