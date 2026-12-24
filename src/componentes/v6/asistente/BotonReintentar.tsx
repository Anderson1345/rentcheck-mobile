import { tituloReintento } from '../../../asistente/reintento';
import { useCuentaRegresiva } from '../../../utilidades/cuentaRegresiva';
import { Boton } from '../Boton';

interface Props {
  /** Segundos de espera antes de poder tocarlo. El componente se monta con cada fallo (por su `key`). */
  segundos: number;
  onReintentar: () => void;
  /** Mientras se reenvía, el botón queda inactivo. */
  ocupado?: boolean;
}

/**
 * "Reintentar" del asistente cuando el proveedor de IA está ocupado: deshabilitado con una cuenta regresiva
 * ("Reintentar en 7 s") y habilitado al llegar a 0. La cuenta se calcula contra el reloj (useCuentaRegresiva).
 */
export function BotonReintentar({ segundos, onReintentar, ocupado = false }: Props) {
  const { restantes } = useCuentaRegresiva(segundos);
  return (
    <Boton
      titulo={tituloReintento(restantes)}
      variante="secundario"
      deshabilitado={restantes > 0 || ocupado}
      // Defensa extra: aunque algo llame al manejador antes de tiempo, no se reenvía hasta que termine la cuenta.
      onPress={() => {
        if (restantes > 0 || ocupado) return;
        onReintentar();
      }}
    />
  );
}
