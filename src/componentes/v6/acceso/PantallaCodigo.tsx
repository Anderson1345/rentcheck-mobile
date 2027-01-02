import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import {
  completarRegistroInquilino,
  iniciarSesionInquilino,
  requiereVerificacion,
  type RespuestaValidarCodigo,
  validarCodigoAcceso,
} from '@/api/auth';
import { ErrorApi } from '@/api/cliente';
import { esCodigo, mensajeDeError, mensajeDeErrorActivacion, MENSAJES_ERROR } from '@/api/errores';
import { primerNombre } from '@/pagos/presentacion';
import { useSeguirDondeIba } from '@/portal/seguir';
import { formatearCodigoEscrito, normalizarCodigo, validarCodigo } from '@/sesion/codigo';
import { guardarCodigoPendiente } from '@/sesion/codigoPendiente';
import { guardarCorreoEnCurso } from '@/sesion/correoEnCurso';
import { useCrearCuenta } from '@/sesion/crearCuenta';
import { type DatosActivacionForm, esquemaActivacion } from '@/sesion/esquemas';
import { useSesion } from '@/sesion/SesionProvider';

import { CampoTexto } from '../../CampoTexto';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { GrupoCampos } from '../Formulario';
import { AvisoV6 } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Cuerpo } from '../Textos';
import { AceptarPolitica, usePoliticaAlCrear } from './AceptarPolitica';
import { AvisoIngreso } from './AvisoIngreso';
import { useEnvioExclusivo } from './useEnvioExclusivo';
import { usePegarCodigo } from './usePegarCodigo';

const MENSAJE_FORMATO = 'Revisa el código: tiene el formato RC-XXXX-XXXX.';

type Paso =
  | { tipo: 'codigo' }
  | { tipo: 'cuenta'; codigo: string; datos: RespuestaValidarCodigo }
  | { tipo: 'yaTieneCuenta'; codigo: string; mensaje: string };

interface Props {
  /** Código ya escrito (enlace rentcheck://activar/<codigo>): NO se envía solo. */
  codigoInicial?: string;
  /** Aviso al abrir (enlace con un código mal formado). */
  avisoInicial?: string;
}

/** La entrada del inquilino con el código que le dieron (v6, pantallas 7 y 8). */
export function PantallaCodigo({ codigoInicial = '', avisoInicial }: Props) {
  const [paso, setPaso] = useState<Paso>({ tipo: 'codigo' });
  const [inicial, setInicial] = useState(codigoInicial);
  const [aviso, setAviso] = useState<string | null>(avisoInicial ?? null);

  function volverAlCodigo(codigo: string, mensaje: string | null) {
    setInicial(codigo);
    setAviso(mensaje);
    setPaso({ tipo: 'codigo' });
  }

  if (paso.tipo === 'cuenta') {
    const { codigo, datos } = paso;
    return (
      <PasoCuenta
        codigo={codigo}
        datos={datos}
        onYaTieneCuenta={() =>
          setPaso({ tipo: 'yaTieneCuenta', codigo, mensaje: MENSAJES_ERROR.REQUIERE_INICIO_SESION })
        }
        onCodigoInvalido={(mensaje) => volverAlCodigo('', mensaje)}
        onVolver={() => volverAlCodigo(codigo, null)}
      />
    );
  }
  if (paso.tipo === 'yaTieneCuenta') {
    const { codigo, mensaje } = paso;
    return (
      <PasoYaTieneCuenta codigo={codigo} mensaje={mensaje} onVolver={() => volverAlCodigo(codigo, null)} />
    );
  }
  return (
    <PasoCodigo
      codigoInicial={inicial}
      aviso={aviso}
      onValidado={(codigo, datos) =>
        setPaso(
          datos.requiere_inicio_sesion
            ? { tipo: 'yaTieneCuenta', codigo, mensaje: datos.mensaje }
            : { tipo: 'cuenta', codigo, datos },
        )
      }
    />
  );
}

/** El código espera (solo en memoria) a que la persona entre con su cuenta, y entonces se agrega el contrato. */
function useEntrarConCodigo(codigo: string) {
  const router = useRouter();
  return () => {
    guardarCodigoPendiente(codigo);
    router.push('/login-inquilino');
  };
}

/** Los 8 caracteres escritos, sin el «RC-» ni separadores (solo para el conteo «n de 8»). */
function caracteresEscritos(valor: string): number {
  return normalizarCodigo(valor).replace(/^RC/, '').length;
}

