import { type Href, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { MENSAJE_SESION_VENCIDA } from '@/api/errores';
import { AvisoIngreso } from '@/componentes/v6/acceso/AvisoIngreso';
import { EscenaBienvenida, TituloBienvenida } from '@/componentes/v6/acceso/Bienvenida';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { useSesion } from '@/sesion/SesionProvider';

const RUTA_GALERIA = '/galeria-v6' as Href;

// Cada entrada lleva a su pantalla con su rol: el rol nunca se adivina (ver PantallaEntrar).
//   Tengo inmuebles  → /registro-arrendador (cuenta nueva de arrendador).
//   Soy inquilino    → /activar (el código que le dieron).
//   Ya tengo cuenta  → /login-arrendador («Entrar», donde se elige Arrendador o Inquilino).
export default function Bienvenida() {
  const router = useRouter();
  const { aviso } = useSesion();

  return (
    <EscenaBienvenida>
      <TituloBienvenida
        titulo="Tus arriendos, al día"
        bajada="Contratos, pagos y recibos en el celular."
      />
      {aviso === 'SESION_VENCIDA' ? <AvisoIngreso tono="info" mensaje={MENSAJE_SESION_VENCIDA} /> : null}
      <Boton
        testID="entrada-arrendador"
        titulo="Tengo inmuebles"
        detalle="Quiero llevar mis arriendos"
        onPress={() => router.push('/registro-arrendador')}
      />
      <Boton
        testID="entrada-inquilino"
        titulo="Soy inquilino"
        detalle="Me dieron un código"
        variante="secundario"
        onPress={() => router.push('/activar')}
      />
      <Enlace
        testID="entrada-ya-tengo-cuenta"
        titulo="Ya tengo cuenta"
        onPress={() => router.push('/login-arrendador')}
      />
      {__DEV__ ? (
        <View style={estilos.pruebas}>
          <Enlace titulo="Diagnóstico" onPress={() => router.push('/diagnostico')} />
          <Enlace titulo="Galería v6" onPress={() => router.push(RUTA_GALERIA)} />
        </View>
      ) : null}
    </EscenaBienvenida>
  );
}

const estilos = StyleSheet.create({
  pruebas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
});
