import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PanelArrendador } from '../../api/panel';
import { inicialesDe } from '../../contratos/lectura';
import { textoCorte } from '../../panel/presentacion';
import { useSesion } from '../../sesion/SesionProvider';
import { fuentes, v2 } from '../../tema';
import { CampanaAlertas } from '../alertas/CampanaAlertas';
import { TextoV2 } from '../v2/TextoV2';

/**
 * Encabezado del Panel v2: «Diciembre · corte jue 3 dic» (el mes y el día del corte que da el servidor),
 * el enlace a las alertas y el círculo de tinta con las iniciales, que abre el perfil. No hay saludo:
 * la cifra del recaudo es la protagonista.
 */
export function EncabezadoPanel({ panel }: { panel: PanelArrendador | undefined }) {
  const router = useRouter();
  const { usuario } = useSesion();
  const nombre = usuario?.nombre ?? '';
  return (
    <View style={estilos.fila}>
      <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer} style={estilos.corte}>
        {panel ? textoCorte(panel.mes, panel.calculado_para) : 'Tu panel'}
      </TextoV2>
      <View style={estilos.derecha}>
        <CampanaAlertas rol="arrendador" variante="v2" />
        <Pressable
          testID="avatar-perfil"
          accessibilityRole="button"
          accessibilityLabel={nombre ? `Perfil de ${nombre}` : 'Perfil'}
          onPress={() => router.push('/perfil')}
          hitSlop={2}
          style={estilos.avatar}
        >
          <TextoV2 variante="filaTitulo" color={v2.colores.ambar} style={estilos.iniciales}>
            {inicialesDe(nombre)}
          </TextoV2>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  corte: { flex: 1 },
  derecha: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: v2.colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iniciales: { fontFamily: fuentes.extranegrita, fontSize: 14 },
});
