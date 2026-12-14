import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, type TextInputInstance, View } from 'react-native';

import type { RespuestaAutenticacion } from '@/api/auth';
import { ErrorApi } from '@/api/cliente';
import { MENSAJE_SESION_VENCIDA, mensajeDeError } from '@/api/errores';
import { useCapacidades } from '@/consultas/capacidades';
import { type DatosLogin, esquemaLogin } from '@/sesion/esquemas';
import { useSesion } from '@/sesion/SesionProvider';
import type { RolSesion } from '@/sesion/tipos';
import { v5 } from '@/tema';
import { AvisoIngreso } from './AvisoIngreso';
import { CampoAcceso } from './CampoAcceso';
import { Boton } from '../Boton';
import { useEnvioExclusivo } from './usarEnvioExclusivo';
import { TextoV2 } from '@/componentes/v2/TextoV2';

interface Props {
  rol: RolSesion;
  /** Llama al endpoint de login del rol y devuelve su respuesta. */
  enviar: (datos: DatosLogin) => Promise<RespuestaAutenticacion>;
  /** Correo ya escrito (al volver de verificar el correo o de restablecer la contraseña). */
  correoInicial?: string;
  /** Va debajo de «Entrar» y «Olvidé mi contraseña» (la fila «¿Primera vez?» y el cambio de rol). */
  pie?: ReactNode;
}

export function FormularioIngreso({ rol, enviar, correoInicial = '', pie }: Props) {
  const router = useRouter();
  const { aviso, iniciarSesion } = useSesion();
  // Si el servidor no responde, la recuperación queda oculta; nunca se bloquea el acceso.
  const { recuperacion_contrasena: hayRecuperacion } = useCapacidades();
  // Lo que dijo el servidor vale solo para el rol con el que se intentó: al cambiar de rol (enlace
  // «¿Eres inquilino?…») deja de verse.
  const [fallo, setFallo] = useState<{ rol: RolSesion; mensaje: string; sinVerificar: boolean } | null>(null);
  const errorServidor = fallo?.rol === rol ? fallo.mensaje : null;
  const correoSinVerificar = fallo?.rol === rol && fallo.sinVerificar;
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

  const alEnviar = useEnvioExclusivo(handleSubmit(async (datos) => {
    setFallo(null);
    try {
      await iniciarSesion(await enviar(datos));
      // Al iniciar sesión, GruposPorSesion (redirectTo + rutaInicioPorRol) lleva solo al inicio del rol.
    } catch (error) {
      setFallo({
        rol,
        mensaje: mensajeDeError(error),
        sinVerificar: error instanceof ErrorApi && error.codigo === 'CORREO_NO_VERIFICADO',
      });
    }
  }));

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
      {aviso === 'SESION_VENCIDA' || errorServidor ? (
        <View style={estilos.avisos}>
          {aviso === 'SESION_VENCIDA' ? <AvisoIngreso tono="info" mensaje={MENSAJE_SESION_VENCIDA} /> : null}
          {errorServidor ? <AvisoIngreso mensaje={errorServidor} /> : null}
        </View>
      ) : null}
      {correoSinVerificar ? (
        <Pressable accessibilityRole="button" onPress={irAVerificar} style={estilos.verificar}>
          <TextoV2 variante="enlace" color={v5.colores.tinta} style={estilos.subrayado}>
            Verificar mi correo
          </TextoV2>
        </Pressable>
      ) : null}

      <View style={estilos.campos}>
        <Controller
          control={control}
          name="correo"
          render={({ field }) => (
            <CampoAcceso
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
            <CampoAcceso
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
      <Boton
        variante="tinta"
        titulo="Entrar"
        tituloCargando="Entrando…"
        cargando={isSubmitting}
        style={estilos.entrar}
        onPress={() => void alEnviar()}
      />
      {hayRecuperacion ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="¿Olvidaste tu contraseña?"
          onPress={irARecuperar}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={estilos.olvido}
        >
          <TextoV2 variante="enlace" color={v5.colores.tinta}>
            Olvidé mi contraseña
          </TextoV2>
        </Pressable>
      ) : null}
      {pie ? <View style={estilos.pie}>{pie}</View> : null}
    </>
  );
}

const estilos = StyleSheet.create({
  avisos: { gap: 10, marginBottom: 14 },
  campos: { gap: 14 },
  entrar: { marginTop: 18 },
  olvido: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', marginTop: 6 },
  verificar: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center' },
  subrayado: { textDecorationLine: 'underline' },
  pie: { marginTop: 14 },
});