function textoConteo(valor: string): string {
  if (valor === '') return 'Son 8 letras o números. Puedes escribirlo con o sin «RC-».';
  if (validarCodigo(valor).valido) return 'Listo. Lo revisamos al tocar «Ver mi contrato».';
  return `${caracteresEscritos(valor)} de 8`;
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
  const volver = useVolver('/');
  const [valor, setValor] = useState(formatearCodigoEscrito(codigoInicial));
  const enCurso = useRef(false);
  const [errorCampo, setErrorCampo] = useState<string | undefined>();
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const mensajeError = errorCampo ?? errorServidor;
  const { pegar, anotarCambio } = usePegarCodigo({
    alPegar: cambiarCodigo,
    alFallar: setErrorCampo,
  });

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
    anotarCambio();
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
    anotarCambio();
    setValor(formatearCodigoEscrito(texto));
    setErrorCampo(undefined);
    setErrorServidor(null);
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="menta"
          titulo="Escribe tu código"
          bajada="Te lo dio tu arrendador"
          dibujo="llave"
          onVolver={volver}
        />
      }
      pie={
        <>
          <Boton
            titulo={mensajeError ? 'Probar otro código' : 'Ver mi contrato'}
            tituloCargando="Entrando…"
            cargando={enviando}
            onPress={() => void continuar()}
          />
          <Enlace titulo="Ya tengo cuenta" onPress={() => router.push('/login-inquilino')} />
        </>
      }
    >
      <Grupo>
        {aviso ? <AvisoIngreso tono="info" mensaje={aviso} /> : null}
        <CampoTexto
          etiqueta="Código"
          etiquetaAccesible="Código que te dio tu arrendador"
          grande
          placeholder="RC-0000-0000"
          valor={valor}
          onCambio={cambiarCodigo}
          error={mensajeError ?? undefined}
          ayuda={textoConteo(valor)}
          autoCapitalize="characters"
          autoComplete="off"
          keyboardType="default"
          returnKeyType="go"
          editable={!enviando}
          onSubmitEditing={() => void continuar()}
        />
        <Boton
          titulo="Pegar el código"
          icono="copiar"
          variante="secundario"
          deshabilitado={enviando}
          onPress={() => {
            if (!enCurso.current) void pegar();
          }}
        />
      </Grupo>
      <AvisoV6
        dibujo="reloj"
        titulo="Sirve por 7 días"
        texto="Si ya venció, pídele uno nuevo a tu arrendador."
      />
    </Pantalla>
  );
}

function PasoCuenta({
  codigo,
  datos,
  onYaTieneCuenta,
  onCodigoInvalido,
  onVolver,
}: {
  codigo: string;
  datos: RespuestaValidarCodigo;
  onYaTieneCuenta: () => void;
  onCodigoInvalido: (mensaje: string) => void;
  onVolver: () => void;
}) {
  const router = useRouter();
  const entrar = useEntrarConCodigo(codigo);
  const { iniciarSesion } = useSesion();
  const seguirDondeIba = useSeguirDondeIba();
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

  const politica = usePoliticaAlCrear();
  const crearCuenta = useCrearCuenta();

  const alEnviar = useEnvioExclusivo(async () => {
    const lista = politica.revisar();
    await handleSubmit(async (valores) => {
      if (!lista) return;
      setErrorServidor(null);
      try {
        const respuesta = await crearCuenta(
          () =>
            completarRegistroInquilino({
              codigo,
              correo: valores.correo,
              contrasena: valores.contrasena,
              ...politica.paraEnviar,
            }),
          () => iniciarSesionInquilino(valores.correo, valores.contrasena),
          valores.correo,
        );
        if (requiereVerificacion(respuesta)) {
          // Con correo activo el servidor no entrega token: primero hay que verificar el correo.
          guardarCorreoEnCurso(respuesta.correo);
          router.replace({ pathname: '/verifica-correo', params: { rol: 'inquilino' } });
          return;
        }
        seguirDondeIba();
        await iniciarSesion(respuesta);
      } catch (error) {
        if (error instanceof ErrorApi && error.codigo === 'REQUIERE_INICIO_SESION') {
          onYaTieneCuenta();
        } else if (error instanceof ErrorApi && error.status === 404) {
          onCodigoInvalido(mensajeDeErrorActivacion(error));
        } else if (esCodigo(error, 'POLITICA_DESACTUALIZADA')) {
          politica.leerDeNuevo();
          setErrorServidor(mensajeDeError(error));
        } else {
          setErrorServidor(mensajeDeErrorActivacion(error));
        }
      }
    })();
  });

  const nombre = primerNombre(datos.nombreInquilino ?? '');
  const lugar = [datos.nombreUnidad, datos.direccionInmueble].filter(Boolean).join(', ');
  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          testID="contrato-compartido"
          tema="menta"
          titulo={nombre ? `Hola, ${nombre}` : 'Hola'}
          bajada={lugar ? `Te compartieron el contrato de ${lugar}` : 'Te compartieron un contrato'}
          dibujo="llave"
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {/* Junto al botón: el formulario es largo y arriba no se vería. */}
          {errorServidor ? <AvisoIngreso mensaje={errorServidor} /> : null}
          <Boton
            titulo="Crear mi cuenta"
            tituloCargando="Creando cuenta…"
            cargando={isSubmitting}
            onPress={() => void alEnviar()}
          />
          <Enlace titulo="Ya tengo una cuenta" deshabilitado={isSubmitting} onPress={entrar} />
        </>
      }
    >
      <GrupoCampos titulo="Crea tu cuenta para entrar">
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
      <AceptarPolitica politica={politica} deshabilitado={isSubmitting} />
    </Pantalla>
  );
}

function PasoYaTieneCuenta({
  codigo,
  mensaje,
  onVolver,
}: {
  codigo: string;
  mensaje: string;
  onVolver: () => void;
}) {
  const entrar = useEntrarConCodigo(codigo);
  return (
    <Pantalla
      cabecera={
        <CabeceraMomento tema="menta" titulo="Ya tienes una cuenta" dibujo="llave" onVolver={onVolver} />
      }
      pie={<Boton titulo="Iniciar sesión" onPress={entrar} />}
    >
      <Cuerpo>{mensaje}</Cuerpo>
    </Pantalla>
  );
}
