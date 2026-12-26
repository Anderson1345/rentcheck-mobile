import { StyleSheet, View } from 'react-native';

import type { TipoUnidad } from '../../api/inmuebles';
import { ETIQUETA_TIPO_UNIDAD } from '../../inmuebles/etiquetas';
import type { NombreDibujo } from '../v6/dibujos';
import { Celda, Cuadricula } from '../v6/Listas';
import { useEsLaPregunta } from '../v6/foco';
import { Seccion } from '../v6/Textos';

const TIPOS: readonly [TipoUnidad, NombreDibujo, string][] = [
  ['APARTAMENTO', 'edificio', 'Apto'],
  ['CASA', 'casa', 'Casa'],
  ['HABITACION', 'habitacion', 'Habitación'],
  ['LOCAL', 'local', 'Local'],
  ['PARQUEADERO', 'parqueadero', 'Parqueo'],
];

interface Props {
  valor: TipoUnidad;
  onCambio: (tipo: TipoUnidad) => void;
}

/** Las cinco opciones a la vista, cada una con su dibujo: el objeto es el botón. */
export function SelectorTipoUnidad({ valor, onCambio }: Props) {
  const { es } = useEsLaPregunta('¿Qué es?');
  return (
    <View style={estilos.contenedor}>
      {es ? null : <Seccion>¿Qué es?</Seccion>}
      <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de unidad">
        <Cuadricula columnas={3}>
          {TIPOS.map(([tipo, dibujo, titulo]) => (
            <Celda
              key={tipo}
              titulo={titulo}
              dibujo={dibujo}
              elegida={tipo === valor}
              accessibilityLabel={ETIQUETA_TIPO_UNIDAD[tipo]}
              onPress={() => onCambio(tipo)}
            />
          ))}
        </Cuadricula>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({ contenedor: { gap: 14 } });
