import { AvisoV6 } from '../Listas';

/** R37: en la visita de quien busca, y en el chat cuando el servidor lo pide. */
export function NoPagues() {
  return (
    <AvisoV6
      testID="no-pagues"
      dibujo="alerta"
      tono="ambar"
      titulo="No pagues antes de ver el lugar y firmar"
      texto="Ni para separar, ni para apartar la visita."
    />
  );
}
