import { Buscar } from '@/componentes/v6/portal/Buscar';
import { ConPortal } from '@/componentes/v6/portal/ConPortal';
import { useJuegoDePestanas } from '@/inquilino/juegoDePestanas';

// Con contrato o «Mi arriendo», Guardados y Mensajes no son pestañas: se abren desde aquí.
export default function PestanaBuscar() {
  const { juego } = useJuegoDePestanas();
  return (
    <ConPortal>
      <Buscar enPestana conAccesos={juego === 'vive'} />
    </ConPortal>
  );
}
