import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { RolAlertas } from '../../../api/alertas';
import { useConteoAlertas } from '../../../consultas/alertas';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useRefrescarAlVolverAPrimerPlano } from '../../../consultas/primerPlano';
import { v6 } from '../../../tema';
import { Pildora } from '../Acciones';

/**
 * «Avisos» en la cabecera de Inicio: con un punto rojo si hay sin leer (sin número) y abre la lista de su rol. El
 * conteo se refresca al enfocar la pantalla y al volver la app a primer plano; no hay intervalo. Mientras carga, o
 * si el conteo falla, no hay punto: la campana sigue funcionando y no muestra errores.
 */
export function CampanaAlertas({ rol }: { rol: RolAlertas }) {
  const router = useRouter();
  const conteo = useConteoAlertas(rol);
  useRefrescarAlEnfocar(conteo);
  useRefrescarAlVolverAPrimerPlano(conteo);
  const hayNuevas = (conteo.data?.no_leidas ?? 0) > 0;

  return (
    <View>
      <Pildora
        titulo="Avisos"
        icono="campana"
        sobreColor
        accessibilityLabel={hayNuevas ? 'Avisos, hay sin leer' : 'Avisos'}
        onPress={() => router.push(rol === 'arrendador' ? '/alertas-arrendador' : '/alertas')}
      />
      {hayNuevas ? <View testID="punto-avisos" pointerEvents="none" style={estilos.punto} /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  punto: {
    position: 'absolute',
    top: 8,
    left: 29,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: v6.colores.fondo,
    backgroundColor: v6.colores.rojo,
  },
});
