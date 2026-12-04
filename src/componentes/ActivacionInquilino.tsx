import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import {
  completarRegistroInquilino,
  requiereVerificacion,
  type RespuestaValidarCodigo,
  validarCodigoAcceso,
} from '../api/auth';
import { ErrorApi } from '../api/cliente';
import { MENSAJES_ERROR, mensajeDeErrorActivacion } from '../api/errores';
import { formatearCodigoEscrito, validarCodigo } from '../sesion/codigo';
import { guardarCodigoPendiente } from '../sesion/codigoPendiente';
import { type DatosActivacionForm, esquemaActivacion } from '../sesion/esquemas';
import { useSesion } from '../sesion/SesionProvider';
import { v2 } from '../tema';
import { AvisoAcceso } from './v2/acceso/AvisoAcceso';
import { CampoSubrayado } from './v2/acceso/CampoSubrayado';
import { CeldasCodigo } from './v2/acceso/CeldasCodigo';
import { PantallaAcceso } from './v2/acceso/PantallaAcceso';
import { PieAcceso } from './v2/acceso/PieAcceso';
import { AccionPrincipal } from './v2/AccionPrincipal';
import { TextoV2 } from './v2/TextoV2';

const ETIQUETA_PASO = 'Paso 2 de 2';
const MENSAJE_FORMATO = 'Revisa el código: tiene el formato RC-XXXX-XXXX.';

type Paso =
  | { tipo: 'codigo' }
  | { tipo: 'cuenta'; codigo: string; datos: RespuestaValidarCodigo }
  | { tipo: 'iniciarSesion'; codigo: string; mensaje: string };

interface Props {
  /** Código ya escrito (enlace rentcheck://activar/<codigo>): se muestra, pero NO se envía solo. */
  codigoInicial?: string;
  /** Aviso al abrir (enlace con un código mal formado). */
  avisoInicial?: string;
}

/**
 * Activación del inquilino (Acceso v2): 1) el código en «ventanas», 2) crear la cuenta. Quien ya tiene
 * cuenta inicia sesión. El código es RC-XXXX-XXXX (letras y números): ocho celdas tras el prefijo fijo.
 */
export function ActivacionInquilino({ codigoInicial = '', avisoInicial }: Props) {
  const [paso, setPaso] = useState<Paso>({ tipo: 'codigo' });
  const [aviso, setAviso] = useState<string | null>(null);

  if (paso.tipo === 'cuenta') {
    return (
      <PasoCuenta
        codigo={paso.codigo}
        datos={paso.datos}
        onYaTieneCuenta={() =>
          setPaso({
            tipo: 'iniciarSesion',
            codigo: paso.codigo,
            mensaje: MENSAJES_ERROR.REQUIERE_INICIO_SESION,
          })
        }
        onCodigoInvalido={(mensaje) => {
          setAviso(mensaje);
          setPaso({ tipo: 'codigo' });
        }}
      />
    );
  }

  if (paso.tipo === 'iniciarSesion') {
    return <PasoYaTengoCuenta codigo={paso.codigo} mensaje={paso.mensaje} />;
  }
  return (
    <PasoCodigo
      codigoInicial={codigoInicial}
      aviso={aviso ?? avisoInicial ?? null}
      onValidado={(codigo, datos) =>
        setPaso(
          datos.requiere_inicio_sesion
            ? { tipo: 'iniciarSesion', codigo, mensaje: datos.mensaje }
            : { tipo: 'cuenta', codigo, datos },
        )
      }
    />
  );
}

function PasoCodigo({
  codigoInicial,
  aviso,
  onValidado,
}: {
  codigoInicial: string;
  aviso: string | null;
  onValidado: (codigo: string, datos: RespuestaValidarCodigo) => void;
}) {
  const router = useRouter();
  const [valor, setValor] = useState(formatearCodigoEscrito(codigoInicial));
  const [errorCampo, setErrorCampo] = useState<string | undefined>();
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const mensajeError = errorCampo ?? errorServidor;

  async function continuar() {
    if (enviando) return;
    const resultado = validarCodigo(valor);
    // Un código mal formado no se envía: cada fallo en el servidor cuenta para el bloqueo de 15 min.
    if (!resultado.valido) {
      setErrorCampo(MENSAJE_FORMATO);
      return;
    }
    setErrorCampo(undefined);
    setErrorServidor(null);
    setEnviando(true);
    try {
      onValidado(resultado.codigo, await validarCodigoAcceso(resultado.codigo));
    } catch (error) {
      setErrorServidor(mensajeDeErrorActivacion(error));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <PantallaAcceso
      etiqueta={ETIQUETA_PASO}
      pie={
        <>
          <AccionPrincipal
            variante="clara"
            titulo={mensajeError ? 'Probar otro código' : 'Abrir mi contrato'}
            tituloCargando="Validando…"
            cargando={enviando}
            onPress={() => void continuar()}
          />
          <PieAcceso
            pregunta="¿Ya vinculaste tu contrato?"
            enlace="Entrar con correo"
            onPress={() => router.push('/login-inquilino')}
          />
        </>
      }
    >
      <TextoV2 variante="tituloPantalla" color={v2.colores.yeso} accessibilityRole="header" style={estilos.titulo}>
        Abre tu puerta con el código.
      </TextoV2>
      <TextoV2 variante="cuerpo" color={v2.acceso.textoSec} style={estilos.subtitulo}>
        Tu arrendador te lo envió al crear el contrato. Lo encuentras en su mensaje.
      </TextoV2>
      {aviso ? (
        <View style={estilos.aviso}>
          <AvisoAcceso tono="info" mensaje={aviso} />
        </View>
      ) : null}
      <CeldasCodigo
        valor={valor}
        error={mensajeError !== null && mensajeError !== undefined}
        onCambio={(texto) => {
          setValor(formatearCodigoEscrito(texto));
          setErrorCampo(undefined);
          setErrorServidor(null);
        }}
        onSubmitEditing={() => void continuar()}
      />
      {mensajeError ? (
        <View style={estilos.error}>
          <AvisoAcceso mensaje={mensajeError} />
        </View>
      ) : (
        <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.acceso.textoTer} style={estilos.pista}>
          Las ventanas se encienden al escribir
        </TextoV2>
      )}
    </PantallaAcceso>
  );
}

