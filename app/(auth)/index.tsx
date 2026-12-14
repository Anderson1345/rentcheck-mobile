import { type Href, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { MENSAJE_SESION_VENCIDA } from '@/api/errores';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { AvisoIngreso } from '@/componentes/v5/acceso/AvisoIngreso';
import { CarruselBienvenida } from '@/componentes/v5/acceso/CarruselBienvenida';
import { TarjetaRol } from '@/componentes/v5/acceso/TarjetaRol';
import { useSesion } from '@/sesion/SesionProvider';
import { v5 } from '@/tema';

const RUTA_GALERIA_V5 = '/galeria-v5' as Href;

// Cada entrada abre «Entrar» con su pestaña y su rol: el rol nunca se adivina (ver PantallaEntrar).
//   Soy arrendador            → /login-arrendador: «Con correo», rol arrendador.
//   Soy inquilino             → /activar: «Con código de inquilino».
//   Ya tengo cuenta · Entrar  → /login-arrendador: «Con correo», rol arrendador.
export default function Bienvenida() {
  const router = useRouter();
  const { aviso } = useSesion();

  return (
    <CarruselBienvenida
      aviso={
        aviso === 'SESION_VENCIDA' ? (
          <View style={estilos.aviso}>
            <AvisoIngreso tono="info" mensaje={MENSAJE_SESION_VENCIDA} />
          </View>
        ) : null
      }
    >
      <StatusBar style="light" />
      <View style={estilos.roles}>
        <TarjetaRol testID="entrada-arrendador" icono="inmuebles" titulo="Soy arrendador"
          detalle="Tengo inmuebles" onPress={() => router.push('/login-arrendador')} />
        <TarjetaRol testID="entrada-inquilino" icono="llave" titulo="Soy inquilino"
          detalle="Tengo un código" onPress={() => router.push('/activar')} />
      </View>
      <BotonTexto testID="entrada-ya-tengo-cuenta" titulo="Ya tengo cuenta · Entrar" style={estilos.cuenta}
        onPress={() => router.push('/login-arrendador')} />
      {__DEV__ ? (
        <View style={estilos.pruebas}>
          <BotonTexto titulo="Diagnóstico" onPress={() => router.push('/diagnostico')} />
          <BotonTexto titulo="Galería" onPress={() => router.push('/galeria')} />
          <BotonTexto titulo="Galería v5" color={v5.colores.texto} onPress={() => router.push(RUTA_GALERIA_V5)} />
        </View>
      ) : null}
    </CarruselBienvenida>
  );
}

const estilos = StyleSheet.create({
  aviso: { marginBottom: 12 },
  roles: { flexDirection: 'row', alignItems: 'stretch', gap: 10, marginTop: 4 },
  cuenta: { alignSelf: 'center', marginTop: 6 },
  pruebas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
});
