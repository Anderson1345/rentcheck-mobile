import { useRouter } from 'expo-router';

import { useVolver } from '@/componentes/navegacion/useVolver';
import { TusDatos } from '@/componentes/v6/cuenta/TusDatos';
import { rutaBloqueados } from '@/portal/rutas';

export default function MisDatosInquilino() {
  const router = useRouter();
  const volver = useVolver('/mas');
  return (
    <TusDatos
      rol="inquilino"
      onVolver={volver}
      onPerfil={() => router.push('/mi-perfil')}
      onBloqueados={() => router.push(rutaBloqueados('inquilino'))}
    />
  );
}