function PasoCuenta({
  codigo,
  datos,
  onYaTieneCuenta,
  onCodigoInvalido,
}: {
  codigo: string;
  datos: RespuestaValidarCodigo;
  onYaTieneCuenta: () => void;
  onCodigoInvalido: (mensaje: string) => void;
}) {
  const router = useRouter();
  const { iniciarSesion } = useSesion();
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const contrasena = useRef<TextInputInstance>(null);
  const confirmacion = useRef<TextInputInstance>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DatosActivacionForm>({
    resolver: zodResolver(esquemaActivacion),
    defaultValues: { correo: '', contrasena: '', confirmacion: '' },
  });

  const alEnviar = handleSubmit(async (valores) => {
    setErrorServidor(null);
    try {
      const respuesta = await completarRegistroInquilino({
        codigo,
        correo: valores.correo,
        contrasena: valores.contrasena,
      });
      if (requiereVerificacion(respuesta)) {
        // Con correo activo el servidor no entrega token: primero hay que verificar el correo.
        router.replace({
          pathname: '/verifica-correo',
          params: { correo: respuesta.correo, rol: 'inquilino' },
        });
        return;
      }
      await iniciarSesion(respuesta);
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === 'REQUIERE_INICIO_SESION') {
        onYaTieneCuenta();
      } else if (error instanceof ErrorApi && error.status === 404) {
        onCodigoInvalido(mensajeDeErrorActivacion(error));
      } else {
        setErrorServidor(mensajeDeErrorActivacion(error));
      }
    }
  });

  return (
    <PantallaAcceso
      etiqueta={ETIQUETA_PASO}
      pie={
        <AccionPrincipal
          variante="clara"
          titulo="Crear mi cuenta"
          tituloCargando="Creando cuenta…"
          cargando={isSubmitting}
          onPress={() => void alEnviar()}
        />
      }
    >
      <TextoV2 variante="tituloPantalla" color={v2.colores.yeso} accessibilityRole="header" style={estilos.titulo}>
        Hola, {datos.nombreInquilino}
      </TextoV2>
      {datos.nombreUnidad || datos.direccionInmueble ? (
        <View style={estilos.datos}>
          {datos.nombreUnidad ? <DatoContrato etiqueta="Unidad" valor={datos.nombreUnidad} /> : null}
          {datos.direccionInmueble ? (
            <DatoContrato etiqueta="Dirección" valor={datos.direccionInmueble} />
          ) : null}
        </View>
      ) : null}
      <TextoV2 variante="cuerpo" color={v2.acceso.textoSec} style={estilos.subtitulo}>
        Crea tu cuenta para ver tu contrato.
      </TextoV2>

      {errorServidor ? (
        <View style={estilos.error}>
          <AvisoAcceso mensaje={errorServidor} />
        </View>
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
              ayuda="Mínimo 8 caracteres, con una letra y un número."
              contrasena
              inputRef={contrasena}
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
            <CampoSubrayado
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
    </PantallaAcceso>
  );
}

function PasoYaTengoCuenta({ codigo, mensaje }: { codigo: string; mensaje: string }) {
  const router = useRouter();

  function iniciarSesion() {
    // El código espera (solo en memoria) a que la persona inicie sesión para vincular el contrato.
    guardarCodigoPendiente(codigo);
    router.push({ pathname: '/login-inquilino', params: { codigo } });
  }

  return (
    <PantallaAcceso
      etiqueta={ETIQUETA_PASO}
      pie={<AccionPrincipal variante="clara" titulo="Iniciar sesión" onPress={iniciarSesion} />}
    >
      <TextoV2 variante="tituloPantalla" color={v2.colores.yeso} accessibilityRole="header" style={estilos.titulo}>
        Ya tienes una cuenta
      </TextoV2>
      <TextoV2 variante="cuerpo" color={v2.acceso.textoSec} style={estilos.subtitulo}>
        {mensaje}
      </TextoV2>
    </PantallaAcceso>
  );
}

/** Un dato del contrato que el inquilino ve antes de activar: etiqueta mono arriba y valor debajo. */
function DatoContrato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View testID="dato-contrato" style={estilos.dato}>
      <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.acceso.textoTer}>
        {etiqueta}
      </TextoV2>
      <TextoV2 variante="filaTitulo" color={v2.colores.yeso}>
        {valor}
      </TextoV2>
    </View>
  );
}

const estilos = StyleSheet.create({
  titulo: { marginTop: 26, marginBottom: 10 },
  subtitulo: { marginBottom: 24, lineHeight: 22 },
  aviso: { marginBottom: 20 },
  error: { marginTop: 18 },
  pista: { marginTop: 18 },
  datos: { marginTop: 8, marginBottom: 18 },
  dato: {
    gap: 4,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: v2.acceso.separador,
  },
  campos: { gap: 26, marginTop: 8 },
});
