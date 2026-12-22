// Piezas de lectura de un contrato que comparten el arrendador (E5) y el inquilino (E6): la lista de
// documentos con "Ver y compartir" y el estado de cuenta. Cada rol pasa su consulta y su ruta.

import { type ReactNode, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  DocumentoContrato,
  EstadoCuenta,
  PeriodoCuenta,
  ResumenAviso,
  ResumenTerminacionContrato,
  RolContrato,
} from '../../api/contratos';
import { detalleTecnico } from '../../api/errores';
import { ETIQUETA_DOCUMENTO, nombreArchivoDocumento } from '../../contratos/lectura';
import { mesDePeriodo } from '../../contratos/acciones';
import { colores, espaciado, fuentes, v5 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { descargarYCompartir } from '../../utilidades/documentos';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { ChipEstado } from '../ChipEstado';
import { DetalleTecnico } from '../DetalleTecnico';
import { EsqueletoCarga } from '../EsqueletoCarga';
import { FilaLista } from '../FilaLista';
import { Superficie } from '../Superficie';
import { Texto } from '../Texto';
import { Ceja } from '../v5/Ceja';
import { ErrorConReintento } from '../v5/ErrorConReintento';
import { EstadoVacio } from '../v5/EstadoVacio';
import { IconoV5 } from '../v5/iconos/IconoV5';
import { Papel } from '../v5/Papel';
import { Titular } from '../v5/Titular';

type EstadoDoc = 'descargando' | 'noDisponible' | 'error';

interface PropsDocumentos {
  contratoId: string;
  /** Lo que necesita de una consulta (acepta una de TanStack Query o los datos ya cargados). */
  consulta: {
    data?: DocumentoContrato[];
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  /** Lista fresca del rol (la URL firmada caduca: se pide justo antes de descargar). */
  pedirLista: (contratoId: string) => Promise<DocumentoContrato[]>;
  /** Debajo de la lista (el arrendador pone aquí "¿Falta un documento? Generar"). */
  pie?: ReactNode;
}

/**
 * El contrato vigente (la última versión del original; las correcciones generan otra) y el resto, del más
 * reciente al más antiguo. Un otrosí no reemplaza a otro: solo el original tiene versiones reemplazadas.
 */
export function ordenarDocumentos(documentos: readonly DocumentoContrato[]) {
  const recientes = [...documentos].sort((x, y) => y.version - x.version);
  const vigente = recientes.find((d) => d.tipo === 'CONTRATO_ORIGINAL') ?? null;
  return { vigente, demas: recientes.filter((d) => d !== vigente) };
}

/**
 * Documentos del contrato de los dos roles: el contrato vigente como papel y los demás en filas, cada uno
 * con «Ver y compartir».
 */
export function SeccionDocumentos({ contratoId, consulta, pedirLista, pie }: PropsDocumentos) {
  const documentos = consulta;
  const [estados, setEstados] = useState<Record<string, EstadoDoc | undefined>>({});
  const [fallos, setFallos] = useState<Record<string, string | null>>({});
  // Un documento que se está descargando no se vuelve a pedir.
  const enVuelo = useRef(new Set<string>());

  const poner = (docId: string, estado: EstadoDoc | undefined) =>
    setEstados((actual) => ({ ...actual, [docId]: estado }));

  /** La URL firmada caduca: se pide la lista fresca justo antes de descargar. No se guarda ni se registra. */
  async function verYCompartir(doc: DocumentoContrato) {
    if (enVuelo.current.has(doc.id)) return;
    enVuelo.current.add(doc.id);
    poner(doc.id, 'descargando');
    setFallos((f) => ({ ...f, [doc.id]: null }));
    try {
      const fresca = (await pedirLista(contratoId)).find((d) => d.id === doc.id);
      if (!fresca?.url_firmada) {
        poner(doc.id, 'noDisponible');
        return;
      }
      await descargarYCompartir(
        fresca.url_firmada,
        nombreArchivoDocumento(contratoId, doc.version),
      );
      poner(doc.id, undefined);
    } catch (falla) {
      poner(doc.id, 'error');
      setFallos((f) => ({
        ...f,
        [doc.id]: detalleTecnico(falla),
      }));
    } finally {
      enVuelo.current.delete(doc.id);
    }
  }

  const { vigente, demas } = ordenarDocumentos(documentos.data ?? []);
  const linea = (doc: DocumentoContrato) =>
    `Versión ${doc.version} · ${formatearFechaCorta(doc.generado_en)}`;

  /** La acción de un documento: descargar, reintentar o decir que el archivo no está. */
  function accion(doc: DocumentoContrato) {
    const estado = estados[doc.id];
    if (doc.url_firmada === null || estado === 'noDisponible') {
      return <Text style={estilos.nota}>Archivo no disponible</Text>;
    }
    const descargando = estado === 'descargando';
    const titulo = descargando
      ? 'Descargando…'
      : estado === 'error'
        ? 'Reintentar'
        : 'Ver y compartir';
    return (
      <>
        {estado === 'error' ? (
          <>
            <Aviso mensaje="No pudimos descargar el documento. Inténtalo de nuevo." />
            <DetalleTecnico detalle={fallos[doc.id] ?? null} />
          </>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${titulo}: ${ETIQUETA_DOCUMENTO[doc.tipo]}, versión ${doc.version}`}
          accessibilityState={{ busy: descargando, disabled: descargando }}
          disabled={descargando}
          onPress={() => void verYCompartir(doc)}
          style={estilos.abrir}
        >
          <IconoV5 nombre="descarga" tamano={18} />
          <Text style={estilos.textoAbrir}>{titulo}</Text>
        </Pressable>
      </>
    );
  }

  return (
    <View style={estilos.grupo}>
      {documentos.isPending ? <EsqueletoCarga filas={2} /> : null}
      {documentos.isError && documentos.data === undefined ? (
        <ErrorConReintento
          error={documentos.error}
          onReintentar={() => void documentos.refetch()}
        />
      ) : null}
      {documentos.data?.length === 0 ? <EstadoVacio titulo="Aún no hay documentos." /> : null}
      <View testID="lista-documentos" style={estilos.grupo}>
        {vigente ? (
          <Papel testID="documento-vigente" estiloContenido={estilos.papel}>
            <Ceja>Versión vigente</Ceja>
            <Titular nivel="seccion">{ETIQUETA_DOCUMENTO[vigente.tipo]}</Titular>
            <Text style={estilos.nota}>{linea(vigente)}</Text>
            {accion(vigente)}
          </Papel>
        ) : null}
        {demas.length > 0 ? (
          <View>
            {demas.map((doc) => (
              <View key={doc.id} style={estilos.fila}>
                <Text style={estilos.tituloFila}>{ETIQUETA_DOCUMENTO[doc.tipo]}</Text>
                <Text style={estilos.nota}>{linea(doc)}</Text>
                {doc.tipo === 'CONTRATO_ORIGINAL' ? (
                  <Text style={estilos.nota}>La reemplazó una versión posterior</Text>
                ) : null}
                {accion(doc)}
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {pie}
    </View>
  );
}

const ROL: Record<RolContrato, string> = { ARRENDADOR: 'el arrendador', INQUILINO: 'el inquilino' };

/** Texto informativo de la terminación anticipada (solicitada o confirmada). */
function textoTerminacion(t: ResumenTerminacionContrato): string {
  const confirmada = t.estado === 'CONFIRMADA';
  const quien = confirmada ? t.confirmada_por : t.solicitada_por;
  const cuando = confirmada ? t.confirmada_en : null;
  return `Terminación anticipada ${confirmada ? 'confirmada' : 'solicitada'}${quien ? ` por ${ROL[quien]}` : ''}${cuando ? ` el ${formatearFechaCorta(cuando)}` : ''}${t.fecha_efectiva ? `. Fecha efectiva: ${formatearFechaCorta(t.fecha_efectiva)}` : ''}.${t.motivo ? ` Motivo: ${t.motivo}` : ''}`;
}

/** Información de solo lectura sobre el aviso de no renovación y la terminación anticipada. */
export function AvisosContrato({
  aviso,
  terminacion,
}: {
  aviso: ResumenAviso | undefined;
  terminacion: ResumenTerminacionContrato | undefined;
}) {
  return (
    <>
      {aviso && aviso.estado === 'DADO' ? (
        <Aviso
          tono="informacion"
          mensaje={`Aviso de no renovación dado por ${aviso.dado_por ? ROL[aviso.dado_por] : 'una de las partes'}${aviso.dado_en ? ` el ${formatearFechaCorta(aviso.dado_en)}` : ''}.${aviso.motivo ? ` Motivo: ${aviso.motivo}` : ''}`}
        />
      ) : null}
      {terminacion && terminacion.estado !== 'NINGUNA' ? (
        <Aviso tono="informacion" mensaje={textoTerminacion(terminacion)} />
      ) : null}
    </>
  );
}

const ESTADO_PAGO = { al_dia: 'AL_DIA', en_mora: 'EN_MORA', pendiente: 'PENDIENTE' } as const;

/** Fila de un período. `accion` va debajo del estado (p. ej. "Reportar pago" del inquilino). */
export function FilaPeriodo({
  p,
  separador,
  accion,
}: {
  p: PeriodoCuenta;
  separador: boolean;
  accion?: ReactNode;
}) {
  return (
    <FilaLista
      titulo={mesDePeriodo(p.periodo)}
      separador={separador}
      valor={centavosAPesosTexto(p.canonVigenteCentavos)}
      detalle={
        <View style={estilos.detalle}>
          <Texto variante="secundario" color={colores.textoSecundario}>
            {`Fecha límite ${formatearFechaCorta(p.fechaLimite)}`}
          </Texto>
          <ChipEstado tipo="periodo" estado={p.estado} />
          {p.estado === 'PARCIAL' ? (
            <Texto variante="secundario" color={colores.textoSecundario}>
              {`Aprobado ${centavosAPesosTexto(p.montoAprobadoCentavos)} de ${centavosAPesosTexto(p.canonVigenteCentavos)}`}
            </Texto>
          ) : null}
          {accion}
        </View>
      }
    />
  );
}

/**
 * Estado de cuenta ya cargado: título, estado de pago y períodos. Los valores son los del servidor.
 * `accionDe` (inquilino, R4-B) pone una acción bajo los períodos que la tienen ("Reportar pago").
 * `resumen` y `vacio` (arrendador, R4-E) reemplazan el encabezado y el texto sin períodos; el inquilino
 * no los usa, así que su pantalla queda igual.
 */
export function VistaEstadoCuenta({
  data,
  accionDe,
  resumen,
  vacio,
}: {
  data: EstadoCuenta;
  accionDe?: (periodo: PeriodoCuenta) => ReactNode;
  resumen?: ReactNode;
  vacio?: ReactNode;
}) {
  return (
    <>
      {resumen ?? (
        <Superficie style={estilos.encabezado}>
          <Texto variante="etiqueta" color={colores.textoSecundario}>
            Estado de pago
          </Texto>
          <ChipEstado tipo="pagoContrato" estado={ESTADO_PAGO[data.estadoPago]} />
        </Superficie>
      )}
      {data.periodos.length === 0 ? (
        (vacio ?? (
          <Texto variante="cuerpo" color={colores.textoSecundario}>
            Este contrato aún no tiene períodos
          </Texto>
        ))
      ) : (
        <View testID="periodos-cuenta">
          <Superficie relleno="ninguno">
            {data.periodos.map((p, indice) => (
              <FilaPeriodo key={p.periodo} p={p} separador={indice > 0} accion={accionDe?.(p)} />
            ))}
          </Superficie>
        </View>
      )}
    </>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 16 },
  encabezado: { gap: espaciado.xs },
  detalle: { gap: 4, flexShrink: 1 },
  papel: { gap: 6 },
  fila: { gap: 2, paddingVertical: 12, borderTopWidth: 1, borderTopColor: v5.colores.divisor },
  tituloFila: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  nota: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  abrir: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    minHeight: v5.medidas.areaTactil,
  },
  textoAbrir: { fontFamily: fuentes.extranegrita, fontSize: 15, color: v5.colores.tinta },
});
