import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { iniciarSesionInquilino, registrarInquilino, requiereVerificacion } from '@/api/auth';
import { esCodigo, mensajeDeError, mensajeDeErrorRegistro } from '@/api/errores';
import { CampoTexto } from '@/componentes/CampoTexto';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AceptarPolitica, usePoliticaAlCrear } from '@/componentes/v6/acceso/AceptarPolitica';
import { useEnvioExclusivo } from '@/componentes/v6/acceso/useEnvioExclusivo';
import { Enlace } from '@/componentes/v6/Acciones';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { guardarCorreoEnCurso } from '@/sesion/correoEnCurso';
import { useCrearCuenta } from '@/sesion/crearCuenta';
import { type DatosRegistroInquilino, esquemaRegistroInquilino } from '@/sesion/esquemas';
import { useSesion } from '@/sesion/SesionProvider';

// Quien vive en arriendo y no tiene código: crea su cuenta y agrega el contrato después (EA1). El servidor exige aquí
// la versión de la política que leyó: sin ella no se puede crear.
export default function RegistroInquilino() {
  const router = useRouter();
  const volver = useVolver('/');
  const { iniciarSesion } = useSesion();
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const correo = useRef<TextInputInstance>(null);
  const contrasena = useRef<TextInputInstance>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DatosRegistroInquilino>({
    resolver: zodResolver(esquemaRegistroInquilino),
    defaultValues: { nombre: '', correo: '', contrasena: '' },
  });

  const politica = usePoliticaAlCrear();
  const crearCuenta = useCrearCuenta();

  const alEnviar = useEnvioExclusivo(async () => {
    const lista = politica.revisar();
    await handleSubmit(async (datos) => {
      const { version } = politica;
      if (!lista || version === null) return;
      setErrorServidor(null);
      try {
        const respuesta = await crearCuenta(
          () => registrarInquilino({ ...datos, acepta_politica: true, politica_version: version }),
          () => iniciarSesionInquilino(datos.correo, datos.contrasena),
          datos.correo,
        );
        if (requiereVerificacion(respuesta)) {
          // Con correo activo el servidor no entrega token: no se inicia sesión.
          guardarCorreoEnCurso(respuesta.correo);
          router.replace({ pathname: '/verifica-correo', params: { rol: 'inquilino' } });
          return;
        }
        await iniciarSesion(respuesta);
      } catch (error) {
        const cambio = esCodigo(error, 'POLITICA_DESACTUALIZADA');
        if (cambio) politica.leerDeNuevo();
        setErrorServidor(cambio ? mensajeDeError(error) : mensajeDeErrorRegistro(error));
      }
    })();
  });

  // Sin la política (servidor dormido, sin conexión o uno viejo) no hay con qué crear la cuenta.
  if (politica.version === null) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Crea tu cuenta" onVolver={volver} />}>
        {politica.consulta.isFetching ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="cómo cuidamos tus datos"
            error={politica.consulta.error}
            onReintentar={() => void politica.consulta.refetch()}
          />
        )}
        <Enlace titulo="Tengo un código" onPress={() => router.replace('/activar')} />
      </Pantalla>
    );
  }

  return (
    <Formulario
      titulo="Crea tu cuenta"
      bajada="Después agregas tu contrato con el código"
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
      <Enlace titulo="Ya tengo cuenta" onPress={() => router.push('/login-inquilino')} />
    </Formulario>
  );
}
