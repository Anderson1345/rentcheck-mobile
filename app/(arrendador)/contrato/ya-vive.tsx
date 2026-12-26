import { type Href, useRouter } from 'expo-router';
import { View } from 'react-native';

import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Fila } from '@/componentes/v6/Listas';
import { NOMBRES_PASO } from '@/componentes/v6/nuevo-contrato/pasos';
import { Pantalla } from '@/componentes/v6/Pantalla';

/** Un contrato nuevo, o anotar un arriendo que ya existe: quien ya vive ahí no necesita otro contrato. */
export default function YaVive() {
  const router = useRouter();
  const volver = useVolver('/contratos-arrendador');
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="¿Ya vive alguien ahí?" onVolver={volver} />}>
      <View style={{ gap: 8 }}>
        <Fila
          testID="no-vive-nadie"
          dibujo="contrato"
          titulo="No, voy a hacer el contrato"
          detalle={`Se escribe en ${NOMBRES_PASO.length} pasos`}
          onPress={() => router.push('/contrato/nuevo')}
        />
        <Fila
          testID="ya-vive"
          dibujo="llave"
          titulo="Sí, ya le arriendo a alguien"
          detalle="Quedan sus pagos y sus recibos"
          onPress={() => router.push('/contrato/existente' as unknown as Href)}
        />
        <Fila
          testID="tengo-invitacion"
          dibujo="sobre"
          titulo="Me mandaron una invitación"
          detalle="Con un enlace o un código"
          onPress={() => router.push('/invitacion' as Href)}
        />
      </View>
    </Pantalla>
  );
}
