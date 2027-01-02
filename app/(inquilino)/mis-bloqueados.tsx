import { ConPortal } from '@/componentes/v6/portal/ConPortal';
import { PersonasBloqueadas } from '@/componentes/v6/portal/PersonasBloqueadas';

export default function PantallaMisBloqueados() {
  return (
    <ConPortal>
      <PersonasBloqueadas rol="inquilino" />
    </ConPortal>
  );
}
