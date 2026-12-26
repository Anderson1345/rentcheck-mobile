import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { type ContratoDetalle, type DocumentoContrato, listarDocumentos } from '@/api/contratos';
import { Aviso } from '@/componentes/Aviso';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { ordenarDocumentos } from '@/componentes/contratos/LecturaContrato';
import { BotonRegenerar } from '@/componentes/contratos/TerminacionYCorreccion';
import { useVerDocumento } from '@/componentes/contratos/useVerDocumento';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { SubirContratoEscrito } from '@/componentes/v6/existente/ContratoEscrito';
import { HojaContrato } from '@/componentes/v6/contratos/HojaContrato';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useDocumentos } from '@/consultas/contratos';
import { useInmuebles } from '@/consultas/inmuebles';
import { ETIQUETA_DOCUMENTO } from '@/contratos/lectura';
import { clausulasDelContrato, TITULO_CONTRATO } from '@/contratos/presentacion';
import { yaExistia } from '@/existente/reglas';
import { useSesion } from '@/sesion/SesionProvider';
import { formatearFechaLarga } from '@/utilidades/fechas';

const NO_DISPONIBLE = 'Archivo no disponible';

// El contrato para leer y enviar (v6, pantalla 39): sus datos en papel y, abajo, el PDF firmado por el servidor,
// que se ve o se manda desde el menú de compartir del teléfono (no hay otra forma de abrirlo). Debajo, las
// versiones anteriores y los otrosíes, y «¿Falta un documento?», que genera solo lo que falta.
export default function DocumentosContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo="El contrato">
      {(contrato) => <Documentos contrato={contrato} />}
    </CargaContrato>
  );
}

function Documentos({ contrato: c }: { contrato: ContratoDetalle }) {
  const volver = useVolver('/contratos-arrendador');
  const { usuario } = useSesion();
  const documentos = useDocumentos(c.id);
  const direccion = useInmuebles().data?.find((i) => i.id === c.unidad.inmueble_id)?.direccion;
  const { ver, estadoDe, falloDe } = useVerDocumento(c.id, listarDocumentos);
  const { vigente, demas } = ordenarDocumentos(documentos.data ?? []);
  const existia = yaExistia(c);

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
          titulo={existia ? 'El acuerdo' : 'El contrato'}
          bajada={
            existia
              ? 'Registrado, sin contrato de RentCheck'
              : vigente
                ? `Versión del ${formatearFechaLarga(vigente.generado_en)}`
                : undefined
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
      <AvisoSinConexion hayDatos />
      <HojaContrato
        titulo={existia ? 'Lo que anotaste' : TITULO_CONTRATO[c.tipo_plantilla]}
        clausulas={clausulasDelContrato(c, { arrendador: usuario?.nombre, direccion })}
        partes={
          existia
            ? []
            : [
                { nombre: usuario?.nombre ?? '', calidad: 'Arrendador' },
                { nombre: c.inquilino.nombre, calidad: 'Arrendatario' },
              ]
        }
      />
      {documentos.data === undefined ? (
        documentos.isPending ? (
          <Esqueleto filas={1} />
        ) : (
          <ErrorConReintento
            que="los documentos del contrato"
            error={documentos.error}
            onReintentar={() => void documentos.refetch()}
          />
        )
      ) : (
        <View testID="lista-documentos" style={{ gap: 24 }}>
          {documentos.data.length === 0 && !existia ? <Cuerpo>Aún no hay documentos.</Cuerpo> : null}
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
      )}
      {existia ? (
        documentos.data ? <SubirContratoEscrito contratoId={c.id} hay={demas.length > 0} /> : null
      ) : (
        <Grupo>
          <Apoyo>
            Las plantillas de RentCheck son modelos: verifica que el contrato se ajuste a tu caso.
          </Apoyo>
          <BotonRegenerar contratoId={c.id} titulo="¿Falta un documento? Generar" conConfirmacion />
        </Grupo>
      )}
    </Pantalla>
  );
}
