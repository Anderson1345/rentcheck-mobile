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
} from '@/api/auth';
import { ErrorApi } from '@/api/cliente';
import { MENSAJES_ERROR, mensajeDeErrorActivacion } from '@/api/errores';
import { formatearCodigoEscrito, validarCodigo } from '@/sesion/codigo';
import { guardarCodigoPendiente } from '@/sesion/codigoPendiente';
import { type DatosActivacionForm, esquemaActivacion } from '@/sesion/esquemas';
import { useSesion } from '@/sesion/SesionProvider';
import { v5 } from '@/tema';
import { AvisoIngreso } from './AvisoIngreso';
import { CampoAcceso } from './CampoAcceso';
import * as Clipboard from 'expo-clipboard';
import { Titular } from '../Titular';
import { PantallaAccesoV5 } from './PantallaAccesoV5';
import { PieIngreso } from './PieIngreso';
import { Boton } from '../Boton';
import { useEnvioExclusivo } from './usarEnvioExclusivo';
import { TextoV2 } from '@/componentes/v2/TextoV2';

const ETIQUETA_PASO = 'Inquilino';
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

export function ActivacionV5({ codigoInicial = '', avisoInicial }: Props) {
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
  const pegando = useRef(false);
  const codigoEditado = useRef(0);
  const enCurso = useRef(false);
  const [errorCampo, setErrorCampo] = useState<string | undefined>();
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const mensajeError = errorCampo ?? errorServidor;

  async function continuar() {
    if (enCurso.current) return;
    const resultado = validarCodigo(valor);
    // Un código mal formado no se envía: cada fallo en el servidor cuenta para el bloqueo de 15 min.
    if (!resultado.valido) {
      setErrorCampo(MENSAJE_FORMATO);
      return;
    }
    setErrorCampo(undefined);
    setErrorServidor(null);
    enCurso.current = true;
    codigoEditado.current += 1;
    setEnviando(true);
    try {
      onValidado(resultado.codigo, await validarCodigoAcceso(resultado.codigo));
    } catch (error) {
      setErrorServidor(mensajeDeErrorActivacion(error));
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  function cambiarCodigo(texto: string) {
    codigoEditado.current += 1;
    setValor(formatearCodigoEscrito(texto));
    setErrorCampo(undefined);
    setErrorServidor(null);
  }

  async function pegar() {
    if (enCurso.current || pegando.current) return;
    const revision = codigoEditado.current;
    pegando.current = true;
    try {
      const texto = await Clipboard.getStringAsync();
      if (texto && revision === codigoEditado.current) cambiarCodigo(texto);
    } catch {
      if (revision === codigoEditado.current) setErrorCampo('No pudimos pegar el código. Puedes escribirlo.');
    } finally {
      pegando.current = false;
    }
  }

  return (
    <PantallaAccesoV5
      etiqueta={ETIQUETA_PASO}
      pie={
        <>
          <Boton
            variante="ambar"
            titulo={mensajeError ? 'Probar otro código' : 'Abrir mi contrato'}
            tituloCargando="Entrando…"
            cargando={enviando}
            onPress={() => void continuar()}
          />
          <PieIngreso
            pregunta="¿Ya vinculaste tu contrato?"
            enlace="Entrar con correo"
            onPress={() => router.push('/login-inquilino')}
          />
        </>
      }
    >
      <Titular style={estilos.titulo}>Abre tu puerta con el código.</Titular>
      {aviso ? (
        <View style={estilos.aviso}>
          <AvisoIngreso tono="info" mensaje={aviso} />
        </View>
      ) : null}
      <CampoAcceso
        etiqueta="Código de activación"
        valor={valor}
        onCambio={cambiarCodigo}
        error={mensajeError ?? undefined}
        autoCapitalize="characters"
        autoComplete="off"
        keyboardType="default"
        returnKeyType="go"
        editable={!enviando}
        onSubmitEditing={() => void continuar()}
      />
      <Boton titulo="Pegar código" icono="copiar" variante="linea"
        style={estilos.pegar} deshabilitado={enviando} onPress={() => void pegar()} />
      <TextoV2 variante="filaSubtitulo" color={v5.colores.texto} style={estilos.pista}>
        El código sirve por 7 días. Si ya venció, pídele uno nuevo a tu arrendador.
      </TextoV2>
    </PantallaAccesoV5>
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

  const alEnviar = useEnvioExclusivo(handleSubmit(async (valores) => {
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
  }));

  return (
    <PantallaAccesoV5
      etiqueta={ETIQUETA_PASO}
      pie={
        <Boton
          variante="ambar"
          titulo="Crear mi cuenta"
          tituloCargando="Creando cuenta…"
          cargando={isSubmitting}
          onPress={() => void alEnviar()}
        />
      }
    >
      <Titular style={estilos.titulo}>
        Hola, {datos.nombreInquilino}
      </Titular>
      {datos.nombreUnidad || datos.direccionInmueble ? (
        <View style={estilos.datos}>
          {datos.nombreUnidad ? <DatoContrato etiqueta="Unidad" valor={datos.nombreUnidad} /> : null}
          {datos.direccionInmueble ? (
            <DatoContrato etiqueta="Dirección" valor={datos.direccionInmueble} />
          ) : null}
        </View>
      ) : null}
      <TextoV2 variante="cuerpo" color={v5.colores.texto} style={estilos.subtitulo}>
        Crea tu cuenta para ver tu contrato.
      </TextoV2>

      {errorServidor ? (
        <View style={estilos.error}>
          <AvisoIngreso mensaje={errorServidor} />
        </View>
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

function PasoYaTengoCuenta({ codigo, mensaje }: { codigo: string; mensaje: string }) {
  const router = useRouter();

  function iniciarSesion() {
    // El código espera (solo en memoria) a que la persona inicie sesión para vincular el contrato.
    guardarCodigoPendiente(codigo);
    router.push({ pathname: '/login-inquilino', params: { codigo } });
  }

  return (
    <PantallaAccesoV5
      etiqueta={ETIQUETA_PASO}
      pie={<Boton variante="ambar" titulo="Iniciar sesión" onPress={iniciarSesion} />}
    >
      <Titular style={estilos.titulo}>
        Ya tienes una cuenta
      </Titular>
      <TextoV2 variante="cuerpo" color={v5.colores.texto} style={estilos.subtitulo}>
        {mensaje}
      </TextoV2>
    </PantallaAccesoV5>
  );
}

/** Un dato del contrato que el inquilino ve antes de activar: etiqueta mono arriba y valor debajo. */
function DatoContrato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View testID="dato-contrato" style={estilos.dato}>
      <TextoV2 variante="etiquetaGrupo" mayusculas color={v5.colores.texto}>
        {etiqueta}
      </TextoV2>
      <TextoV2 variante="filaTitulo" color={v5.colores.tinta}>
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
  pegar: { marginTop: 12 },
  pista: { marginTop: 18 },
  datos: { marginTop: 8, marginBottom: 18 },
  dato: {
    gap: 4,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  campos: { gap: 26, marginTop: 8 },
});
