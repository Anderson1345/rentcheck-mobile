import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MENSAJE_SESION_VENCIDA } from '@/api/errores';
import { AvisoIngreso } from '@/componentes/v6/acceso/AvisoIngreso';
import { EscenaBienvenida, TituloBienvenida } from '@/componentes/v6/acceso/Bienvenida';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { HojaInferior } from '@/componentes/v6/HojaInferior';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo } from '@/componentes/v6/Pantalla';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { usePortalActivo } from '@/consultas/capacidades';
import { RUTA_BUSCAR } from '@/portal/rutas';
import { useSesion } from '@/sesion/SesionProvider';

const RUTA_GALERIA = '/galeria-v6' as Href;

// Cada entrada lleva a su pantalla con su rol: el rol nunca se adivina (ver PantallaEntrar).
//   Tengo inmuebles  → /registro-arrendador (cuenta nueva de arrendador).
//   Vivo en arriendo → una hoja: /activar (con el código que le dieron) o /registro-inquilino (sin código).
//   Busco arriendo   → /buscar, sin cuenta (solo con el portal activo).
//   Ya tengo cuenta  → /login-arrendador («Entrar», donde se elige Arrendador o Inquilino).
export default function Bienvenida() {
  const router = useRouter();
  const { aviso } = useSesion();
  const portal = usePortalActivo();
  const [preguntando, setPreguntando] = useState(false);
  const ir = (ruta: Href) => {
    setPreguntando(false);
    router.push(ruta);
  };

  const yaTengoCuenta = (
    <Enlace
      testID="entrada-ya-tengo-cuenta"
      titulo="Ya tengo cuenta"
      onPress={() => router.push('/login-arrendador')}
    />
  );

  return (
    <EscenaBienvenida>
      <TituloBienvenida titulo="Las cuentas del arriendo, claras para los dos" />
      {aviso === 'CUENTA_CERRADA' ? (
        <AvisoIngreso
          tono="info"
          mensaje="Tu cuenta quedó cerrada y borramos lo que había en este celular."
        />
      ) : null}
      {aviso === 'SESION_VENCIDA' ? <AvisoIngreso tono="info" mensaje={MENSAJE_SESION_VENCIDA} /> : null}
      <Boton
        testID="entrada-arrendador"
        titulo="Tengo inmuebles"
        onPress={() => router.push('/registro-arrendador')}
      />
      <Boton
        testID="entrada-inquilino"
        titulo="Vivo en arriendo"
        variante="secundario"
        onPress={() => setPreguntando(true)}
      />
      {portal ? (
        <View style={estilos.enlaces}>
          <Enlace testID="entrada-buscar" titulo="Busco arriendo" onPress={() => router.push(RUTA_BUSCAR)} />
          {yaTengoCuenta}
        </View>
      ) : (
        yaTengoCuenta
      )}
      {__DEV__ ? (
        <View style={estilos.pruebas}>
          <Enlace titulo="Diagnóstico" onPress={() => router.push('/diagnostico')} />
          <Enlace titulo="Galería v6" onPress={() => router.push(RUTA_GALERIA)} />
        </View>
      ) : null}
      <HojaInferior
        visible={preguntando}
        onCerrar={() => setPreguntando(false)}
        accessibilityLabel="¿Tienes un código?"
        testID="hoja-vivo-en-arriendo"
      >
        <Grupo>
          <Seccion>¿Tienes un código?</Seccion>
          <Apoyo>Te lo da quien te arrienda. Con él ves tu contrato de una vez.</Apoyo>
          <Fila
            testID="tengo-codigo"
            dibujo="llave"
            titulo="Tengo un código"
            detalle="Para ver tu contrato y tus pagos"
            onPress={() => ir('/activar')}
          />
          <Fila
            testID="no-tengo-codigo"
            dibujo="cedula"
            titulo="No tengo código"
            detalle="Creas tu cuenta y lo llevas tú, o lo agregas después"
            onPress={() => ir('/registro-inquilino' as Href)}
          />
        </Grupo>
      </HojaInferior>
    </EscenaBienvenida>
  );
}

const estilos = StyleSheet.create({
  enlaces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: 16 },
  pruebas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
});
