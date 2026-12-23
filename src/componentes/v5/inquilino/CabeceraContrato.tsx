// Arriba de Inicio, Pagos y Solicitudes del inquilino: el contrato elegido, «Mis contratos» para cambiarlo y,
// en Inicio, el saludo y la campana.
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { ContratoInquilinoResumen } from '../../../api/inquilino';
import { CampanaAlertas } from '../../alertas/CampanaAlertas';
import { Casa } from '../../v2/Casa';
import { BotonTexto } from '../BotonTexto';
import { estilosInquilino } from './estilos';

export function CabeceraContrato({
  contrato,
  nombre,
  mostrarCampana = false,
}: {
  contrato: ContratoInquilinoResumen | null;
  nombre?: string;
  mostrarCampana?: boolean;
}) {
  const router = useRouter();
  const texto = contrato ? `${contrato.inmueble.direccion} · ${contrato.unidad.nombre}` : null;
  return (
    <View style={estilos.cabecera}>
      {texto ? <Casa ancho={26} alto={16} ventanas={[]} animar={false} /> : null}
      <View style={estilos.textos}>
        {texto ? (
          <Text accessibilityRole="header" style={estilosInquilino.fuerte}>
            {texto}
          </Text>
        ) : null}
        {nombre ? <Text style={estilosInquilino.nota}>{`Hola, ${nombre}`}</Text> : null}
      </View>
      {texto ? (
        <BotonTexto
          titulo="Mis contratos"
          accessibilityLabel={`Cambiar de contrato. ${texto}`}
          onPress={() => router.push('/mis-contratos')}
        />
      ) : null}
      {mostrarCampana ? <CampanaAlertas rol="inquilino" /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textos: { flex: 1, minWidth: 0 },
});
