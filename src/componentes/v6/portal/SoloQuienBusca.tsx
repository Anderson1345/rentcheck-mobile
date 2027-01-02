import { useSesion } from '../../../sesion/SesionProvider';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Pantalla } from '../Pantalla';
import { respaldoDeAnuncio } from './rutas';

/** Lo que pide la cuenta de quien busca, abierto con la de quien arrienda. */
export function SoloQuienBusca() {
  const volver = useVolver(respaldoDeAnuncio(useSesion().estado));
  return (
    <Pantalla
      testID="solo-quien-busca"
      cabecera={
        <CabeceraMomento
          tema="gris"
          dibujo="lupa"
          titulo="Es para quien busca arriendo"
          bajada="Con tu cuenta de quien arrienda puedes buscar y ver anuncios."
        />
      }
      pie={<Boton titulo="Volver" onPress={volver} />}
    />
  );
}
