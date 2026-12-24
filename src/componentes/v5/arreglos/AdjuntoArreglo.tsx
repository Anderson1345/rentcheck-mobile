// Ver el adjunto de una solicitud (foto o video). La URL firmada caduca en 1 hora y es sensible:
// ANTES de ampliar la foto, reproducir el video o abrir el archivo se vuelve a pedir la solicitud y
// se usa la URL nueva; solo vive en el estado de este componente (memoria), nada se guarda en disco
// y ningún error la repite.

import { useVideoPlayer, VideoView } from 'expo-video';
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { TipoAdjunto } from '@/api/mantenimiento';
import { v6 } from '@/tema';
import { descargarYCompartir } from '@/utilidades/documentos';
import { Aviso } from '@/componentes/Aviso';
import { Pildora } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraLugar } from '@/componentes/v6/Cabeceras';
import { Lugar } from '@/componentes/v6/Lugar';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import type { RenovarFoto } from '@/componentes/v6/useFotoConRelevo';
import { VisorImagen } from '@/componentes/VisorImagen';

export interface AdjuntoFresco {
  adjunto_url: string | null;
  adjunto_tipo: TipoAdjunto | null;
}

interface Props {
  solicitudId: string;
  tipo: TipoAdjunto | null;
  url: string | null;
  /** Vuelve a pedir la solicitud y entrega su adjunto con la URL FRESCA (null si ya no existe). */
  obtenerFresco: () => Promise<AdjuntoFresco | null | undefined>;
  /** Con ella, la foto va como portada de la pantalla; sin ella, suelta en el contenido. */
  cabecera?: Omit<ComponentProps<typeof CabeceraLugar>, 'uri' | 'renovar' | 'derecha'>;
}

const MENSAJE_NO_SE_PUDO = 'No pudimos abrir el adjunto. Inténtalo de nuevo.';
const MENSAJE_VIDEO_NO_SE_PUDO = 'No pudimos reproducir el video. Inténtalo de nuevo.';

function Reproductor({ url, alFallar }: { url: string; alFallar: () => void }) {
  const jugador = useVideoPlayer(url, (p) => {
    p.loop = false;
    p.play();
  });
  const fallo = useRef(alFallar);
  useEffect(() => {
    fallo.current = alFallar;
  });
  useEffect(() => {
    const suscripcion = jugador.addListener('statusChange', ({ status }) => {
      if (status === 'error') fallo.current();
    });
    return () => suscripcion.remove();
  }, [jugador]);
  return (
    <VideoView
      player={jugador}
      nativeControls
      contentFit="contain"
      accessibilityLabel="Video del arreglo"
      style={estilos.video}
    />
  );
}

/** La foto en la portada de la pantalla o suelta; sin URL se ve el dibujo. */
function Foto({
  uri,
  renovar,
  cabecera,
  children,
}: {
  uri: string | null;
  renovar?: RenovarFoto;
  cabecera: Props['cabecera'];
  children?: ReactNode;
}) {
  if (cabecera) {
    return <CabeceraLugar {...cabecera} uri={uri} renovar={renovar} derecha={children} />;
  }
  return (
    <Lugar tamano="tarjeta" uri={uri} dibujo="herramientas" renovar={renovar}>
      {children}
    </Lugar>
  );
}

