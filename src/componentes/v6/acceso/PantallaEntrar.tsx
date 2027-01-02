import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { iniciarSesionArrendador, iniciarSesionInquilino } from '@/api/auth';
import { ErrorApi } from '@/api/cliente';
import { MENSAJE_SESION_VENCIDA, mensajeDeError } from '@/api/errores';
import { useCapacidades } from '@/consultas/capacidades';
import { validarCodigo } from '@/sesion/codigo';
import { guardarCodigoPendiente, limpiarCodigoPendiente } from '@/sesion/codigoPendiente';
import { guardarCorreoEnCurso, tomarCorreoEnCurso } from '@/sesion/correoEnCurso';
import { type DatosLogin, esquemaLogin } from '@/sesion/esquemas';
import { useSeguirDondeIba } from '@/portal/seguir';
import { useSesion } from '@/sesion/SesionProvider';
import type { RolSesion } from '@/sesion/tipos';

import { CampoTexto } from '../../CampoTexto';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { GrupoCampos } from '../Formulario';
import { BarraOpciones, type OpcionBarra } from '../Opciones';
import { ConectandoBajoElBoton } from '../MensajeConexion';
import { Grupo, Pantalla } from '../Pantalla';
import { AvisoIngreso } from './AvisoIngreso';
import { useEnvioExclusivo } from './useEnvioExclusivo';

interface Props {
  /**
   * Con qué rol abre. Siempre es explícito (lo fija quien navega aquí o lo elige la persona) y decide el endpoint:
   * nunca se prueba un rol y luego el otro.
   */
  rol: RolSesion;
  /** Código que espera, solo en memoria, a que el inquilino entre con su cuenta. */
  codigoVinculo?: string;
}

const ROLES: readonly OpcionBarra<RolSesion>[] = [
  { clave: 'arrendador', etiqueta: 'Arrendador' },
  { clave: 'inquilino', etiqueta: 'Inquilino' },
];

/** «Entrar» (v6, pantalla 2). Las rutas /login-arrendador y /login-inquilino abren esta pantalla con su rol. */
export function PantallaEntrar({ rol: rolInicial, codigoVinculo }: Props) {
  const router = useRouter();
  const volver = useVolver('/');
  const { aviso, iniciarSesion } = useSesion();
  const seguirDondeIba = useSeguirDondeIba();
  const [rol, setRol] = useState<RolSesion>(rolInicial);
  const [correoInicial] = useState(tomarCorreoEnCurso);
  const codigoPendiente = useCodigoPendiente(codigoVinculo, rol === 'inquilino');
  // Si el servidor no responde, la recuperación queda oculta; nunca se bloquea el acceso.
  const { recuperacion_contrasena: hayRecuperacion } = useCapacidades();
  // Lo que dijo el servidor vale solo para el rol con el que se intentó: al cambiar de rol deja de verse.
  const [fallo, setFallo] = useState<{ rol: RolSesion; mensaje: string; sinVerificar: boolean } | null>(null);
  const falloDelRol = fallo?.rol === rol ? fallo : null;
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

  const alEnviar = useEnvioExclusivo(
    handleSubmit(async (datos) => {
      setFallo(null);
      try {
        const respuesta =
          rol === 'arrendador'
            ? await iniciarSesionArrendador(datos.correo, datos.contrasena)
            : await iniciarSesionInquilino(datos.correo, datos.contrasena);
        // Si iba a guardar o a preguntar, vuelve ahí.
        seguirDondeIba();
        await iniciarSesion(respuesta);
        // Al iniciar sesión, GruposPorSesion (redirectTo + rutaInicioPorRol) lleva solo al inicio del rol.
      } catch (error) {
        setFallo({
          rol,
          mensaje: mensajeDeError(error),
          sinVerificar: error instanceof ErrorApi && error.codigo === 'CORREO_NO_VERIFICADO',
        });
      }
    }),
  );

  function irARecuperar() {
    guardarCorreoEnCurso(correoEscrito());
    router.push({ pathname: '/recuperar-contrasena', params: { rol } });
  }

  function irAVerificar() {
    // Al entrar, la pantalla pide el reenvío del código una sola vez.
    guardarCorreoEnCurso(correoEscrito());
    router.push({ pathname: '/verifica-correo', params: { rol, reenviar: '1' } });
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="ambar"
          titulo="Qué bueno verte"
          bajada="Entra a tu cuenta"
          dibujo="puerta"
          onVolver={volver}
        />
      }
    >
      <BarraOpciones
        opciones={ROLES}
        activa={rol}
        onCambiar={setRol}
        rol="radio"
        accessibilityLabel="Entrar como"
      />
      {aviso === 'SESION_VENCIDA' ? <AvisoIngreso tono="info" mensaje={MENSAJE_SESION_VENCIDA} /> : null}
      {codigoPendiente ? (
        <AvisoIngreso tono="info" mensaje={`Al entrar agregaremos tu código ${codigoPendiente}.`} />
      ) : null}
      <GrupoCampos>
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
      </GrupoCampos>
      <Grupo>
        {/* Junto al botón, que es lo que se acaba de tocar. */}
        {falloDelRol ? <AvisoIngreso mensaje={falloDelRol.mensaje} /> : null}
        {falloDelRol?.sinVerificar ? <Enlace titulo="Verificar mi correo" alInicio onPress={irAVerificar} /> : null}
        <Boton
          titulo="Entrar"
          tituloCargando="Entrando…"
          cargando={isSubmitting}
          onPress={() => void alEnviar()}
        />
        <ConectandoBajoElBoton enviando={isSubmitting} />
        {hayRecuperacion ? <Enlace titulo="Olvidé mi contraseña" onPress={irARecuperar} /> : null}
        <Enlace titulo="Entrar con código de inquilino" onPress={() => router.push('/activar')} />
      </Grupo>
    </Pantalla>
  );
}

/**
 * «Ya tengo cuenta»: el código de la activación espera, solo en memoria, a que la persona entre como inquilino. Solo
 * está vigente mientras se ve ese rol; devuelve el código válido (o null) para avisarlo en pantalla.
 */
function useCodigoPendiente(codigo: string | undefined, vigente: boolean): string | null {
  const { leerEstado } = useSesion();
  const resultado = validarCodigo(typeof codigo === 'string' ? codigo : '');
  const pendiente = resultado.valido && vigente ? resultado.codigo : null;

  useEffect(() => {
    if (pendiente === null) return undefined;
    guardarCodigoPendiente(pendiente);
    return () => {
      // Si se sale (o se cambia de rol) sin haber iniciado sesión, el código no debe quedar para otra
      // cuenta. Al iniciar sesión, Stack.Protected desmonta este grupo en el mismo commit en que la
      // sesión pasa a inquilino: por eso se lee el estado del controlador en este instante
      // (síncrono), no un valor guardado por un efecto que ya no corre.
      if (leerEstado() !== 'inquilino') limpiarCodigoPendiente();
    };
  }, [pendiente, leerEstado]);

  return pendiente;
}
