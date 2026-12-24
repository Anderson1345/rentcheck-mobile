import { StyleSheet, View } from 'react-native';

import { mensajeDeError } from '../../api/errores';
import { Aviso } from '../Aviso';
import { Boton } from './Boton';

/** Error de una consulta de lectura: mensaje en español y «Reintentar». */
export function ErrorConReintento({
  error,
  onReintentar,
}: {
  error: unknown;
  onReintentar: () => void;
}) {
  return (
    <View style={estilos.grupo}>
      <Aviso mensaje={mensajeDeError(error)} />
      <Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} />
    </View>
  );
}

const estilos = StyleSheet.create({ grupo: { gap: 12 } });
