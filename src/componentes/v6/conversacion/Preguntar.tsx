import { type InfiniteData, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Text, View } from 'react-native';

import { ErrorApi } from '../../../api/cliente';
import { type PaginaDeConversaciones, preguntar } from '../../../api/conversaciones';
import { detalleDeError, esCodigo } from '../../../api/errores';
import type { AnuncioDetalle } from '../../../api/portal';
import { clavesConversaciones, clavesPortal } from '../../../consultas/clavesPortal';
import { useGuardar } from '../../../consultas/guardados';
import { useAnuncio } from '../../../consultas/portal';
import { useEnvio } from '../../../consultas/useEnvio';
import { empezarMensaje } from '../../../conversacion/memoria';
import {
  type Errores,
  esParaVivir,
  LARGO_MENSAJE,
  MAXIMO_PERSONAS,
  MUCHAS,
  rangoDeMudanza,
  type Respuestas,
  respuestasPuestas,
  revisar,
} from '../../../conversacion/presentarse';
import { codigoDeAnuncio, nombreDeQuienArrienda } from '../../../portal/anuncio';
import { leerBusqueda } from '../../../portal/busqueda';
import { caminoAnuncio, RUTA_GUARDADOS, RUTA_MENSAJES, rutaAnuncio, rutaBloqueados, rutaCharla } from '../../../portal/rutas';
import { leerPendiente } from '../../../portal/pendiente';
import { useAlVolverConCuenta, usePedirCuenta } from '../../../portal/seguir';
import { useSesion } from '../../../sesion/SesionProvider';
import { tipografiaV6, v6 } from '../../../tema';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import { hoyBogota } from '../../../utilidades/fechas';
import { CampoTexto } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { CabeceraTitulo } from '../Cabeceras';
import { Contador } from '../Contador';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Formulario } from '../Formulario';
import { AvisoV6 } from '../Listas';
import { BarraOpciones } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { NoSeGuardo } from '../portal/NoSeGuardo';
import { NoSeVe, porQueNoSeVe } from '../portal/NoSeVe';
import { SoloQuienBusca } from '../portal/SoloQuienBusca';
import { Seccion } from '../Textos';

const TITULO = 'Preséntate';

