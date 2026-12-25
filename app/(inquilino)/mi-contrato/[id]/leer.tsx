import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import type { DocumentoContrato } from '@/api/contratos';
import { type ContratoInquilinoDetalle, listarDocumentosInquilino } from '@/api/inquilino';
import { Aviso } from '@/componentes/Aviso';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { ordenarDocumentos } from '@/componentes/contratos/LecturaContrato';
import { useVerDocumento } from '@/componentes/contratos/useVerDocumento';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { HojaContrato } from '@/componentes/v6/contratos/HojaContrato';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useDetalleInquilino } from '@/consultas/inquilino';
import { ETIQUETA_DOCUMENTO } from '@/contratos/lectura';
import { clausulasDelContrato } from '@/contratos/presentacion';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { primerNombre } from '@/pagos/presentacion';
import { yaExistia } from '@/existente/reglas';
import { useSesion } from '@/sesion/SesionProvider';
import { formatearFechaLarga } from '@/utilidades/fechas';

const NO_DISPONIBLE = 'Archivo no disponible';

// El contrato para leer y enviar, del lado del inquilino (v6, pantalla 78): sus datos en papel y el PDF firmado por el
// servidor. La lista sale del detalle; la URL firmada se pide fresca justo antes de descargar y nunca se guarda.
export default function LeerContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato
      id={id}
      titulo="Tu contrato"
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
    >
      {(contrato) => <Leer contrato={contrato} />}
    </CargaContrato>
  );
}

function Leer({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  const volver = useVolver('/mi-panel');
  const { usuario } = useSesion();
  const { lista } = useContratoSeleccionado();
  const resumen = lista.data?.find((x) => x.id === c.contratoId);
  const { ver, estadoDe, falloDe } = useVerDocumento(c.contratoId, listarDocumentosInquilino);
  const { vigente, demas } = ordenarDocumentos(c.documentos);
  const existia = yaExistia(c);
  const nombre = usuario?.nombre ?? '';
  const arrendador = c.arrendador?.nombre;

  const nombreDe = (doc: DocumentoContrato) =>
    `${ETIQUETA_DOCUMENTO[doc.tipo]}, versión ${doc.version}`;
  const fallo = (doc: DocumentoContrato) =>
    estadoDe(doc) === 'error' ? (
      <>
        <Aviso mensaje="No pudimos descargar el documento. Inténtalo de nuevo." />
        <DetalleTecnico detalle={falloDe(doc)} />
      </>
    ) : null;

  const estado = vigente ? estadoDe(vigente) : 'noDisponible';
  const titulo = estado === 'error' ? 'Reintentar' : 'Ver o enviar el PDF';
  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="ambarSuave"
          titulo={existia ? 'El acuerdo' : 'Tu contrato'}
          bajada={
            existia
              ? 'Registrado, sin contrato de RentCheck'
              : arrendador
                ? `El mismo que tiene ${primerNombre(arrendador)}`
                : 'Con todos sus datos'
          }
          onVolver={volver}
        />
      }
      pie={
        vigente && estado !== 'noDisponible' ? (
          <Boton
            testID="ver-contrato"
            titulo={titulo}
            tituloCargando="Descargando…"
            icono="compartir"
            cargando={estado === 'descargando'}
            accessibilityLabel={`${titulo}: ${nombreDe(vigente)}`}
            onPress={() => void ver(vigente)}
          />
        ) : undefined
      }
    >
      <HojaContrato
        titulo={existia ? 'Lo que está anotado' : 'Contrato de arrendamiento'}
        clausulas={clausulasDelContrato(
          { ...c, unidad: { nombre: resumen?.unidad.nombre }, inquilino: { nombre } },
          { arrendador, direccion: resumen?.inmueble.direccion, soloLoQueTrae: true },
        )}
        partes={
          existia
            ? []
            : [
                ...(arrendador ? [{ nombre: arrendador, calidad: 'Arrendador' }] : []),
                { nombre, calidad: 'Arrendatario' },
              ]
        }
      />
      <View testID="lista-documentos" style={{ gap: 24 }}>
        {c.documentos.length === 0 ? (
          <Cuerpo>
            {existia
              ? 'Si hay un contrato escrito, aparece aquí cuando quien te arrienda lo suba.'
              : 'Aún no hay documentos.'}
          </Cuerpo>
        ) : null}
        {vigente && estado === 'noDisponible' ? (
          <Aviso tono="advertencia" mensaje={NO_DISPONIBLE} />
        ) : null}
        {vigente ? fallo(vigente) : null}
        {demas.length > 0 ? (
          <Grupo>
            <Seccion>{existia ? 'El contrato que ya tenían' : 'Otros documentos'}</Seccion>
            {demas.map((doc) => {
              const suEstado = estadoDe(doc);
              const linea = [
                doc.tipo === 'CONTRATO_APORTADO'
                  ? `Archivo ${doc.version}, del ${formatearFechaLarga(doc.generado_en)}`
                  : `Versión ${doc.version}, ${formatearFechaLarga(doc.generado_en)}`,
                doc.tipo === 'CONTRATO_ORIGINAL' ? 'La reemplazó una versión posterior' : null,
                suEstado === 'noDisponible'
                  ? NO_DISPONIBLE
                  : suEstado === 'descargando'
                    ? 'Descargando…'
                    : null,
              ]
                .filter(Boolean)
                .join('\n');
              return (
                <View key={doc.id}>
                  <Fila
                    testID="documento-anterior"
                    dibujo="contrato"
                    titulo={ETIQUETA_DOCUMENTO[doc.tipo]}
                    detalle={linea}
                    accessibilityLabel={
                      suEstado === 'noDisponible'
                        ? undefined
                        : `${suEstado === 'error' ? 'Reintentar' : 'Ver o enviar el PDF'}: ${nombreDe(doc)}`
                    }
                    onPress={suEstado === 'noDisponible' ? undefined : () => void ver(doc)}
                  />
                  {fallo(doc)}
                </View>
              );
            })}
          </Grupo>
        ) : null}
      </View>
    </Pantalla>
  );
}
