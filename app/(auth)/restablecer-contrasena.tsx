import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, type TextInputInstance, View } from 'react-native';

import { restablecerContrasena } from '@/api/auth';
import { mensajeDeError } from '@/api/errores';
import { CampoCodigoSeisDigitos } from '@/componentes/CampoCodigoSeisDigitos';
import { AvisoIngreso } from '@/componentes/v5/acceso/AvisoIngreso';
import { CampoAcceso } from '@/componentes/v5/acceso/CampoAcceso';
import { PantallaAccesoV5 } from '@/componentes/v5/acceso/PantallaAccesoV5';
import { Boton } from '@/componentes/v5/Boton';
import { type DatosRestablecerForm, esquemaRestablecer } from '@/sesion/esquemas';
import { fuentes, v5 } from '@/tema';

export default function RestablecerContrasena() {
  const router = useRouter();
  const { rol, correo: correoParam } = useLocalSearchParams<{ rol?: string; correo?: string }>();
  const esInquilino = rol === 'inquilino';
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [correoActualizado, setCorreoActualizado] = useState<string | null>(null);
  const codigo = useRef<TextInputInstance>(null);
  const nueva = useRef<TextInputInstance>(null);
  const confirmacion = useRef<TextInputInstance>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DatosRestablecerForm>({
    resolver: zodResolver(esquemaRestablecer),
    defaultValues: {
      correo: typeof correoParam === 'string' ? correoParam : '',
      codigo: '',
      nueva_contrasena: '',
      confirmacion: '',
    },
  });

  const alEnviar = handleSubmit(async (valores) => {
    setErrorServidor(null);
    try {
      await restablecerContrasena({
        correo: valores.correo,
        codigo: valores.codigo,
        nueva_contrasena: valores.nueva_contrasena,
      });
      setCorreoActualizado(valores.correo);
    } catch (error) {
      setErrorServidor(mensajeDeError(error));
    }
  });

  if (correoActualizado !== null) {
    return (
      <PantallaAccesoV5
        etiqueta="RentCheck"
        titulo="Contraseña actualizada"
        pie={
          <Boton
            titulo="Ir a iniciar sesión"
            onPress={() =>
              router.replace({
                pathname: esInquilino ? '/login-inquilino' : '/login-arrendador',
                params: { correo: correoActualizado },
              })
            }
          />
        }
      >
        <Text style={estilos.texto}>Ya puedes iniciar sesión con tu contraseña nueva.</Text>
      </PantallaAccesoV5>
    );
  }

  return (
    <PantallaAccesoV5
      etiqueta="RentCheck"
      titulo="Nueva contraseña"
      pie={
        <>
          {/* Junto al botón: el formulario es largo y arriba no se vería. */}
          {errorServidor ? <AvisoIngreso mensaje={errorServidor} /> : null}
          <Boton
            titulo="Cambiar contraseña"
            tituloCargando="Cambiando…"
            cargando={isSubmitting}
            onPress={() => void alEnviar()}
          />
        </>
      }
    >
      <View style={estilos.campos}>
        <Text style={estilos.texto}>Escribe el código que te enviamos al correo.</Text>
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
              onSubmitEditing={() => codigo.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="codigo"
          render={({ field }) => (
            <CampoCodigoSeisDigitos
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.codigo?.message}
              inputRef={codigo}
              returnKeyType="next"
              onSubmitEditing={() => nueva.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="nueva_contrasena"
          render={({ field }) => (
            <CampoAcceso
              etiqueta="Nueva contraseña"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.nueva_contrasena?.message}
              ayuda="Mínimo 8 caracteres, con una letra y un número."
              contrasena
              inputRef={nueva}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => confirmacion.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="confirmacion"
          render={({ field }) => (
            <CampoAcceso
              etiqueta="Confirmar contraseña"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.confirmacion?.message}
              contrasena
              inputRef={confirmacion}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={() => void alEnviar()}
            />
          )}
        />
      </View>
    </PantallaAccesoV5>
  );
}

const estilos = StyleSheet.create({
  campos: { gap: 14 },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
});
