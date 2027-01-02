import { ConPortal } from '@/componentes/v6/portal/ConPortal';
import { PersonasBloqueadas } from '@/componentes/v6/portal/PersonasBloqueadas';

export default function PantallaBloqueados() {
  return (
    <ConPortal>
      <PersonasBloqueadas rol="arrendador" />
    </ConPortal>
  );
}
