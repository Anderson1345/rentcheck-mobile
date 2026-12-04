import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { iniciarSesionArrendador } from '@/api/auth';
import { FormularioLogin } from '@/componentes/FormularioLogin';
import { PantallaAcceso } from '@/componentes/v2/acceso/PantallaAcceso';
import { PieAcceso } from '@/componentes/v2/acceso/PieAcceso';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { v2 } from '@/tema';

export default function LoginArrendador() {
  const router = useRouter();
  const { correo } = useLocalSearchParams<{ correo?: string }>();

  return (
    <PantallaAcceso etiqueta="Arrendador">
      <TextoV2 variante="tituloPantalla" color={v2.colores.yeso} accessibilityRole="header" style={estilos.titulo}>
        Hola de nuevo.
      </TextoV2>
      {/* G1: aquí irán "Continuar con Google" y el separador "o con tu correo" (aún no existen). */}
      <FormularioLogin
        rol="arrendador"
        correoInicial={typeof correo === 'string' ? correo : ''}
        enviar={(datos) => iniciarSesionArrendador(datos.correo, datos.contrasena)}
        pie={
          <>
            <PieAcceso
              pregunta="¿Primera vez?"
              enlace="Crea tu cuenta"
              onPress={() => router.push('/registro-arrendador')}
            />
            <PieAcceso
              pregunta="¿Vives en arriendo?"
              enlace="Entra como inquilino"
              onPress={() => router.push('/login-inquilino')}
            />
          </>
        }
      />
    </PantallaAcceso>
  );
}

const estilos = StyleSheet.create({
  titulo: { marginTop: 26, marginBottom: 28 },
});
