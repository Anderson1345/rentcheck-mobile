import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';

import { iniciarSesionInquilino } from '@/api/auth';
import { FormularioLogin } from '@/componentes/FormularioLogin';
import { AvisoAcceso } from '@/componentes/v2/acceso/AvisoAcceso';
import { PantallaAcceso } from '@/componentes/v2/acceso/PantallaAcceso';
import { PieAcceso } from '@/componentes/v2/acceso/PieAcceso';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { validarCodigo } from '@/sesion/codigo';
import { guardarCodigoPendiente, limpiarCodigoPendiente } from '@/sesion/codigoPendiente';
import { useSesion } from '@/sesion/SesionProvider';
import { v2 } from '@/tema';

export default function LoginInquilino() {
  const router = useRouter();
  const { leerEstado } = useSesion();
  const { correo, codigo } = useLocalSearchParams<{ correo?: string; codigo?: string }>();

  // "Ya tengo cuenta": el código de la activación espera, solo en memoria, a que inicie sesión.
  const resultado = validarCodigo(typeof codigo === 'string' ? codigo : '');
  const codigoPendiente = resultado.valido ? resultado.codigo : null;

  useEffect(() => {
    if (codigoPendiente === null) return undefined;
    guardarCodigoPendiente(codigoPendiente);
    return () => {
      // Si se sale sin haber iniciado sesión, el código no debe quedar para otra cuenta. Al iniciar
      // sesión, Stack.Protected desmonta este grupo en el mismo commit en que la sesión pasa a
      // inquilino: por eso se lee el estado del controlador en este instante (síncrono), no un valor
      // guardado por un efecto que ya no corre.
      if (leerEstado() !== 'inquilino') limpiarCodigoPendiente();
    };
  }, [codigoPendiente, leerEstado]);

  return (
    <PantallaAcceso etiqueta="Inquilino">
      <TextoV2 variante="tituloPantalla" color={v2.colores.yeso} accessibilityRole="header" style={estilos.titulo}>
        Hola de nuevo.
      </TextoV2>
      {codigoPendiente ? (
        <AvisoAcceso
          tono="info"
          mensaje={`Al iniciar sesión agregaremos tu código ${codigoPendiente}.`}
        />
      ) : null}
      {/* G1: aquí irán "Continuar con Google" y el separador "o con tu correo" (aún no existen). */}
      <FormularioLogin
        rol="inquilino"
        correoInicial={typeof correo === 'string' ? correo : ''}
        enviar={(datos) => iniciarSesionInquilino(datos.correo, datos.contrasena)}
        pie={
          // La activación con el código del arrendador es la otra forma de entrar.
          <PieAcceso
            pregunta="¿Aún no tienes cuenta?"
            enlace="Tengo un código de activación"
            nota="Tu arrendador te dará un código de activación."
            onPress={() => router.push('/activar')}
          />
        }
      />
    </PantallaAcceso>
  );
}

const estilos = StyleSheet.create({
  titulo: { marginTop: 26, marginBottom: 28 },
});
