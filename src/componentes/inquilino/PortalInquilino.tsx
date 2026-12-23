// Piezas que comparten las pantallas del inquilino: contrato no encontrado, el aviso de un código pendiente,
// el esqueleto de Inicio y las fotos de entrega. Solo lectura: todo valor es el que responde el servidor.

import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { FotoInventario } from '../../api/inventario';
import { useRefrescarContratosInquilino } from '../../consultas/inquilino';
import { claveCachePortada } from '../../inmuebles/claveImagen';
import { useContratoSeleccionado } from '../../inquilino/ContratoSeleccionado';
import { useVincularPendiente } from '../../sesion/useVincularPendiente';
import { v5 } from '../../tema';
import { Aviso } from '../Aviso';
import { EsqueletoCarga } from '../EsqueletoCarga';
import { EstadoMensaje } from '../EstadoMensaje';
import { Boton } from '../v5/Boton';
import { estilosInquilino } from '../v5/inquilino/estilos';
import { Titular } from '../v5/Titular';
import { ImagenAmpliable } from '../VisorImagen';

/** El servidor responde 404 igual para un contrato ajeno, desvinculado o cancelado. */
export function ContratoNoEncontrado({
  textoBoton,
  onPress,
}: {
  /** Sin acción cuando la cabecera ya ofrece «Volver». */
  textoBoton?: string;
  onPress?: () => void;
}) {
  return (
    <EstadoMensaje
      titulo="No encontramos este contrato"
      mensaje="Puede que ya no esté vinculado a tu cuenta."
    >
      {textoBoton && onPress ? <Boton titulo={textoBoton} onPress={onPress} /> : null}
    </EstadoMensaje>
  );
}

/**
 * "Ya tengo cuenta": si la activación dejó un código pendiente, se vincula al entrar. Al terminar
 * se vuelve a pedir la lista de contratos y se selecciona el contrato vinculado.
 */
export function AvisoVinculacionPendiente() {
  const vinculacion = useVincularPendiente();
  const { seleccionar } = useContratoSeleccionado();
  const refrescar = useRefrescarContratosInquilino();
  const vinculadoId = vinculacion.estado === 'vinculado' ? vinculacion.contrato.id : null;

  useEffect(() => {
    if (vinculadoId === null) return;
    seleccionar(vinculadoId);
    void refrescar();
  }, [vinculadoId, seleccionar, refrescar]);

  if (vinculacion.estado === 'vinculando') {
    return <Aviso tono="informacion" mensaje="Agregando tu contrato…" />;
  }
  if (vinculacion.estado === 'vinculado') {
    return (
      <Aviso
        tono="exito"
        mensaje={`Contrato agregado: ${vinculacion.contrato.unidad.nombre} · ${vinculacion.contrato.inmueble.direccion}.`}
      />
    );
  }
  if (vinculacion.estado === 'error') return <Aviso mensaje={vinculacion.mensaje} />;
  return null;
}

/** Mientras carga Inicio: un bloque por sección. */
export function EsqueletoMiPanel() {
  return (
    <View testID="esqueleto-mi-panel" style={estilos.esqueleto}>
      <EsqueletoCarga filas={2} />
      <EsqueletoCarga filas={1} />
      <EsqueletoCarga filas={2} />
    </View>
  );
}

function FotoEntrega({ foto }: { foto: FotoInventario }) {
  const [fallida, setFallida] = useState(false);
  const url = fallida ? null : foto.foto_url;
  return (
    <View style={estilos.foto}>
      {url ? (
        <ImagenAmpliable
          uri={url}
          descripcion={`Foto de entrega: ${foto.zona}`}
          onError={() => setFallida(true)}
        >
          <Image
            source={{
              uri: url,
              cacheKey: claveCachePortada(`inventario:${foto.id}`, url) ?? undefined,
            }}
            contentFit="cover"
            accessibilityLabel={`Foto de entrega: ${foto.zona}`}
            accessible
            onError={() => setFallida(true)}
            style={estilos.imagen}
          />
        </ImagenAmpliable>
      ) : (
        <View style={[estilos.imagen, estilos.sinFoto]}>
          <Text style={estilosInquilino.nota}>Foto no disponible</Text>
        </View>
      )}
      <Text style={estilosInquilino.nota}>{foto.zona}</Text>
    </View>
  );
}

/** Cuadrícula de fotos de entrega con su zona. Una URL nula o caída no rompe nada. */
export function FotosEntrega({ fotos }: { fotos: FotoInventario[] }) {
  if (fotos.length === 0) return null;
  return (
    <View style={estilos.grupo}>
      <Titular nivel="seccion">Fotos de entrega</Titular>
      <View style={estilos.cuadricula}>
        {fotos.map((f) => (
          <FotoEntrega key={f.id} foto={f} />
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  esqueleto: { gap: 24 },
  cuadricula: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  foto: { width: '48%', gap: 4 },
  imagen: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12 },
  sinFoto: {
    backgroundColor: v5.colores.campoFondo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
});
