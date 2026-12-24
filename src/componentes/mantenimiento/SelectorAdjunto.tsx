import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import {
  type AdjuntoElegido,
  describirDuracion,
  elegirVideo,
  mensajeDeResultadoVideo,
  type OrigenVideo,
  prepararAdjuntoFoto,
} from '../../utilidades/adjuntoSolicitud';
import { describirTamano } from '../../utilidades/comprobante';
import { elegirFoto, mensajeDeResultadoFoto, type OrigenFoto } from '../../utilidades/foto';
import { Aviso } from '../Aviso';
import { Enlace } from '../v6/Acciones';
import { Boton } from '../v6/Boton';
import { Dibujo } from '../v6/Dibujo';
import { Celda, Cuadricula } from '../v6/Listas';
import { Grupo } from '../v6/Pantalla';
import { Apoyo } from '../v6/Textos';

interface Props {
  valor: AdjuntoElegido | null;
  onCambio: (adjunto: AdjuntoElegido | null) => void;
  deshabilitado?: boolean;
}

/** "Video, 0:12, 8,0 MB": lo que se sabe del video antes de enviarlo. */
function resumenDeVideo(adjunto: AdjuntoElegido): string {
  const partes = ['Video'];
  const duracion = describirDuracion(adjunto.duracionMs);
  if (duracion) partes.push(duracion);
  if (adjunto.tamanoBytes !== undefined) partes.push(describirTamano(adjunto.tamanoBytes));
  return partes.join(', ');
}

/**
 * Adjunto de un arreglo (v6, pantalla 85): UNA foto o UN video MP4, con cámara o galería. Elegir otro reemplaza al
 * anterior. La foto se reduce una vez al elegirla; el video no se toca (no hay compresión posible en Expo Go), por
 * eso se muestra su tamaño y se bloquea lo que pase de 20 MB.
 */
export function SelectorAdjunto({ valor, onCambio, deshabilitado = false }: Props) {
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [verAjustes, setVerAjustes] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  // El selector del sistema tarda en abrir: un segundo toque no debe lanzar otro.
  const enCurso = useRef(false);

  async function ejecutar(trabajo: () => Promise<void>) {
    if (enCurso.current || deshabilitado) return;
    enCurso.current = true;
    setTrabajando(true);
    setMensaje(null);
    setVerAjustes(false);
    try {
      await trabajo();
    } finally {
      enCurso.current = false;
      setTrabajando(false);
    }
  }

  const deFoto = (origen: OrigenFoto) =>
    ejecutar(async () => {
      const resultado = await elegirFoto(origen);
      if (resultado.tipo === 'elegida') {
        try {
          onCambio(await prepararAdjuntoFoto(resultado.archivo));
        } catch {
          setMensaje('No pudimos preparar la foto. Elígela de nuevo.');
        }
        return;
      }
      setMensaje(mensajeDeResultadoFoto(resultado));
      setVerAjustes(resultado.tipo === 'denegado' && resultado.definitivo);
    });

  const deVideo = (origen: OrigenVideo) =>
    ejecutar(async () => {
      const resultado = await elegirVideo(origen);
      if (resultado.tipo === 'elegido') {
        onCambio(resultado.adjunto);
        return;
      }
      setMensaje(mensajeDeResultadoVideo(resultado));
      setVerAjustes(resultado.tipo === 'denegado' && resultado.definitivo);
    });

  const bloqueado = deshabilitado || trabajando;
  return (
    <Grupo>
      {valor ? (
        <View style={estilos.elegido}>
          {valor.tipo === 'IMAGEN' ? (
            <Image
              source={{ uri: valor.uri }}
              contentFit="cover"
              cachePolicy="memory"
              accessibilityLabel="Foto del adjunto"
              accessible
              style={estilos.miniatura}
            />
          ) : (
            <Dibujo nombre="camara" />
          )}
          <View style={estilos.textos}>
            <Text numberOfLines={1} style={estilos.nombre}>
              {valor.tipo === 'IMAGEN' ? 'Foto lista' : valor.nombreVisible}
            </Text>
            {valor.tipo === 'VIDEO' ? <Apoyo>{resumenDeVideo(valor)}</Apoyo> : null}
          </View>
          <Enlace
            titulo="Quitar"
            accessibilityLabel="Quitar adjunto"
            color={v6.colores.rojo}
            deshabilitado={bloqueado}
            onPress={() => onCambio(null)}
          />
        </View>
      ) : null}
      <Cuadricula columnas={2}>
        {[
          <Medio
            key="camara"
            titulo="Tomar foto"
            etiqueta="Tomar foto"
            dibujo="camara"
            deshabilitado={bloqueado}
            onPress={() => void deFoto('camara')}
          />,
          <Medio
            key="galeria"
            titulo="Elegir foto"
            etiqueta="Elegir foto de la galería"
            dibujo="celular"
            deshabilitado={bloqueado}
            onPress={() => void deFoto('galeria')}
          />,
          <Medio
            key="grabar"
            titulo="Grabar video"
            etiqueta="Grabar video"
            dibujo="camara"
            deshabilitado={bloqueado}
            onPress={() => void deVideo('camara')}
          />,
          <Medio
            key="video"
            titulo="Elegir video"
            etiqueta="Elegir video de la galería"
            dibujo="celular"
            deshabilitado={bloqueado}
            onPress={() => void deVideo('galeria')}
          />,
        ]}
      </Cuadricula>
      {mensaje ? <Aviso mensaje={mensaje} tono="advertencia" /> : null}
      {verAjustes ? (
        <Boton
          titulo="Abrir ajustes"
          variante="secundario"
          onPress={() => void Linking.openSettings().catch(() => undefined)}
        />
      ) : null}
    </Grupo>
  );
}

function Medio({
  titulo,
  etiqueta,
  dibujo,
  deshabilitado,
  onPress,
}: {
  titulo: string;
  etiqueta: string;
  dibujo: 'camara' | 'celular';
  deshabilitado: boolean;
  onPress: () => void;
}) {
  return (
    <Celda
      titulo={titulo}
      accessibilityLabel={etiqueta}
      dibujo={dibujo}
      fondo={v6.colores.menta}
      deshabilitada={deshabilitado}
      onPress={onPress}
    />
  );
}

const estilos = StyleSheet.create({
  elegido: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: v6.medidas.fila },
  miniatura: { width: 62, height: 62, borderRadius: 17, backgroundColor: v6.colores.gris },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  nombre: { ...tipografiaV6.fila, color: v6.colores.tinta },
});
