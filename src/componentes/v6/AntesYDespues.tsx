// Una zona como se entregó y como quedó: dos fotos, cada una con su fecha. Si falta un lado se dice y no se inventa. La
// app no concluye nada: las miran los dos.
import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { PortadaInmueble } from '../inmuebles/PortadaInmueble';
import { Apoyo } from './Textos';

const c = v6.colores;

export interface FotoConFecha {
  id: string;
  /** URL firmada: vive en memoria. `null` si el archivo no está. */
  url: string | null;
  /** «1 de junio de 2026». */
  fecha: string;
}

interface Props {
  zona: string;
  antes: FotoConFecha | null;
  despues: FotoConFecha | null;
  titulos?: { antes: string; despues: string };
  /** La firma venció. */
  onRenovar: () => void;
}

export function AntesYDespues({
  zona,
  antes,
  despues,
  titulos = { antes: 'Al entregar', despues: 'Al devolver' },
  onRenovar,
}: Props) {
  const lado = (titulo: string, foto: FotoConFecha | null) => (
    <View style={estilos.lado}>
      {foto ? (
        <PortadaInmueble
          url={foto.url}
          variante="cuadro"
          inmuebleId={`inventario:${foto.id}`}
          descripcion={`${zona}, ${titulo.toLowerCase()}, ${foto.fecha}`}
          alFallarUrl={onRenovar}
          ampliable
        />
      ) : (
        <View style={estilos.sinFoto}>
          <Apoyo style={estilos.centrado}>No hay foto</Apoyo>
        </View>
      )}
      <Text style={estilos.titulo}>{titulo}</Text>
      {foto ? <Apoyo>{foto.fecha}</Apoyo> : null}
    </View>
  );
  return (
    <View testID="antes-y-despues" style={estilos.par}>
      {lado(titulos.antes, antes)}
      {lado(titulos.despues, despues)}
    </View>
  );
}

const estilos = StyleSheet.create({
  par: { flexDirection: 'row', gap: 10 },
  lado: { flex: 1, minWidth: 0, gap: 4 },
  sinFoto: {
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    borderRadius: 18,
    backgroundColor: c.relleno,
  },
  centrado: { textAlign: 'center' },
  titulo: { ...tipografiaV6.etiqueta, color: c.tinta },
});
