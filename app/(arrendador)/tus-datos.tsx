import { type Href, useRouter } from 'expo-router';

import { useVolver } from '@/componentes/navegacion/useVolver';
import { TusDatos } from '@/componentes/v6/cuenta/TusDatos';

export default function TusDatosArrendador() {
  const router = useRouter();
  const volver = useVolver('/quien-ve' as Href);
  return (
    <TusDatos
      rol="arrendador"
      onVolver={volver}
      onPerfil={() => router.push('/perfil')}
      onContrato={(id) => router.push({ pathname: '/contrato/[id]', params: { id } } as Href)}
    />
  );
}
