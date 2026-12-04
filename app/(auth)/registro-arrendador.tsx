import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import { registrarArrendador, requiereVerificacion } from '@/api/auth';
import { mensajeDeErrorRegistro } from '@/api/errores';
import { AvisoAcceso } from '@/componentes/v2/acceso/AvisoAcceso';
import { CampoSubrayado } from '@/componentes/v2/acceso/CampoSubrayado';
import { PantallaAcceso } from '@/componentes/v2/acceso/PantallaAcceso';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { type DatosRegistro, esquemaRegistro } from '@/sesion/esquemas';
import { useSesion } from '@/sesion/SesionProvider';
import { v2 } from '@/tema';

export default function RegistroArrendador() {
  const router = useRouter();
  const { iniciarSesion } = useSesion();
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const correo = useRef<TextInputInstance>(null);
  const telefono = useRef<TextInputInstance>(null);
  const contrasena = useRef<TextInputInstance>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DatosRegistro>({
    resolver: zodResolver(esquemaRegistro),
    defaultValues: { nombre: '', correo: '', telefono: '', contrasena: '' },
  });

  const alEnviar = handleSubmit(async (datos) => {
    setErrorServidor(null);
    try {
      const respuesta = await registrarArrendador(datos);
      if (requiereVerificacion(respuesta)) {
        // Con correo activo el servidor no entrega token: no se inicia sesión.
        router.replace({
          pathname: '/verifica-correo',
          params: { correo: respuesta.correo, rol: 'arrendador' },
        });
        return;
      }
      await iniciarSesion(respuesta);
    } catch (error) {
      setErrorServidor(mensajeDeErrorRegistro(error));
    }
  });

  return (
    <PantallaAcceso
      etiqueta="Arrendador"
      pie={
        <AccionPrincipal
          variante="clara"
          titulo="Crear cuenta"
          tituloCargando="Creando cuenta…"
          cargando={isSubmitting}
          onPress={() => void alEnviar()}
        />
      }
    >
      <TextoV2 variante="tituloPantalla" color={v2.colores.yeso} accessibilityRole="header" style={estilos.titulo}>
        Crea tu cuenta
      </TextoV2>
      {errorServidor ? (
        <View style={estilos.error}>
          <AvisoAcceso mensaje={errorServidor} />
        </View>
      ) : null}

      <View style={estilos.campos}>
      <Controller
        control={control}
        name="nombre"
        render={({ field }) => (
          <CampoSubrayado
            etiqueta="Nombre completo"
            valor={field.value}
            onCambio={field.onChange}
            onBlur={field.onBlur}
            error={errors.nombre?.message}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => correo.current?.focus()}
          />
        )}
      />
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
            inputRef={correo}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => telefono.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="telefono"
        render={({ field }) => (
          <CampoSubrayado
            etiqueta="Teléfono"
            valor={field.value}
            onCambio={field.onChange}
            onBlur={field.onBlur}
            error={errors.telefono?.message}
            inputRef={telefono}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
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
            ayuda="Mínimo 8 caracteres, con una letra y un número."
            contrasena
            inputRef={contrasena}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={() => void alEnviar()}
          />
        )}
      />
      </View>
    </PantallaAcceso>
  );
}

const estilos = StyleSheet.create({
  titulo: { marginTop: 26, marginBottom: 28 },
  error: { marginBottom: 20 },
  campos: { gap: 26 },
});