/** Preguntar por un lugar. Se llena sin cuenta y se pide al enviar (R33). */
export function Preguntar() {
  const codigo = codigoDeAnuncio(useLocalSearchParams<{ codigo?: string }>().codigo);
  const { estado } = useSesion();
  const arrienda = estado === 'arrendador';
  const { consulta } = useAnuncio(arrienda ? null : codigo);
  const volver = useVolver(rutaAnuncio(codigo ?? ''));
  const { data: anuncio, error, isPending, refetch } = consulta;
  if (arrienda) return <SoloQuienBusca />;
  const porque = porQueNoSeVe(codigo, error);
  if (porque) return <NoSeVe porque={porque} />;
  if (codigo === null || anuncio === undefined) {
    return (
      <Pantalla testID="preguntar" cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="el anuncio" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }
  return <Formar key={codigo} codigo={codigo} anuncio={anuncio} />;
}

/** Lo que espera mientras crea la cuenta: todo lo escrito y su clave, para que salga una sola vez. */
interface LoEscrito {
  respuestas: Respuestas;
  clave: string;
}

function Formar({ codigo, anuncio }: { codigo: string; anuncio: AnuncioDetalle }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const { estado } = useSesion();
  const hoy = hoyBogota();
  const ruta = caminoAnuncio(codigo, 'preguntar');
  const pedirCuenta = usePedirCuenta();
  const envio = useEnvio('inquilino');
  const guardar = useGuardar(ruta);
  const [r, setR] = useState(() => respuestasPuestas(anuncio, hoy, loDeAntes(cliente)));
  const [errores, setErrores] = useState<Errores>({});
  const [muchas, setMuchas] = useState((r.personas ?? 0) >= MUCHAS);
  // La clave nace con lo escrito y es la misma mientras no cambie, también al reintentar.
  const [borrador] = useState(() => new BorradorIdempotente());
  /** Ya abrió la conversación: lo que siga no la vuelve a abrir. */
  const [abierta, setAbierta] = useState(false);
  const poner = (parte: Partial<Respuestas>) => {
    setR((antes) => ({ ...antes, ...parte }));
    setErrores((antes) => Object.fromEntries(Object.entries(antes).filter(([campo]) => !(campo in parte))));
  };

  const abrir = (id: string) => {
    setAbierta(true);
    // El anuncio ya sabe que se preguntó: su botón pasa a «Ver la conversación».
    cliente.setQueriesData<AnuncioDetalle>({ queryKey: [...clavesPortal.todos, 'publico', 'anuncio', codigo] }, (a) =>
      a?.contigo ? { ...a, contigo: { ...a.contigo, conversacion_id: id } } : a,
    );
    router.replace(rutaCharla('inquilino', id));
  };
  const mandar = ({ respuestas, clave }: LoEscrito) => {
    const revisadas = revisar(respuestas, hoy);
    if (abierta || !('datos' in revisadas)) return;
    void envio.enviar(() => preguntar(codigo, revisadas.datos, clave), {
      alExito: ({ id }) => abrir(id),
      atender: (falla) => {
        const ya = esCodigo(falla, 'YA_PREGUNTASTE') ? detalleDeError(falla, 'conversacion_id') : null;
        if (!ya) return false;
        // Lo escrito sigue en la caja de esa conversación, si todavía se puede escribir ahí.
        if (detalleDeError(falla, 'estado') === 'ABIERTA') empezarMensaje('inquilino', ya, respuestas.mensaje.trim());
        abrir(ya);
        return true;
      },
    });
  };
  useAlVolverConCuenta('preguntar', ruta, (datos) => {
    const antes = datos as LoEscrito | undefined;
    if (!antes) return;
    setR(antes.respuestas);
    setMuchas((antes.respuestas.personas ?? 0) >= MUCHAS);
    mandar(antes);
  });
  const enviar = () => {
    const revisadas = revisar(r, hoy);
    if ('errores' in revisadas) {
      setErrores(revisadas.errores);
      envio.setError('Falta responder algo.');
      return;
    }
    const escrito: LoEscrito = { respuestas: r, clave: borrador.claveDe(revisadas.datos) };
    if (estado === 'inquilino') mandar(escrito);
    else pedirCuenta({ para: 'preguntar', ruta, quien: nombreDeQuienArrienda(anuncio.arrienda) ?? undefined, datos: escrito });
  };

  // Ya había preguntado y abrió esta dirección: sigue allá. Si viene de crear la cuenta, primero se atiende lo que escribió.
  const ya = anuncio.contigo?.conversacion_id;
  if (ya && !envio.enviando && !abierta && leerPendiente()?.para !== 'preguntar') {
    return <Redirect href={rutaCharla('inquilino', ya)} />;
  }
  if (envio.falla instanceof ErrorApi && envio.falla.status === 404) return <NoSeVe porque="no-disponible" />;

  const nombre = nombreDeQuienArrienda(anuncio.arrienda);
  const vive = esParaVivir(anuncio.tipo);
  const { desde, hasta } = rangoDeMudanza(hoy);
  const conMascota = leerBusqueda().principal.mascotas === true;
  return (
    <Formulario
      titulo={nombre ? `${TITULO} a ${nombre}` : TITULO}
      bajada="Así te responde más rápido"
      respaldo={rutaAnuncio(codigo)}
      accion={{ titulo: 'Enviar', tituloCargando: 'Enviando…', onPress: enviar }}
      enviando={envio.enviando}
      error={envio.error}
      sobreElBoton={<QueHacer falla={envio.falla} anuncio={anuncio} guardar={guardar} />}
    >
      {vive ? (
        <>
          <Pregunta titulo="¿Cuántos van a vivir ahí?" error={errores.personas}>
            <BarraOpciones
              testID="personas"
              rol="radio"
              accessibilityLabel="¿Cuántos van a vivir ahí?"
              opciones={[
                { clave: '1', etiqueta: '1' },
                { clave: '2', etiqueta: '2' },
                { clave: '3', etiqueta: '3' },
                { clave: '4', etiqueta: '4+', etiquetaAccesible: '4 o más' },
              ]}
              activa={r.personas === null ? null : muchas ? '4' : (String(r.personas) as '1' | '2' | '3')}
              onCambiar={(cuantos) => {
                const son = Number(cuantos);
                setMuchas(son === MUCHAS);
                // Volver a tocar «4+» no borra el número que ya había.
                if (son !== MUCHAS || (r.personas ?? 0) < MUCHAS) poner({ personas: son });
              }}
            />
            {muchas && r.personas !== null ? (
              <Contador
                testID="cuantas-personas"
                nombre="¿Cuántos son?"
                unidad="personas"
                valor={r.personas}
                minimo={MUCHAS}
                maximo={MAXIMO_PERSONAS}
                onCambiar={(personas) => poner({ personas })}
              />
            ) : null}
          </Pregunta>
          {/* La búsqueda dice si hay mascota, no cuál. */}
          <Pregunta titulo={conMascota ? '¿Qué mascota tienes?' : '¿Tienes mascota?'} error={errores.mascota}>
            <BarraOpciones
              testID="mascota"
              rol="radio"
              accessibilityLabel="¿Tienes mascota?"
              opciones={[
                { clave: 'NO', etiqueta: 'No' },
                { clave: 'GATO', etiqueta: 'Gato' },
                { clave: 'PERRO', etiqueta: 'Perro' },
                { clave: 'OTRA', etiqueta: 'Otra' },
              ]}
              activa={r.mascota}
              onCambiar={(mascota) => poner({ mascota })}
            />
          </Pregunta>
        </>
      ) : null}
      <Pregunta titulo="¿Tienes codeudor o fiador?" error={errores.codeudor}>
        <BarraOpciones
          testID="codeudor"
          rol="radio"
          accessibilityLabel="¿Tienes codeudor o fiador?"
          opciones={[
            { clave: 'SI', etiqueta: 'Sí' },
            { clave: 'NO', etiqueta: 'No' },
            { clave: 'LO_BUSCO', etiqueta: 'Lo busco' },
          ]}
          activa={r.codeudor}
          onCambiar={(codeudor) => poner({ codeudor })}
        />
      </Pregunta>
      <SelectorFecha
        etiqueta={vive ? '¿Cuándo te quieres mudar?' : '¿Desde cuándo lo quieres?'}
        valor={r.mudanza}
        hoy={hoy}
        minimo={desde}
        maximo={hasta}
        error={errores.mudanza}
        onCambio={(mudanza) => poner({ mudanza })}
      />
      <CampoTexto
        etiqueta="Tu mensaje"
        valor={r.mensaje}
        onCambio={(mensaje) => poner({ mensaje })}
        error={errores.mensaje}
        multiline
        maxLength={LARGO_MENSAJE}
        autoCapitalize="sentences"
      />
      <View style={{ gap: 20 }}>
        {vive ? null : (
          <AvisoV6
            testID="lo-que-tambien-va"
            dibujo="lapiz"
            titulo="También le llega: 1 persona, sin mascota"
            texto="Va en toda pregunta, aunque aquí no haga falta."
          />
        )}
        <AvisoV6 dibujo="candado" titulo="Tu celular no sale" texto="Lo compartes después, si quieres." />
      </View>
    </Formulario>
  );
}

/** Lo que contó la última vez, si la lista de sus conversaciones ya está en memoria. No se pide para esto. */
const loDeAntes = (cliente: ReturnType<typeof useQueryClient>) =>
  cliente.getQueryData<InfiniteData<PaginaDeConversaciones['inquilino']>>(clavesConversaciones.lista('inquilino'))?.pages[0]?.items.find(
    (c) => esParaVivir(c.anuncio.tipo),
  )?.presentacion;

function Pregunta({ titulo, error, children }: { titulo: string; error?: string; children: ReactNode }) {
  return (
    <Grupo>
      <Seccion>{titulo}</Seccion>
      {children}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={{ ...tipografiaV6.etiqueta, color: v6.colores.rojo }}>
          {error}
        </Text>
      ) : null}
    </Grupo>
  );
}

