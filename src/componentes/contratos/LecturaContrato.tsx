// Piezas de lectura de un contrato que comparten el arrendador (E5) y el inquilino (E6): la lista de
// documentos con "Ver y compartir" y el estado de cuenta. Cada rol pasa su consulta y su ruta.

import { type ReactNode, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  DocumentoContrato,
  PeriodoCuenta,
  ResumenAviso,
  ResumenTerminacionContrato,
  RolContrato,
} from '../../api/contratos';
import { detalleTecnico } from '../../api/errores';
import { ETIQUETA_DOCUMENTO, nombreArchivoDocumento } from '../../contratos/lectura';
import { mesDePeriodo } from '../../contratos/acciones';
import { fuentes, v5 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { descargarYCompartir } from '../../utilidades/documentos';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { ESTADOS_PERIODO } from '../estados';
import { DetalleTecnico } from '../DetalleTecnico';
import { EsqueletoCarga } from '../EsqueletoCarga';
import { Ceja } from '../v5/Ceja';
import { Cifra } from '../v5/Cifra';
import { Ayuda, estilosPaso } from '../v5/formulario/Controles';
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

/** Un mes por pagar: hasta cuándo, cómo va y cuánto vale. Ladrillo solo si está vencido. */
export function FilaPeriodo({ p }: { p: PeriodoCuenta }) {
  const vencido = p.estado === 'VENCIDO';
  return (
    <View testID="fila-periodo" style={estilos.periodo}>
      <View style={estilos.periodoTextos}>
        <Text style={estilosPaso.titulo}>{mesDePeriodo(p.periodo)}</Text>
        <Ayuda>{`Fecha límite ${formatearFechaCorta(p.fechaLimite)}`}</Ayuda>
        <Text style={[estilos.estado, vencido && estilos.vencido]}>
          {ESTADOS_PERIODO[p.estado].etiqueta}
        </Text>
        {p.estado === 'PARCIAL' ? (
          <Ayuda>
            {`Aprobado ${centavosAPesosTexto(p.montoAprobadoCentavos)} de ${centavosAPesosTexto(p.canonVigenteCentavos)}`}
          </Ayuda>
        ) : null}
      </View>
      <Cifra tamano={16} fuerte>
        {centavosAPesosTexto(p.canonVigenteCentavos)}
      </Cifra>
    </View>
  );
}

const estilos = StyleSheet.create({
  periodo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  periodoTextos: { flex: 1, minWidth: 0, gap: 2 },
  estado: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.texto },
  vencido: { color: v5.colores.ladrilloTexto },
  grupo: { gap: 16 },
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
