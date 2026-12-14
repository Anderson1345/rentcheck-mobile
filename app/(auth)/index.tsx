import { type Href, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { MENSAJE_SESION_VENCIDA } from '@/api/errores';
import { AvisoAcceso } from '@/componentes/v2/acceso/AvisoAcceso';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { CarruselBienvenida } from '@/componentes/v5/acceso/CarruselBienvenida';
import { useSesion } from '@/sesion/SesionProvider';
import { v5 } from '@/tema';

const RUTA_ROL = '/rol' as Href;
const RUTA_GALERIA_V5 = '/galeria-v5' as Href;

export default function Bienvenida() {
  const router = useRouter();
  const { aviso } = useSesion();

  return (
    <CarruselBienvenida>
      <StatusBar style="light" />
      {aviso === 'SESION_VENCIDA' ? <AvisoAcceso mensaje={MENSAJE_SESION_VENCIDA} /> : null}
      <View style={estilos.roles}>
        <Boton variante="ambar" titulo="Soy arrendador · Tengo inmuebles" style={estilos.rol}
          onPress={() => router.push('/login-arrendador')} />
        <Boton variante="ambar" titulo="Soy inquilino · Tengo un código" style={estilos.rol}
          onPress={() => router.push('/activar')} />
      </View>
      <BotonTexto titulo="Elegir rol" color={v5.colores.crema} onPress={() => router.push(RUTA_ROL)} />
      {__DEV__ ? (
        <View style={estilos.pruebas}>
          <BotonTexto titulo="Diagnóstico" color={v5.colores.crema} onPress={() => router.push('/diagnostico')} />
          <BotonTexto titulo="Galería" color={v5.colores.crema} onPress={() => router.push('/galeria')} />
          <BotonTexto titulo="Galería v5" color={v5.colores.crema} onPress={() => router.push(RUTA_GALERIA_V5)} />
        </View>
      ) : null}
    </CarruselBienvenida>
  );
}

const estilos = StyleSheet.create({
  roles: { flexDirection: 'row', alignItems: 'stretch', gap: 10 },
  rol: { flex: 1, minWidth: 0 },
  pruebas: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
