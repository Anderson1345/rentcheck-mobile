import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { iniciarSesionArrendador, registrarArrendador, requiereVerificacion } from '@/api/auth';
import { esCodigo, mensajeDeError, mensajeDeErrorRegistro } from '@/api/errores';
import { CampoTexto } from '@/componentes/CampoTexto';
import { AceptarPolitica, usePoliticaAlCrear } from '@/componentes/v6/acceso/AceptarPolitica';
import { useEnvioExclusivo } from '@/componentes/v6/acceso/useEnvioExclusivo';
import { Enlace } from '@/componentes/v6/Acciones';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { useSeguirDondeIba } from '@/portal/seguir';
import { guardarCorreoEnCurso } from '@/sesion/correoEnCurso';
import { useCrearCuenta } from '@/sesion/crearCuenta';
import { type DatosRegistro, esquemaRegistro } from '@/sesion/esquemas';
import { useSesion } from '@/sesion/SesionProvider';

export default function RegistroArrendador() {
  const router = useRouter();
  const { iniciarSesion } = useSesion();
  const seguirDondeIba = useSeguirDondeIba();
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

  const politica = usePoliticaAlCrear();
  const crearCuenta = useCrearCuenta();

  const alEnviar = useEnvioExclusivo(async () => {
    const lista = politica.revisar();
    await handleSubmit(async (datos) => {
      if (!lista) return;
      setErrorServidor(null);
      try {
        const respuesta = await crearCuenta(
          () => registrarArrendador({ ...datos, ...politica.paraEnviar }),
          () => iniciarSesionArrendador(datos.correo, datos.contrasena),
          datos.correo,
        );
        if (requiereVerificacion(respuesta)) {
          // Con correo activo el servidor no entrega token: no se inicia sesión.
          guardarCorreoEnCurso(respuesta.correo);
          router.replace({ pathname: '/verifica-correo', params: { rol: 'arrendador' } });
          return;
        }
        seguirDondeIba();
        await iniciarSesion(respuesta);
      } catch (error) {
        const cambio = esCodigo(error, 'POLITICA_DESACTUALIZADA');
        if (cambio) politica.leerDeNuevo();
        setErrorServidor(cambio ? mensajeDeError(error) : mensajeDeErrorRegistro(error));
      }
    })();
  });

  return (
    <Formulario
      titulo="Crea tu cuenta"
      bajada="Toma un minuto"
      respaldo="/"
      accion={{
        titulo: 'Crear mi cuenta',
        tituloCargando: 'Creando cuenta…',
        onPress: () => void alEnviar(),
      }}
      enviando={isSubmitting}
      error={errorServidor}
    >
      <GrupoCampos>
        <Controller
          control={control}
          name="nombre"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Tu nombre completo"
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
            <CampoTexto
              etiqueta="Correo"
              placeholder="nombre@correo.com"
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
            <CampoTexto
              etiqueta="Celular"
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
            <CampoTexto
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
      </GrupoCampos>
      <AceptarPolitica politica={politica} deshabilitado={isSubmitting} />
      <Enlace titulo="Ya tengo cuenta" onPress={() => router.push('/login-arrendador')} />
    </Formulario>
  );
}