/** Nada si la solicitud no trae adjunto; "Adjunto no disponible" si lo tiene pero no hay URL. */
export function AdjuntoSolicitud({ solicitudId, tipo, url, obtenerFresco, cabecera }: Props) {
  const [tipoActual, setTipoActual] = useState(tipo);
  const [urlImagen, setUrlImagen] = useState<string | null>(tipo === 'IMAGEN' ? url : null);
  const [urlVideo, setUrlVideo] = useState<string | null>(null);
  const [ampliada, setAmpliada] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noDisponible, setNoDisponible] = useState(false);
  // Un toque a la vez: pedir la solicitud y descargar tardan.
  const enCurso = useRef(false);
  // Si la imagen o el video fallan (URL vencida) se vuelve a pedir una sola vez.
  const reintentoDeImagen = useRef(false);
  const reintentoDeVideo = useRef(false);

  if (tipo === null && url === null && !noDisponible) return null;
  if (noDisponible || (url === null && urlImagen === null && urlVideo === null)) {
    return (
      <>
        {tipoActual === 'IMAGEN' && cabecera ? <Foto uri={null} cabecera={cabecera} /> : null}
        <Apoyo style={cabecera && estilos.bajoPortada}>Adjunto no disponible</Apoyo>
      </>
    );
  }

  /** El adjunto con la URL nueva (o null si ya no hay). Nunca se muestra ni se registra. */
  async function frescos(): Promise<{ url: string } | null> {
    const fresco = await obtenerFresco();
    if (!fresco || !fresco.adjunto_url) {
      setNoDisponible(true);
      setUrlImagen(null);
      setUrlVideo(null);
      return null;
    }
    setTipoActual(fresco.adjunto_tipo);
    return { url: fresco.adjunto_url };
  }

  async function accion(trabajo: () => Promise<void>) {
    if (enCurso.current) return;
    enCurso.current = true;
    setTrabajando(true);
    setError(null);
    try {
      await trabajo();
    } catch {
      // Cualquier fallo (el nativo puede traer la URL en su texto) es el mismo mensaje.
      setError(MENSAJE_NO_SE_PUDO);
    } finally {
      enCurso.current = false;
      setTrabajando(false);
    }
  }

  const ampliar = () =>
    accion(async () => {
      const fresco = await frescos();
      if (!fresco) return;
      reintentoDeImagen.current = false;
      setUrlImagen(fresco.url);
      setAmpliada(true);
    });

  const reproducir = () =>
    accion(async () => {
      const fresco = await frescos();
      if (!fresco) return;
      reintentoDeVideo.current = false;
      setUrlVideo(fresco.url);
    });

  const abrirArchivo = () =>
    accion(async () => {
      const fresco = await frescos();
      if (!fresco) return;
      // Sin tipo conocido no se supone ninguno: se ofrece como un archivo cualquiera.
      await descargarYCompartir(fresco.url, `adjunto-${solicitudId}`, {
        titulo: 'Compartir adjunto',
        mimeType: '*/*',
        uti: 'public.data',
      });
    });

  async function alFallarImagen() {
    if (reintentoDeImagen.current) return null;
    reintentoDeImagen.current = true;
    try {
      const fresco = await obtenerFresco();
      if (fresco?.adjunto_url) setUrlImagen(fresco.adjunto_url);
      return fresco?.adjunto_url;
    } catch {
      setError(MENSAJE_NO_SE_PUDO);
      return null;
    }
  }

  async function alFallarVideo() {
    if (reintentoDeVideo.current) {
      // Segundo fallo seguido: se detiene y se puede volver a intentar con el botón.
      reintentoDeVideo.current = false;
      setUrlVideo(null);
      setError(MENSAJE_VIDEO_NO_SE_PUDO);
      return;
    }
    reintentoDeVideo.current = true;
    try {
      const fresco = await obtenerFresco();
      if (fresco?.adjunto_url) setUrlVideo(fresco.adjunto_url);
      else setNoDisponible(true);
    } catch {
      setUrlVideo(null);
      setError(MENSAJE_VIDEO_NO_SE_PUDO);
    }
  }

  if (tipoActual === 'IMAGEN') {
    return (
      <>
        <Foto uri={urlImagen} renovar={alFallarImagen} cabecera={cabecera}>
          <Pildora
            titulo={trabajando ? 'Abriendo…' : 'Ver grande'}
            icono="ver"
            sobreColor
            accessibilityLabel="Ver grande la foto del arreglo"
            deshabilitado={trabajando}
            onPress={() => void ampliar()}
          />
        </Foto>
        {error ? (
          <View style={cabecera && estilos.bajoPortada}>
            <Aviso mensaje={error} />
          </View>
        ) : null}
        <VisorImagen
          visible={ampliada}
          uri={urlImagen}
          descripcion="Foto del arreglo"
          cachePolicy="memory"
          onCerrar={() => setAmpliada(false)}
          onError={() => void alFallarImagen()}
        />
      </>
    );
  }

  return (
    <View style={estilos.grupo}>
      <Seccion>{tipoActual === 'VIDEO' ? 'El video' : 'El archivo'}</Seccion>
      {error ? <Aviso mensaje={error} /> : null}
      {tipoActual === 'VIDEO' ? (
        urlVideo ? (
          <Reproductor key={urlVideo} url={urlVideo} alFallar={() => void alFallarVideo()} />
        ) : (
          <Boton
            titulo="Reproducir video"
            tituloCargando="Abriendo…"
            cargando={trabajando}
            variante="secundario"
            onPress={() => void reproducir()}
          />
        )
      ) : (
        <Boton
          titulo="Abrir archivo"
          tituloCargando="Abriendo…"
          cargando={trabajando}
          variante="secundario"
          onPress={() => void abrirArchivo()}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  bajoPortada: { paddingTop: 16, paddingHorizontal: v6.medidas.margen },
  video: { width: '100%', height: 220, borderRadius: 26, backgroundColor: v6.colores.tinta },
});
