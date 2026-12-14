import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { iniciarSesionArrendador, iniciarSesionInquilino } from '@/api/auth';
import { MENSAJES_ERROR } from '@/api/errores';
import { validarCodigo } from '@/sesion/codigo';
import { guardarCodigoPendiente, limpiarCodigoPendiente } from '@/sesion/codigoPendiente';
import { useSesion } from '@/sesion/SesionProvider';
import type { RolSesion } from '@/sesion/tipos';
import { type OpcionSegmento, Segmento } from '../Segmento';
import {
  FormularioCodigo,
  PasoCuenta,
  type PasoActivacion,
  PasoYaTengoCuenta,
  pasoTrasValidar,
} from './ActivacionV5';
import { AvisoIngreso } from './AvisoIngreso';
import { EnlaceRol, FilaEnlace } from './EnlacesEntrar';
import { FormularioIngreso } from './FormularioIngreso';
import { PantallaAccesoV5 } from './PantallaAccesoV5';

export type PestanaEntrar = 'correo' | 'codigo';

interface Props {
  /** La pestaña con la que abre. */
  pestana: PestanaEntrar;
  /**
   * El rol de la pestaña de correo. Siempre es explícito (lo fija quien navega aquí) y sale del
   * endpoint de ese rol: nunca se prueba un rol y luego el otro.
   */
  rol: RolSesion;
  /** Correo ya escrito (al volver de verificar el correo o de restablecer la contraseña). */
  correoInicial?: string;
  /** Código que espera, solo en memoria, a que el inquilino inicie sesión con su cuenta. */
  codigoVinculo?: string;
  /** Código ya escrito en la pestaña de código (enlace rentcheck://activar/<codigo>): NO se envía solo. */
  codigoInicial?: string;
  /** Aviso al abrir (enlace con un código mal formado). */
  avisoInicial?: string;
}

const OPCIONES: readonly OpcionSegmento<PestanaEntrar>[] = [
  { clave: 'correo', etiqueta: 'Con correo' },
  { clave: 'codigo', etiqueta: 'Con código de inquilino' },
];

/**
 * «Entrar»: una sola pantalla con el selector «Con correo / Con código de inquilino» (maqueta v5,
 * capturas 03 y 04). Las rutas /login-arrendador, /login-inquilino, /activar y /activar/[codigo] son
 * entradas a esta pantalla con su pestaña y su rol iniciales.
 */
export function PantallaEntrar({
  pestana: pestanaInicial,
  rol: rolInicial,
  correoInicial,
  codigoVinculo,
  codigoInicial = '',
  avisoInicial,
}: Props) {
  const router = useRouter();
  const [pestana, setPestana] = useState<PestanaEntrar>(pestanaInicial);
  const [rol, setRol] = useState<RolSesion>(rolInicial);
  const [paso, setPaso] = useState<PasoActivacion>({ tipo: 'codigo' });
  const [avisoCodigo, setAvisoCodigo] = useState<string | null>(null);
  const codigoPendiente = useCodigoPendiente(codigoVinculo, pestana === 'correo' && rol === 'inquilino');

  if (paso.tipo === 'cuenta') {
    return (
      <PasoCuenta
        codigo={paso.codigo}
        datos={paso.datos}
        onYaTieneCuenta={() =>
          setPaso({ tipo: 'iniciarSesion', codigo: paso.codigo, mensaje: MENSAJES_ERROR.REQUIERE_INICIO_SESION })
        }
        onCodigoInvalido={(mensaje) => {
          setAvisoCodigo(mensaje);
          setPaso({ tipo: 'codigo' });
        }}
      />
    );
  }
  if (paso.tipo === 'iniciarSesion') {
    return <PasoYaTengoCuenta codigo={paso.codigo} mensaje={paso.mensaje} />;
  }

  const otroRol: RolSesion = rol === 'arrendador' ? 'inquilino' : 'arrendador';
  return (
    <PantallaAccesoV5 etiqueta="RentCheck" titulo="Entrar">
      <Segmento
        opciones={OPCIONES}
        activa={pestana}
        onCambiar={setPestana}
        accessibilityLabel="Cómo entras"
        style={estilos.segmento}
      />
      {pestana === 'correo' ? (
        <View style={estilos.cuerpo}>
          {codigoPendiente ? (
            <View style={estilos.aviso}>
              <AvisoIngreso
                tono="info"
                mensaje={`Al iniciar sesión agregaremos tu código ${codigoPendiente}.`}
              />
            </View>
          ) : null}
          {/* G1: aquí irán "Continuar con Google" y el separador "o con tu correo" (aún no existen). */}
          <FormularioIngreso
            rol={rol}
            correoInicial={correoInicial}
            enviar={(datos) =>
              rol === 'arrendador'
                ? iniciarSesionArrendador(datos.correo, datos.contrasena)
                : iniciarSesionInquilino(datos.correo, datos.contrasena)
            }
            pie={
              <>
                <FilaEnlace
                  titulo="¿Primera vez?"
                  detalle="Crea tu cuenta de arrendador gratis"
                  onPress={() => router.push('/registro-arrendador')}
                />
                <EnlaceRol
                  pregunta={rol === 'arrendador' ? '¿Eres inquilino?' : '¿Eres arrendador?'}
                  enlace={`Entra con tu correo de ${otroRol}`}
                  onPress={() => setRol(otroRol)}
                />
              </>
            }
          />
        </View>
      ) : (
        <View style={estilos.cuerpo}>
          <FormularioCodigo
            codigoInicial={codigoInicial}
            aviso={avisoCodigo ?? avisoInicial ?? null}
            onValidado={(codigo, datos) => setPaso(pasoTrasValidar(codigo, datos))}
          />
        </View>
      )}
    </PantallaAccesoV5>
  );
}

/**
 * «Ya tengo cuenta»: el código de la activación espera, solo en memoria, a que la persona inicie
 * sesión como inquilino. Solo está vigente mientras se ve el correo del inquilino; devuelve el
 * código válido (o null) para avisarlo en pantalla.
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

const estilos = StyleSheet.create({
  segmento: { marginTop: 0 },
  cuerpo: { marginTop: 20 },
  aviso: { marginBottom: 14 },
});
