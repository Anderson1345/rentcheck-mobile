import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { iniciarSesionArrendador } from '@/api/auth';
import { FormularioIngreso } from '@/componentes/v5/acceso/FormularioIngreso';
import { PantallaAccesoV5 } from '@/componentes/v5/acceso/PantallaAccesoV5';
import { PieIngreso } from '@/componentes/v5/acceso/PieIngreso';
import { Titular } from '@/componentes/v5/Titular';

export default function LoginArrendador() {
  const router = useRouter();
  const { correo } = useLocalSearchParams<{ correo?: string }>();

  return (
    <PantallaAccesoV5 etiqueta="Arrendador">
      <Titular style={estilos.titulo}>
        Hola de nuevo.
      </Titular>
      {/* G1: aquí irán "Continuar con Google" y el separador "o con tu correo" (aún no existen). */}
      <FormularioIngreso
        rol="arrendador"
        correoInicial={typeof correo === 'string' ? correo : ''}
        enviar={(datos) => iniciarSesionArrendador(datos.correo, datos.contrasena)}
        pie={
          <>
            <PieIngreso
              pregunta="¿Primera vez?"
              enlace="Crea tu cuenta"
              onPress={() => router.push('/registro-arrendador')}
            />
            <PieIngreso
              pregunta="¿Vives en arriendo?"
              enlace="Entra como inquilino"
              onPress={() => router.push('/login-inquilino')}
            />
          </>
        }
      />
    </PantallaAccesoV5>
  );
}

const estilos = StyleSheet.create({
  titulo: { marginTop: 26, marginBottom: 28 },
});
