import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import {
  type Comprobante,
  describirTamano,
  elegirPdf,
  mensajeDeResultadoPdf,
  prepararFoto,
} from '../../utilidades/comprobante';
import { elegirFoto, mensajeDeResultadoFoto, type OrigenFoto } from '../../utilidades/foto';
import { Aviso } from '../Aviso';
import { Enlace } from '../v6/Acciones';
import { Boton } from '../v6/Boton';
import { Dibujo } from '../v6/Dibujo';
import { Celda, Cuadricula } from '../v6/Listas';
import { Grupo } from '../v6/Pantalla';
import { Apoyo } from '../v6/Textos';
import { useAvisaEscrito } from '../v6/escrito';
import { ImagenAmpliable } from '../VisorImagen';

interface Props {
  valor: Comprobante | null;
  onCambio: (comprobante: Comprobante | null) => void;
  deshabilitado?: boolean;
  /** Mensaje de error del formulario (p. ej. "Adjunta el comprobante del pago."). */
  error?: string;
  /** Qué se adjunta, para nombrarlo («recibo»). */
  que?: string;
  /** Sin PDF: donde el servidor solo recibe imágenes. */
  soloFoto?: boolean;
}

/**
 * Comprobante del pago (v6, pantalla 70): tomar la foto, escogerla o subir el PDF. La foto se reduce antes de
 * subir. Lo elegido se ve en una fila con la vista previa (la foto se amplía al tocarla), el nombre, el
 * peso y "Quitar". Si falta el permiso de la cámara o la galería se explica y, si se negó para siempre,
 * se ofrece abrir los ajustes.
 */
export function SelectorComprobante({
  valor,
  onCambio: alCambiar,
  deshabilitado = false,
  error,
  que = 'comprobante',
  soloFoto = false,
}: Props) {
  const [preparando, setPreparando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [verAjustes, setVerAjustes] = useState(false);
  // El selector del sistema tarda en abrir: un segundo toque no debe lanzar otro.
  const enCurso = useRef(false);
  const avisar = useAvisaEscrito(valor);
  const onCambio = (nuevo: typeof valor) => {
    avisar();
    alCambiar(nuevo);
  };
  const bloqueado = deshabilitado || preparando;

  async function ejecutar(trabajo: () => Promise<void>) {
    if (enCurso.current || bloqueado) return;
    enCurso.current = true;
    setMensaje(null);
    setVerAjustes(false);
    try {
      await trabajo();
    } finally {
      enCurso.current = false;
    }
  }

  const deFoto = (origen: OrigenFoto) =>
    ejecutar(async () => {
      const resultado = await elegirFoto(origen);
      if (resultado.tipo !== 'elegida') {
        setMensaje(mensajeDeResultadoFoto(resultado));
        setVerAjustes(resultado.tipo === 'denegado' && resultado.definitivo);
        return;
      }
      setPreparando(true);
      try {
        onCambio(await prepararFoto(resultado.archivo));
      } catch {
        setMensaje('No pudimos preparar la foto. Elígela de nuevo.');
      } finally {
        setPreparando(false);
      }
    });

  const dePdf = () =>
    ejecutar(async () => {
      const resultado = await elegirPdf();
      if (resultado.tipo === 'elegido') onCambio(resultado.comprobante);
      else setMensaje(mensajeDeResultadoPdf(resultado));
    });

  const esFoto = valor?.type === 'image/jpeg';
  const detalle = valor
    ? [
        valor.tamanoBytes !== undefined ? describirTamano(valor.tamanoBytes) : null,
        esFoto ? 'toca para ampliar' : null,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <Grupo>
      <Cuadricula columnas={3}>
        {[
          <Celda
            key="camara"
            titulo="Tomar foto"
            dibujo="camara"
            deshabilitada={bloqueado}
            onPress={() => void deFoto('camara')}
          />,
          <Celda
            key="galeria"
            titulo="Elegir foto"
            dibujo="celular"
            deshabilitada={bloqueado}
            onPress={() => void deFoto('galeria')}
          />,
          ...(soloFoto
            ? []
            : [
                <Celda
                  key="pdf"
                  titulo="Subir PDF"
                  dibujo="recibosolo"
                  deshabilitada={bloqueado}
                  onPress={() => void dePdf()}
                />,
              ]),
        ]}
      </Cuadricula>
      {valor ? (
        <View style={estilos.elegido}>
          {esFoto ? (
            <ImagenAmpliable
              uri={valor.uri}
              descripcion={`foto del ${que}`}
              cachePolicy="memory"
            >
              <Image
                source={{ uri: valor.uri }}
                contentFit="cover"
                cachePolicy="memory"
                accessibilityLabel={`Foto del ${que}`}
                accessible
                style={estilos.miniatura}
              />
            </ImagenAmpliable>
          ) : (
            <Dibujo nombre="recibosolo" />
          )}
          <View style={estilos.textos}>
            <Text numberOfLines={1} style={estilos.nombre}>
              {valor.nombreVisible}
            </Text>
            {detalle ? <Apoyo>{detalle}</Apoyo> : null}
          </View>
          <Enlace
            titulo="Quitar"
            accessibilityLabel={`Quitar ${que}`}
            color={v6.colores.rojo}
            deshabilitado={bloqueado}
            onPress={() => onCambio(null)}
          />
        </View>
      ) : null}
      {preparando ? <Aviso tono="informacion" mensaje={`Preparando el ${que}…`} /> : null}
      {mensaje ? <Aviso mensaje={mensaje} tono="advertencia" /> : null}
      {verAjustes ? (
        <Boton
          titulo="Abrir ajustes"
          variante="secundario"
          onPress={() => void Linking.openSettings().catch(() => undefined)}
        />
      ) : null}
      {error ? <Aviso mensaje={error} /> : null}
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  elegido: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: v6.medidas.fila },
  miniatura: { width: 62, height: 62, borderRadius: 17, backgroundColor: v6.colores.gris },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  nombre: { ...tipografiaV6.fila, color: v6.colores.tinta },
});