/** A dónde seguir cuando no se puede preguntar. */
function QueHacer({
  falla,
  anuncio,
  guardar,
}: {
  falla: unknown;
  anuncio: AnuncioDetalle;
  guardar: ReturnType<typeof useGuardar>;
}) {
  const router = useRouter();
  if (esCodigo(falla, 'LA_BLOQUEASTE')) {
    return <Enlace titulo="Ver a quién bloqueaste" onPress={() => router.push(rutaBloqueados('inquilino'))} />;
  }
  if (esCodigo(falla, 'MAXIMO_DE_CONVERSACIONES')) {
    return <Enlace titulo="Ver mis mensajes" onPress={() => router.push(RUTA_MENSAJES)} />;
  }
  if (!esCodigo(falla, 'MAXIMO_DE_PREGUNTAS_HOY')) return null;
  const guardado = guardar.enCamino[anuncio.codigo] ?? anuncio.contigo?.guardado ?? false;
  return (
    <>
      <NoSeGuardo {...guardar} />
      {guardado ? (
        <Enlace titulo="Ya lo guardaste. Ver tus guardados" onPress={() => router.push(RUTA_GUARDADOS)} />
      ) : (
        <Enlace titulo="Guardarlo para mañana" onPress={() => guardar.tocar(anuncio, false)} />
      )}
    </>
  );
}
