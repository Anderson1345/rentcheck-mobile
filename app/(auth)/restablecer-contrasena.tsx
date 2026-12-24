import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { restablecerContrasena } from '@/api/auth';
import { mensajeDeError } from '@/api/errores';
import { CampoTexto } from '@/componentes/CampoTexto';
import { CampoSeisDigitos } from '@/componentes/v6/acceso/CampoSeisDigitos';
import { Boton } from '@/componentes/v6/Boton';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { guardarCorreoEnCurso, tomarCorreoEnCurso } from '@/sesion/correoEnCurso';
import { type DatosRestablecerForm, esquemaRestablecer } from '@/sesion/esquemas';

export default function RestablecerContrasena() {
  const router = useRouter();
  const { rol } = useLocalSearchParams<{ rol?: string }>();
  const [correoInicial] = useState(tomarCorreoEnCurso);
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
      correo: correoInicial,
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
      <ResultadoAccion
        dibujo="candado"
        titulo="Contraseña actualizada"
        acciones={
          <Boton
            titulo="Ir a iniciar sesión"
            onPress={() => {
              guardarCorreoEnCurso(correoActualizado);
              router.replace(esInquilino ? '/login-inquilino' : '/login-arrendador');
            }}
          />
        }
      >
        <LineaResultado>Ya puedes entrar con tu contraseña nueva.</LineaResultado>
      </ResultadoAccion>
    );
  }

  return (
    <Formulario
      titulo="Pon una contraseña nueva"
      bajada="Con el código de tu correo"
      respaldo="/"
      accion={{
        titulo: 'Cambiar contraseña',
        tituloCargando: 'Cambiando…',
        icono: 'sigue',
        onPress: () => void alEnviar(),
      }}
      enviando={isSubmitting}
      error={errorServidor}
    >
      <GrupoCampos>
        <Controller
          control={control}
          name="correo"
          render={({ field }) => (
            <CampoTexto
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
            <CampoSeisDigitos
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
            <CampoTexto
              etiqueta="Contraseña nueva"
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
            <CampoTexto
              etiqueta="Repite la contraseña"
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
      </GrupoCampos>
    </Formulario>
  );
}
