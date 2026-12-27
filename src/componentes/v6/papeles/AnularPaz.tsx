// Anular un paz y salvo: quien arrienda lo pide y quien vive ahí decide. Mientras no lo acepte, sigue vigente. Las dos
// salidas se ven igual: ninguna es la recomendada.
import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import {
  type MotivoAnulacionPazYSalvo,
  pedirAnulacion,
  responderAnulacion,
  retirarAnulacion,
} from '../../../api/papeles';
import { type PazYSalvoVista, obtenerPazYSalvoInquilino } from '../../../api/recibos';
import { usePazYSalvo, usePazYSalvoInquilino } from '../../../consultas/recibos';
import { useEnvio } from '../../../consultas/useEnvio';
import { comoQuedoLaAnulacion, MOTIVOS_ANULACION, porQueAnular } from '../../../papeles/textos';
import { conMayuscula } from '../../../pagos/presentacion';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { useArchivoFirmado } from '../ArchivoFirmado';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { ErrorDeEnvio } from '../ErrorDeEnvio';
import { EsperaRespuesta } from '../EsperaRespuesta';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { AvisoV6, Fila } from '../Listas';
import { Casilla, OpcionConCirculo } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Cuerpo } from '../Textos';

const TITULO = 'Anular el paz y salvo';
const MAXIMO_MENSAJE = 200;

const cual = (d: PazYSalvoVista) => `${d.etiqueta}, hasta el ${formatearFechaLarga(d.fecha_corte)}`;

interface Props {
  arriendo: Arriendo;
  documentoId: string;
}

function Carga({
  consulta,
  documentoId,
  onVolver,
  children,
}: {
  consulta: ReturnType<typeof usePazYSalvo>;
  documentoId: string;
  onVolver: () => void;
  children: (documento: PazYSalvoVista) => ReactNode;
}) {
  const documento = consulta.data?.find((d) => d.id === documentoId);
  if (documento) return children(documento);
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={onVolver} />}>
      {consulta.data ? (
        <EstadoVacio dibujo="medalla" titulo="No encontramos ese paz y salvo" />
      ) : consulta.isPending ? (
        <Esqueleto filas={3} />
      ) : (
        <ErrorConReintento
          que="el paz y salvo"
          error={consulta.error}
          onReintentar={() => void consulta.refetch()}
        />
      )}
    </Pantalla>
  );
}

// ---- Quien arrienda ----

export function PedirAnulacion({ arriendo, documentoId }: Props) {
  const consulta = usePazYSalvo(arriendo.contratoId);
  const volver = useVolver(rutaArriendo(arriendo, 'paz-y-salvo'));
  return (
    <Carga consulta={consulta} documentoId={documentoId} onVolver={volver}>
      {(documento) =>
        // Ya se pidió (desde otro teléfono, o esta vez y se perdió la respuesta): se ve cómo va, no se vuelve a llenar.
        documento.anulacion?.estado === 'PEDIDA' ? (
          <Pantalla
            cabecera={
              <CabeceraTitulo titulo={TITULO} bajada={cual(documento)} onVolver={volver} />
            }
          >
            <AnulacionDeQuienArrienda
              contratoId={arriendo.contratoId}
              otra={arriendo.otra}
              documento={documento}
            />
          </Pantalla>
        ) : (
          <Pedir arriendo={arriendo} documento={documento} onVolver={volver} />
        )
      }
    </Carga>
  );
}

