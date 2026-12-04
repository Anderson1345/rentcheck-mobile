import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { PantallaAcceso } from '@/componentes/v2/acceso/PantallaAcceso';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { Ventana } from '@/componentes/v2/Ventana';
import type { RolSesion } from '@/sesion/tipos';
import { v2 } from '@/tema';

const ROLES: { rol: RolSesion; titulo: string; descripcion: string }[] = [
  {
    rol: 'arrendador',
    titulo: 'Arriendo mis inmuebles',
    descripcion: 'Cobro, apruebo pagos y emito recibos.',
  },
  {
    rol: 'inquilino',
    titulo: 'Vivo en arriendo',
    descripcion: 'Reporto mi pago con una foto y guardo mis recibos.',
  },
];

/** Paso 1 de 2: de qué lado de la puerta está la persona. La ventana encendida marca la elección. */
export default function ElegirRol() {
  const router = useRouter();
  const [rol, setRol] = useState<RolSesion>('arrendador');

  return (
    <PantallaAcceso
      etiqueta="Paso 1 de 2"
      pie={
        <AccionPrincipal
          variante="clara"
          titulo="Continuar"
          onPress={() => router.push(rol === 'arrendador' ? '/login-arrendador' : '/activar')}
        />
      }
    >
      <TextoV2 variante="tituloPantalla" color={v2.colores.yeso} accessibilityRole="header" style={estilos.titulo}>
        ¿De qué lado de la puerta estás?
      </TextoV2>
      <View accessibilityRole="radiogroup">
        {ROLES.map((opcion, i) => {
          const elegido = opcion.rol === rol;
          return (
            <Pressable
              key={opcion.rol}
              testID={`rol-${opcion.rol}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: elegido, selected: elegido }}
              accessibilityLabel={`${opcion.titulo}. ${opcion.descripcion}`}
              onPress={() => setRol(opcion.rol)}
              style={[estilos.fila, i === ROLES.length - 1 && estilos.ultima]}
            >
              <View style={estilos.ventana}>
                <Ventana estado={elegido ? 'pagado' : 'libre'} tamano="seleccion" brillo={elegido} />
              </View>
              <View style={estilos.textos}>
                <TextoV2 variante="tituloFila" color={v2.colores.yeso}>
                  {opcion.titulo}
                </TextoV2>
                <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoSec} style={estilos.descripcion}>
                  {opcion.descripcion}
                </TextoV2>
              </View>
            </Pressable>
          );
        })}
      </View>
      <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer} style={estilos.nota}>
        La ventana encendida marca tu elección.
      </TextoV2>
    </PantallaAcceso>
  );
}

const estilos = StyleSheet.create({
  titulo: { marginTop: 26, marginBottom: 30 },
  fila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingVertical: 22,
    borderTopWidth: 1,
    borderTopColor: v2.acceso.separador,
  },
  ultima: { borderBottomWidth: 1, borderBottomColor: v2.acceso.separador },
  ventana: { marginTop: 6 },
  textos: { flex: 1 },
  descripcion: { marginTop: 4, fontSize: 15 },
  nota: { marginTop: 18 },
});
