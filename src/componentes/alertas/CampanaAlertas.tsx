import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { RolAlertas } from '../../api/alertas';
import { useConteoAlertas } from '../../consultas/alertas';
import { useRefrescarAlEnfocar } from '../../consultas/enfoque';
import { useRefrescarAlVolverAPrimerPlano } from '../../consultas/primerPlano';
import { v2, v6 } from '../../tema';
import { BotonIcono } from '../BotonIcono';
import { TextoV2 } from '../v2/TextoV2';
import { Pildora } from '../v6/Acciones';

/**
 * Campana de las cabeceras de tinta (Panel del arrendador y Mi panel del inquilino): punto lima si el
 * usuario tiene alertas sin leer (sin número, como en el diseño) y abre la lista de su rol. El conteo se
 * refresca al enfocar la pantalla y al volver la app a primer plano; no hay intervalo. Mientras carga,
 * o si el conteo falla, no hay punto: la campana sigue funcionando y no muestra errores.
 *
 * `variante="v2"` (rediseño «Ventanas encendidas»): sin cabecera de tinta ni ícono; es la palabra
 * «Alertas» y, si hay sin leer, un glifo de ventana lleno de tinta (el mismo de la barra inferior).
 *
 * `variante="pildora"` (v6): campana con la palabra «Avisos» y un punto rojo si hay sin leer.
 */
export function CampanaAlertas({
  rol,
  variante = 'icono',
}: {
  rol: RolAlertas;
  variante?: 'icono' | 'v2' | 'pildora';
}) {
  const router = useRouter();
  const conteo = useConteoAlertas(rol);
  useRefrescarAlEnfocar(conteo);
  useRefrescarAlVolverAPrimerPlano(conteo);

  const hayNuevas = (conteo.data?.no_leidas ?? 0) > 0;
  const abrir = () => router.push(rol === 'arrendador' ? '/alertas-arrendador' : '/alertas');
  const etiqueta = hayNuevas ? 'Alertas, hay sin leer' : 'Alertas';

  if (variante === 'pildora') {
    return (
      <View>
        <Pildora
          titulo="Avisos"
          icono="campana"
          sobreColor
          accessibilityLabel={hayNuevas ? 'Avisos, hay sin leer' : 'Avisos'}
          onPress={abrir}
        />
        {hayNuevas ? (
          <View testID="punto-avisos" pointerEvents="none" style={estilos.punto} />
        ) : null}
      </View>
    );
  }
  if (variante === 'v2') {
    return (
      <Pressable
        testID="enlace-alertas"
        accessibilityRole="button"
        accessibilityLabel={etiqueta}
        onPress={abrir}
        hitSlop={6}
        style={estilos.enlace}
      >
        {hayNuevas ? <View testID="alertas-sin-leer" style={estilos.ventana} /> : null}
        <TextoV2 variante="enlace">Alertas</TextoV2>
      </Pressable>
    );
  }
  return (
    <BotonIcono icono="alerta" etiqueta={etiqueta} sobreTinta conPunto={hayNuevas} onPress={abrir} />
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
  enlace: {
    minHeight: v2.medidas.areaTactilMinima,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ventana: {
    width: 10,
    height: 13,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: v2.colores.tinta,
  },
});