function Pedir({
  arriendo,
  documento,
  onVolver,
}: {
  arriendo: Arriendo;
  documento: PazYSalvoVista;
  onVolver: () => void;
}) {
  const { contratoId, otra } = arriendo;
  const envio = useEnvio('arrendador');
  const [motivo, setMotivo] = useState<MotivoAnulacionPazYSalvo | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState<string | null>(null);

  function pedir() {
    if (!motivo) return setError('Escoge por qué.');
    if (motivo === 'OTRO' && !mensaje.trim()) return setError('Escribe la razón.');
    setError(null);
    return void envio.enviar(() => pedirAnulacion(contratoId, documento.id, motivo, mensaje), {
      alExito: onVolver,
    });
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="¿Por qué lo quieres anular?"
          bajada={cual(documento)}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {error ? <Aviso mensaje={error} /> : null}
          <ErrorDeEnvio envio={envio} rol="arrendador" contratoId={contratoId} />
          <Boton
            testID="pedir-anulacion"
            titulo={`Pedírselo a ${otra}`}
            tituloCargando="Enviando…"
            cargando={envio.enviando}
            onPress={pedir}
          />
        </>
      }
    >
      <Grupo>
        {MOTIVOS_ANULACION.map((m) => (
          <OpcionConCirculo
            key={m.clave}
            testID={`motivo-${m.clave}`}
            titulo={m.etiqueta}
            elegida={m.clave === motivo}
            onElegir={() => {
              setMotivo(m.clave);
              setError(null);
            }}
          />
        ))}
      </Grupo>
      <CampoTexto
        etiqueta={motivo === 'OTRO' ? 'Escribe la razón' : 'Cuéntale más (opcional)'}
        valor={mensaje}
        onCambio={(t) => {
          setMensaje(t);
          setError(null);
        }}
        multiline
        maxLength={MAXIMO_MENSAJE}
      />
      <AvisoV6
        dibujo="candado"
        titulo="Sigue valiendo mientras tanto"
        texto={`${conMayuscula(otra)} decide. Solo se anula si acepta, y queda escrito quién lo pidió y por qué.`}
      />
    </Pantalla>
  );
}

/** Debajo de cada paz y salvo de quien arrienda: pedir que se anule, o cómo va lo que se pidió. */
export function AnulacionDeQuienArrienda({
  contratoId,
  otra,
  documento,
}: {
  contratoId: string;
  otra: string;
  documento: PazYSalvoVista;
}) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  // Un servidor viejo no manda `anulacion`: no se puede pedir.
  if (documento.anulado || documento.anulacion === undefined) return null;
  if (documento.anulacion?.estado === 'PEDIDA') {
    return (
      <EsperaRespuesta
        testID={`anulacion-${documento.id}`}
        dibujo="medalla"
        mio
        otra={otra}
        que="Anular este paz y salvo. Mientras tanto sigue vigente"
        onRetirar={() => void envio.enviar(() => retirarAnulacion(contratoId, documento.id))}
        retirando={envio.enviando}
        error={envio.error}
      />
    );
  }
  const como = comoQuedoLaAnulacion(documento.anulacion, 'arrendador', otra);
  return (
    <>
      {como ? <Apoyo>{como}</Apoyo> : null}
      <Enlace
        alInicio
        testID={`pedir-anular-${documento.id}`}
        titulo="Pedir que se anule"
        accessibilityLabel={`Pedir que se anule ${documento.etiqueta}`}
        onPress={() =>
          router.push(
            rutaArriendo({ rol: 'arrendador', contratoId }, 'anular-paz', {
              documentoId: documento.id,
            }),
          )
        }
      />
    </>
  );
}

// ---- Quien vive ahí ----

export function AnulacionDeQuienVive({
  contratoId,
  otra,
  documento,
}: {
  contratoId: string;
  otra: string;
  documento: PazYSalvoVista;
}) {
  const router = useRouter();
  if (documento.anulacion?.estado === 'PEDIDA') {
    return (
      <EsperaRespuesta
        testID={`anulacion-${documento.id}`}
        dibujo="medalla"
        mio={false}
        otra={conMayuscula(otra)}
        que="Quiere anular este paz y salvo. Mientras tanto sigue vigente"
        onResponder={() =>
          router.push(
            rutaArriendo({ rol: 'inquilino', contratoId }, 'anular-paz', {
              documentoId: documento.id,
            }),
          )
        }
      />
    );
  }
  const como = comoQuedoLaAnulacion(documento.anulacion, 'inquilino', otra);
  return como ? <Apoyo>{como}</Apoyo> : null;
}

export function ResponderAnulacion({ arriendo, documentoId }: Props) {
  const consulta = usePazYSalvoInquilino(arriendo.contratoId);
  const volver = useVolver(rutaArriendo(arriendo, 'paz-y-salvo'));
  return (
    <Carga consulta={consulta} documentoId={documentoId} onVolver={volver}>
      {(documento) => (
        <Responder
          arriendo={arriendo}
          documento={documento}
          onVolver={volver}
          buscando={consulta.isFetching}
          mirarOtraVez={() => void consulta.refetch()}
        />
      )}
    </Carga>
  );
}

