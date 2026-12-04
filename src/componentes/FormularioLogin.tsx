import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, type TextInputInstance, View } from 'react-native';

import type { RespuestaAutenticacion } from '../api/auth';
import { ErrorApi } from '../api/cliente';
import { MENSAJE_SESION_VENCIDA, mensajeDeError } from '../api/errores';
import { useCapacidades } from '../consultas/capacidades';
import { type DatosLogin, esquemaLogin } from '../sesion/esquemas';
import { useSesion } from '../sesion/SesionProvider';
import type { RolSesion } from '../sesion/tipos';
import { v2 } from '../tema';
import { AvisoAcceso } from './v2/acceso/AvisoAcceso';
import { CampoSubrayado } from './v2/acceso/CampoSubrayado';
import { AccionPrincipal } from './v2/AccionPrincipal';
import { TextoV2 } from './v2/TextoV2';

interface Props {
  rol: RolSesion;
  /** Llama al endpoint de login del rol y devuelve su respuesta. */
  enviar: (datos: DatosLogin) => Promise<RespuestaAutenticacion>;
  /** Correo ya escrito (al volver de verificar el correo o de restablecer la contraseña). */
  correoInicial?: string;
  /** Va debajo de «Entrar» (el pie de la pantalla: «¿Primera vez? Crea tu cuenta»). */
  pie?: ReactNode;
}

/**
 * Correo y contraseña sobre fondo tinta (Acceso v2): el mismo formulario para arrendador e inquilino.
 * «Entrar» queda pegado abajo del marco (marginTop automático); la lógica es la de siempre.
 */
export function FormularioLogin({ rol, enviar, correoInicial = '', pie }: Props) {
  const router = useRouter();
  const { aviso, iniciarSesion } = useSesion();
  // Si el servidor no responde, la recuperación queda oculta; nunca se bloquea el acceso.
  const { recuperacion_contrasena: hayRecuperacion } = useCapacidades();
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [correoSinVerificar, setCorreoSinVerificar] = useState(false);
  const contrasena = useRef<TextInputInstance>(null);
  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<DatosLogin>({
    resolver: zodResolver(esquemaLogin),
    defaultValues: { correo: correoInicial, contrasena: '' },
  });

  const correoEscrito = () => getValues('correo').trim().toLowerCase();

  const alEnviar = handleSubmit(async (datos) => {
    setErrorServidor(null);
    setCorreoSinVerificar(false);
    try {
      await iniciarSesion(await enviar(datos));
      // Al iniciar sesión, GruposPorSesion (redirectTo + rutaInicioPorRol) lleva solo al inicio del rol.
    } catch (error) {
      setCorreoSinVerificar(error instanceof ErrorApi && error.codigo === 'CORREO_NO_VERIFICADO');
      setErrorServidor(mensajeDeError(error));
    }
  });

  function irARecuperar() {
    const correo = correoEscrito();
    router.push({
      pathname: '/recuperar-contrasena',
      params: correo ? { rol, correo } : { rol },
    });
  }

  function irAVerificar() {
    // Al entrar, la pantalla pide el reenvío del código una sola vez.
    router.push({
      pathname: '/verifica-correo',
      params: { correo: correoEscrito(), rol, reenviar: '1' },
    });
  }

  return (
    <>
      {aviso === 'SESION_VENCIDA' ? (
        <AvisoAcceso tono="info" mensaje={MENSAJE_SESION_VENCIDA} />
      ) : null}
      {errorServidor ? <AvisoAcceso mensaje={errorServidor} /> : null}
      {correoSinVerificar ? (
        <Pressable accessibilityRole="button" onPress={irAVerificar} style={estilos.verificar}>
          <TextoV2 variante="enlace" color={v2.colores.yeso} style={estilos.subrayado}>
            Verificar mi correo
          </TextoV2>
        </Pressable>
      ) : null}

      <View style={estilos.campos}>
        <Controller
          control={control}
          name="correo"
          render={({ field }) => (
            <CampoSubrayado
              etiqueta="Correo"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.correo?.message}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => contrasena.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="contrasena"
          render={({ field }) => (
            <CampoSubrayado
              etiqueta="Contraseña"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.contrasena?.message}
              contrasena
              inputRef={contrasena}
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => void alEnviar()}
            />
          )}
        />
      </View>
      {hayRecuperacion ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="¿Olvidaste tu contraseña?"
          onPress={irARecuperar}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={estilos.olvido}
        >
          <TextoV2 variante="enlace" color={v2.colores.yeso}>
            Olvidé mi contraseña
          </TextoV2>
        </Pressable>
      ) : null}
      <View style={estilos.accion}>
        <AccionPrincipal
          variante="clara"
          titulo="Entrar"
          tituloCargando="Entrando…"
          cargando={isSubmitting}
          onPress={() => void alEnviar()}
        />
        {pie}
      </View>
    </>
  );
}

const estilos = StyleSheet.create({
  campos: { gap: 26 },
  olvido: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  verificar: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  subrayado: { textDecorationLine: 'underline' },
  accion: { marginTop: 'auto', paddingTop: 24, gap: 14 },
});
