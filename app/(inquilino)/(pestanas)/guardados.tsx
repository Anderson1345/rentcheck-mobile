import { ConPortal } from '@/componentes/v6/portal/ConPortal';
import { Guardados } from '@/componentes/v6/portal/Guardados';
import { useJuegoDePestanas } from '@/inquilino/juegoDePestanas';

// Quien busca la tiene de pestaña; con contrato o «Mi arriendo» se abre desde Buscar y lleva «Volver».
export default function PestanaGuardados() {
  const { juego } = useJuegoDePestanas();
  return (
    <ConPortal>
      <Guardados conVolver={juego === 'vive'} />
    </ConPortal>
  );
}
