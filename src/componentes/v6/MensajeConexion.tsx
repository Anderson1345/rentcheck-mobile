import { StyleSheet, View } from 'react-native';

import { useConectando } from '../../consultas/conexion';
import { v6 } from '../../tema';
import { Pildora } from './Acciones';
import { AvisoIngreso } from './acceso/AvisoIngreso';
import { BarraSinConexion } from './BarraSinConexion';
import { Boton } from './Boton';
import { Dibujo } from './Dibujo';
import { type QueSeVe, useBloque } from './MarcoConexion';
import { Cuerpo, Seccion } from './Textos';

export const TITULO_CONECTANDO = 'Estamos conectando';
export const DETALLE_CONECTANDO = 'Puede tardar un minuto. No tienes que hacer nada.';
export const tituloNoCargo = (que: string) => `No pudimos traer ${que}`;
export const DETALLE_NO_CARGO =
  'Tus datos están guardados. Mira si tienes internet y prueba otra vez.';
export const PROBAR_OTRA_VEZ = 'Probar otra vez';

interface Props {
  estado: 'conectando' | 'no-cargo';
  /** «tus contratos»: completa «No pudimos traer…». */
  que?: string;
  onReintentar?: () => void;
}

/** El mensaje del centro, cuando todavía no hay nada que mostrar. */
export function MensajeConexion({ estado, que = 'esto', onReintentar }: Props) {
  const conectando = estado === 'conectando';
  return (
    <View
      testID={`conexion-${estado}`}
      accessibilityLiveRegion="polite"
      style={estilos.centro}
    >
      <Dibujo nombre={conectando ? 'reloj' : 'internet'} />
      <Seccion style={estilos.texto}>{conectando ? TITULO_CONECTANDO : tituloNoCargo(que)}</Seccion>
      <Cuerpo color={v6.colores.apoyo} style={estilos.texto}>
        {conectando ? DETALLE_CONECTANDO : DETALLE_NO_CARGO}
      </Cuerpo>
      {!conectando && onReintentar ? (
        <Boton titulo={PROBAR_OTRA_VEZ} onPress={onReintentar} style={estilos.boton} />
      ) : null}
    </View>
  );
}

/** La barra fina de arriba, cuando ya hay algo a la vista. */
export function BarraConexion({ ve, onReintentar }: { ve: QueSeVe; onReintentar: () => void }) {
  if (ve.modo === 'barra-conectando') {
    return (
      <BarraSinConexion
        testID="barra-conectando"
        mensaje={`${TITULO_CONECTANDO}. ${DETALLE_CONECTANDO}`}
      />
    );
  }
  if (ve.modo !== 'barra-no-cargo') return null;
  return (
    <View style={estilos.barra}>
      <BarraSinConexion
        testID="barra-sin-conexion"
        mensaje={
          ve.que
            ? `${tituloNoCargo(ve.que)}. Mira si tienes internet y prueba otra vez.`
            : 'Sin conexión. Ves lo último que se cargó.'
        }
      />
      <View style={estilos.alInicio}>
        <Pildora titulo={PROBAR_OTRA_VEZ} onPress={onReintentar} />
      </View>
    </View>
  );
}

/** En las pantallas de acceso el mensaje va debajo del botón que se acaba de tocar, no arriba. */
export function ConectandoBajoElBoton({ enviando }: { enviando: boolean }) {
  useBloque({ clase: 'boton' });
  const conectando = useConectando();
  if (!enviando || !conectando) return null;
  return <AvisoIngreso tono="info" mensaje={`${TITULO_CONECTANDO}. ${DETALLE_CONECTANDO}`} />;
}

const estilos = StyleSheet.create({
  centro: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 26 },
  texto: { textAlign: 'center' },
  boton: { alignSelf: 'stretch', marginTop: 12 },
  barra: { gap: 10 },
  alInicio: { alignItems: 'flex-start' },
});
