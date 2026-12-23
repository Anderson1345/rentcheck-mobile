import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';

import { recuperarContrasena } from '@/api/auth';
import { mensajeDeError } from '@/api/errores';
import { AvisoIngreso } from '@/componentes/v5/acceso/AvisoIngreso';
import { CampoAcceso } from '@/componentes/v5/acceso/CampoAcceso';
import { PantallaAccesoV5 } from '@/componentes/v5/acceso/PantallaAccesoV5';
import { Boton } from '@/componentes/v5/Boton';
import { type DatosRecuperar, esquemaRecuperar } from '@/sesion/esquemas';
import { fuentes, v5 } from '@/tema';

// Siempre el mismo mensaje, exista o no el correo: el servidor tampoco lo revela.
const MENSAJE_ENVIADO = 'Si el correo tiene cuenta, te enviamos un código.';

// Las rutas existen aunque el enlace de los logins esté oculto (recuperación apagada en el servidor).
export default function RecuperarContrasena() {
  const router = useRouter();
  const { rol, correo: correoParam } = useLocalSearchParams<{ rol?: string; correo?: string }>();
  const rolEfectivo = rol === 'inquilino' ? 'inquilino' : 'arrendador';
  const [correoEnviado, setCorreoEnviado] = useState<string | null>(null);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<DatosRecuperar>({
    resolver: zodResolver(esquemaRecuperar),
    defaultValues: { correo: typeof correoParam === 'string' ? correoParam : '' },
  });

  const alEnviar = handleSubmit(async ({ correo }) => {
    setErrorServidor(null);
    try {
      await recuperarContrasena(correo);
      setCorreoEnviado(correo);
    } catch (error) {
      setErrorServidor(mensajeDeError(error));
    }
  });

  function irARestablecer(correo: string) {
    router.push({
      pathname: '/restablecer-contrasena',
      params: correo ? { correo, rol: rolEfectivo } : { rol: rolEfectivo },
    });
  }

  if (correoEnviado) {
    return (
      <PantallaAccesoV5
        etiqueta="RentCheck"
        titulo="Revisa tu correo"
        pie={<Boton titulo="Ya tengo el código" onPress={() => irARestablecer(correoEnviado)} />}
      >
        <Text accessibilityLiveRegion="polite" style={estilos.texto}>
          {MENSAJE_ENVIADO}
        </Text>
      </PantallaAccesoV5>
    );
  }

  return (
    <PantallaAccesoV5
      etiqueta="RentCheck"
      titulo="Recupera tu contraseña"
      pie={
        <>
          <Boton
            titulo="Enviar código"
            tituloCargando="Enviando…"
            cargando={isSubmitting}
            onPress={() => void alEnviar()}
          />
          <Boton
            titulo="Ya tengo un código"
            variante="linea"
            onPress={() => irARestablecer(getValues('correo').trim().toLowerCase())}
          />
        </>
      }
    >
      <View style={estilos.campos}>
        <Text style={estilos.texto}>
          Escribe el correo de tu cuenta y te enviamos un código para poner una contraseña nueva.
        </Text>
        {errorServidor ? <AvisoIngreso mensaje={errorServidor} /> : null}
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
