import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { esFallaDeConexion } from '../../../api/cliente';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useFotosInventario } from '../../../consultas/inventario';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { ImagenAmpliable } from '../../VisorImagen';
import { Enlace } from '../Acciones';
import { Grupo } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';

const MAXIMO = 4;

/** Cómo se entregó: las primeras fotos del inventario. Las URL solo viven en memoria. */
export function FotosEntrega({ contratoId }: { contratoId: string }) {
  const consulta = useFotosInventario(contratoId, 'ENTREGA');
  useRefrescarAlEnfocar(consulta);
  const fotos = consulta.data?.filter((f) => f.foto_url).slice(0, MAXIMO);
  return (
    <Grupo testID="fotos-entrega">
      <Seccion>Fotos de cuando se entregó</Seccion>
      {consulta.isPending ? (
        <Esqueleto filas={1} />
      ) : consulta.data === undefined && esFallaDeConexion(consulta.error) ? (
        <ErrorConReintento
          que="las fotos de entrega"
          error={consulta.error}
          onReintentar={() => void consulta.refetch()}
        />
      ) : consulta.data === undefined ? (
        <Enlace alInicio titulo="Reintentar inventario" onPress={() => void consulta.refetch()} />
      ) : fotos?.length ? (
        <View style={estilos.fotos}>
          {fotos.map((f) => (
            <Foto
              key={f.id}
              uri={f.foto_url!}
              zona={f.zona}
              renovar={() => void consulta.refetch({ cancelRefetch: false })}
            />
          ))}
        </View>
      ) : (
        <Apoyo>Sin fotos disponibles</Apoyo>
      )}
    </Grupo>
  );
}

function Foto({ uri, zona, renovar }: { uri: string; zona: string; renovar: () => void }) {
  const [fallida, setFallida] = useState<string | null>(null);
  const renovada = useRef(false);
  if (fallida === uri) return null;
  const alFallar = () => {
    setFallida(uri);
    if (renovada.current) return;
    renovada.current = true;
    renovar();
  };
  return (
    <ImagenAmpliable
      uri={uri}
      descripcion={`foto de inventario: ${zona}`}
      cachePolicy="memory"
      style={estilos.foto}
      onError={alFallar}
    >
      <Image source={{ uri }} cachePolicy="memory" style={estilos.foto} onError={alFallar} />
    </ImagenAmpliable>
  );
}

const estilos = StyleSheet.create({
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  foto: { width: 72, height: 72, borderRadius: 18 },
});
