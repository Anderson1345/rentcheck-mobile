import { QueryClientContext } from '@tanstack/react-query';
import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';

import { esFallaDeConexion } from '../../api/cliente';
import { mensajeDeError } from '../../api/errores';
import { probarOtraVez } from '../../consultas/cliente-consultas';
import { useSinInternet } from '../../consultas/conexion';
import { Aviso } from '../Aviso';
import { Boton } from './Boton';
import { useBloque } from './MarcoConexion';
import { MensajeConexion } from './MensajeConexion';
import { Apoyo } from './Textos';

interface Props {
  error: unknown;
  /** Lo que no se pudo traer: completa «No pudimos traer…» («tus contratos», «este pago»). */
  que: string;
  onReintentar: () => void;
}

/**
 * Una lectura que falló. Si contestó el servidor, su mensaje y «Reintentar». Si fue la conexión, lo cuenta la pantalla
 * una sola vez (ver MarcoConexion) y este bloque solo dice que falta.
 */
export function ErrorConReintento({ error, que, onReintentar }: Props) {
  const cliente = useContext(QueryClientContext);
  const deConexion = esFallaDeConexion(error);
  const sinInternet = useSinInternet();
  const ve = useBloque(deConexion ? { clase: 'fallo', que, reintentar: onReintentar } : null);
  if (deConexion) {
    if (ve === null) {
      const reintentar = () => {
        onReintentar();
        probarOtraVez(cliente);
      };
      return (
        <MensajeConexion
          estado={sinInternet ? 'sin-internet' : 'no-cargo'}
          que={que}
          onReintentar={reintentar}
        />
      );
    }
    return ve.conDatos ? <Apoyo testID="falta-por-cargar">Falta por cargar.</Apoyo> : null;
  }
  return (
    <View style={estilos.grupo}>
      <Aviso mensaje={mensajeDeError(error)} />
      <Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} />
    </View>
  );
}

const estilos = StyleSheet.create({ grupo: { gap: 12 } });
