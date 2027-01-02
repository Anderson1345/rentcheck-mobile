// Quién paga un arreglo, para los dos roles: lo que se propuso y falta responder, o cómo quedó lo que se aceptó. Nada es
// deuda ni descuento mientras no respondan (R26).
import { conMayuscula } from '../../../pagos/presentacion';
import { type Href, useRouter } from 'expo-router';

import { retirarCobro, type RolArreglo } from '../../../api/mantenimiento';
import { useEnvio } from '../../../consultas/useEnvio';
import {
  cobroPropio,
  cobroVigente,
  type DetalleArreglo,
  loQuePropone,
  sePerdono,
  seQuitoLoQueFaltaba,
  TEXTO_SE_QUITO,
} from '../../../mantenimiento/detalle';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { EsperaRespuesta } from '../EsperaRespuesta';
import { Fila } from '../Listas';

/** La pantalla de una propuesta de cobro o de descuento. */
export const rutaCobroDeArreglo = (rol: RolArreglo, solicitudId: string, cobroId: string): Href =>
  ({
    pathname: `/${rol === 'arrendador' ? 'mantenimiento' : 'solicitud'}/[id]/cobro`,
    params: { id: solicitudId, cobroId },
  }) as unknown as Href;

export function QuienPaga({
  arreglo,
  rol,
  otra,
}: {
  arreglo: DetalleArreglo;
  rol: RolArreglo;
  otra: string;
}) {
  const router = useRouter();
  const envio = useEnvio(rol);
  const cobro = cobroVigente(arreglo);
  if (!cobro) return null;
  const ver = () => router.push(rutaCobroDeArreglo(rol, arreglo.id, cobro.id));
  const mio = cobroPropio(cobro, rol);
  if (cobro.estado === 'PROPUESTO') {
    return (
      <EsperaRespuesta
        testID="cobro-propuesto"
        dibujo="monedas"
        mio={mio}
        otra={otra}
        que={loQuePropone(cobro, rol, otra)}
        onResponder={ver}
        onRetirar={() => void envio.enviar(() => retirarCobro(rol, arreglo.id, cobro.id))}
        retirando={envio.enviando}
        error={envio.error}
      />
    );
  }
  const quitar = cobro.quitar_pedido_por;
  if (quitar) {
    const loPediYo = (quitar === 'ARRENDADOR') === (rol === 'arrendador');
    return (
      <EsperaRespuesta
        testID="quitar-descuento"
        dibujo="monedas"
        mio={loPediYo}
        otra={otra}
        que="Que ya no se descuente lo que falta"
        onResponder={ver}
      />
    );
  }
  const valor = centavosAPesosTexto(cobro.valor_centavos);
  const falta = cobro.pendiente_centavos;
  return cobro.sentido === 'LO_PAGA_EL_INQUILINO' ? (
    <Fila
      testID="cobro-aceptado"
      dibujo="monedas"
      titulo={
        sePerdono(cobro)
          ? `${rol === 'arrendador' ? `${conMayuscula(otra)} aceptó` : 'Aceptaste'} pagar ${valor}`
          : rol === 'arrendador'
            ? `${conMayuscula(otra)} paga ${valor}`
            : `Pagas ${valor}`
      }
      detalle={
        sePerdono(cobro)
          ? rol === 'arrendador'
            ? 'Perdonaste lo que faltaba'
            : 'Te perdonaron lo que faltaba'
          : falta > 0
            ? `Faltan ${centavosAPesosTexto(falta)}`
            : 'Ya se pagó'
      }
      onPress={ver}
    />
  ) : (
    <Fila
      testID="cobro-aceptado"
      dibujo="monedas"
      titulo={
        seQuitoLoQueFaltaba(cobro)
          ? TEXTO_SE_QUITO
          : rol === 'arrendador'
            ? `Le descuentas ${valor}`
            : `Te descuentan ${valor}`
      }
      detalle={seQuitoLoQueFaltaba(cobro) ? 'Lo de los meses que ya pasaron queda igual' : 'Del arriendo'}
      onPress={ver}
    />
  );
}
