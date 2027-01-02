import { MisMensajes } from '@/componentes/v6/conversacion/MisMensajes';
import { ConPortal } from '@/componentes/v6/portal/ConPortal';
import { useJuegoDePestanas } from '@/inquilino/juegoDePestanas';

// Quien busca la tiene de pestaña; con contrato o «Mi arriendo» se abre desde Buscar y lleva «Volver».
export default function PestanaMensajes() {
  const { juego } = useJuegoDePestanas();
  return (
    <ConPortal>
      <MisMensajes conVolver={juego === 'vive'} />
    </ConPortal>
  );
}