function Responder({
  arriendo,
  documento,
  onVolver,
  buscando,
  mirarOtraVez,
}: {
  arriendo: Arriendo;
  documento: PazYSalvoVista;
  onVolver: () => void;
  /** Se está pidiendo otra vez: lo que se tiene puede ser viejo. */
  buscando: boolean;
  mirarOtraVez: () => void;
}) {
  const { contratoId, otra } = arriendo;
  const envio = useEnvio('inquilino');
  const [entiendo, setEntiendo] = useState(false);
  /** Lo que se está enviando: solo ese botón dice que va. */
  const [respondi, setRespondi] = useState<'ACEPTO' | 'NO_ACEPTO'>('ACEPTO');
  const pedida = documento.anulacion?.estado === 'PEDIDA' ? documento.anulacion : null;
  const { abrir, trabajando, vista } = useArchivoFirmado({
    descripcion: 'Paz y salvo',
    nombre: `paz-y-salvo-${documento.etiqueta}`,
    obtenerFresco: async () => ({
      url: (await obtenerPazYSalvoInquilino(contratoId, documento.id)).url_firmada,
      tipo: 'PDF',
    }),
  });
  if (!pedida) {
    return (
      <Pantalla
        cabecera={<CabeceraTitulo titulo={TITULO} bajada={cual(documento)} onVolver={onVolver} />}
      >
        {buscando ? (
          <Esqueleto filas={2} />
        ) : (
          <>
            <Cuerpo>
              {documento.anulado
                ? 'Este paz y salvo ya está anulado.'
                : 'Ya no hay nada por responder. El paz y salvo sigue vigente.'}
            </Cuerpo>
            {documento.anulado ? null : (
              <Enlace
                alInicio
                testID="mirar-otra-vez"
                titulo="Mirar otra vez"
                onPress={mirarOtraVez}
              />
            )}
          </>
        )}
      </Pantalla>
    );
  }
  const responder = (respuesta: 'ACEPTO' | 'NO_ACEPTO') => {
    setRespondi(respuesta);
    void envio.enviar(() => responderAnulacion(contratoId, documento.id, respuesta), {
      alExito: onVolver,
    });
  };
  return (
    <Pantalla
      testID="responder-anulacion"
      cabecera={
        <CabeceraMomento
          tema="durazno"
          dibujo="medalla"
          titulo={`${conMayuscula(otra)} quiere anular tu paz y salvo`}
          bajada={cual(documento)}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          <ErrorDeEnvio envio={envio} rol="inquilino" contratoId={contratoId} />
          <Casilla
            testID="casilla-entiendo"
            titulo="Entiendo lo que esto significa"
            valor={entiendo}
            deshabilitado={envio.enviando}
            onCambiar={setEntiendo}
          />
          <Boton
            testID="no-acepto"
            variante="secundario"
            titulo="No aceptar"
            cargando={envio.enviando && respondi === 'NO_ACEPTO'}
            tituloCargando="Enviando…"
            deshabilitado={envio.enviando && respondi === 'ACEPTO'}
            onPress={() => responder('NO_ACEPTO')}
          />
          <Boton
            testID="acepto-anular"
            variante="secundario"
            titulo="Aceptar que se anule"
            cargando={envio.enviando && respondi === 'ACEPTO'}
            tituloCargando="Enviando…"
            deshabilitado={!entiendo || (envio.enviando && respondi === 'NO_ACEPTO')}
            onPress={() => responder('ACEPTO')}
          />
        </>
      }
    >
      <AvisoV6
        dibujo="celular"
        titulo={porQueAnular(pedida.motivo)}
        texto={pedida.mensaje ? `«${pedida.mensaje}»` : undefined}
      />
      <AvisoV6
        tono="ambar"
        dibujo="candado"
        titulo="Es tu prueba de que no debes"
        texto="Mientras no aceptes, sigue valiendo. Si aceptas, deja de valer y quien lo compruebe con su código lo verá anulado. Puedes pedir primero el nuevo."
      />
      <Fila
        testID="ver-paz-y-salvo"
        dibujo="medalla"
        titulo={trabajando ? 'Abriendo…' : 'Ver el paz y salvo'}
        detalle="PDF con código para comprobarlo"
        onPress={abrir}
      />
      {vista}
    </Pantalla>
  );
}
