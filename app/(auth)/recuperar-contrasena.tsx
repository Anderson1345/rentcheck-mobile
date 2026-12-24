import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { recuperarContrasena } from '@/api/auth';
import { mensajeDeError } from '@/api/errores';
import { CampoTexto } from '@/componentes/CampoTexto';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { Formulario } from '@/componentes/v6/Formulario';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo } from '@/componentes/v6/Textos';
import { guardarCorreoEnCurso, tomarCorreoEnCurso } from '@/sesion/correoEnCurso';
import { type DatosRecuperar, esquemaRecuperar } from '@/sesion/esquemas';

// Siempre el mismo mensaje, exista o no el correo: el servidor tampoco lo revela.
const MENSAJE_ENVIADO = 'Si el correo tiene cuenta, te enviamos un código.';

// Las rutas existen aunque el enlace de los logins esté oculto (recuperación apagada en el servidor).
export default function RecuperarContrasena() {
  const router = useRouter();
  const { rol } = useLocalSearchParams<{ rol?: string }>();
  const [correoInicial] = useState(tomarCorreoEnCurso);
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
    defaultValues: { correo: correoInicial },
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
    guardarCorreoEnCurso(correo);
    router.push({ pathname: '/restablecer-contrasena', params: { rol: rolEfectivo } });
  }

  if (correoEnviado) {
    return (
      <Pantalla
        cabecera={
          <CabeceraMomento
            tema="cielo"
            titulo="Revisa tu correo"
            bajada={correoEnviado}
            dibujo="sobre"
            onVolver={() => setCorreoEnviado(null)}
          />
        }
        pie={<Boton titulo="Ya tengo el código" onPress={() => irARestablecer(correoEnviado)} />}
      >
        <Cuerpo accessibilityLiveRegion="polite">{MENSAJE_ENVIADO}</Cuerpo>
      </Pantalla>
    );
  }

  return (
    <Formulario
      titulo="¿Olvidaste tu contraseña?"
      bajada="Te enviamos un código para poner una nueva"
      respaldo="/"
      accion={{
        titulo: 'Enviar código',
        tituloCargando: 'Enviando…',
        icono: 'sigue',
        onPress: () => void alEnviar(),
      }}
      enviando={isSubmitting}
      error={errorServidor}
    >
      <Controller
        control={control}
        name="correo"
        render={({ field }) => (
          <CampoTexto
            etiqueta="Correo de tu cuenta"
            placeholder="nombre@correo.com"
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
      <Enlace
        titulo="Ya tengo un código"
        onPress={() => irARestablecer(getValues('correo').trim().toLowerCase())}
      />
    </Formulario>
  );
}
