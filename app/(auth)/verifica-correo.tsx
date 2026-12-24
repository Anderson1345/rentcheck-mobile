import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { reenviarVerificacion, verificarCorreo } from '@/api/auth';
import { mensajeDeError } from '@/api/errores';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoIngreso } from '@/componentes/v6/acceso/AvisoIngreso';
import { CasillasCodigo } from '@/componentes/v6/acceso/CampoSeisDigitos';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { guardarCorreoEnCurso, tomarCorreoEnCurso } from '@/sesion/correoEnCurso';
import { type DatosVerificacion, esquemaVerificacion } from '@/sesion/esquemas';
import { v6 } from '@/tema';
import { useCuentaRegresiva } from '@/utilidades/cuentaRegresiva';

const SEGUNDOS_ENTRE_ENVIOS = 60;

// Verificación del correo con el código de 6 dígitos. Solo existe con un proveedor de correo
// activo (apagado en producción): el registro y el login mandan aquí cuando el servidor lo pide.
export default function VerificaCorreo() {
  const router = useRouter();
  const volver = useVolver('/');
  const { rol, reenviar } = useLocalSearchParams<{ rol?: string; reenviar?: string }>();
  const [correo] = useState(tomarCorreoEnCurso);
  const esInquilino = rol === 'inquilino';

  const [verificado, setVerificado] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [avisoReenvio, setAvisoReenvio] = useState<string | null>(null);
  const [reenviando, setReenviando] = useState(false);
  const { restantes, reiniciar } = useCuentaRegresiva(SEGUNDOS_ENTRE_ENVIOS);
  const pidioReenvio = useRef(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DatosVerificacion>({
    resolver: zodResolver(esquemaVerificacion),
    defaultValues: { codigo: '' },
  });

  // Desde el login (403) se pide un código nuevo, pero una sola vez al entrar.
  useEffect(() => {
    if (reenviar !== '1' || pidioReenvio.current || !correo) return;
    pidioReenvio.current = true;
    reenviarVerificacion(correo).catch((error: unknown) => setErrorServidor(mensajeDeError(error)));
  }, [reenviar, correo]);

  const alVerificar = handleSubmit(async ({ codigo }) => {
    setErrorServidor(null);
    try {
      await verificarCorreo(correo, codigo);
      setVerificado(true);
    } catch (error) {
      setErrorServidor(mensajeDeError(error));
    }
  });

  async function alReenviar() {
    if (restantes > 0 || reenviando) return;
    setErrorServidor(null);
    setAvisoReenvio(null);
    setReenviando(true);
    try {
      await reenviarVerificacion(correo);
      reiniciar();
      setAvisoReenvio('Te enviamos un código nuevo. Revisa tu correo.');
    } catch (error) {
      setErrorServidor(mensajeDeError(error));
    } finally {
      setReenviando(false);
    }
  }

  function irAlLogin() {
    guardarCorreoEnCurso(correo);
    router.replace(esInquilino ? '/login-inquilino' : '/login-arrendador');
  }

  if (verificado) {
    return (
      <ResultadoAccion
        dibujo="medalla"
        titulo="Correo verificado"
        acciones={<Boton titulo="Ir a iniciar sesión" onPress={irAlLogin} />}
      >
        <LineaResultado>Ya puedes entrar con tu correo y tu contraseña.</LineaResultado>
      </ResultadoAccion>
    );
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="cielo"
          titulo="Revisa tu correo"
          bajada={correo ? `Te enviamos un código a ${correo}` : 'Te enviamos un código'}
          dibujo="sobre"
          onVolver={volver}
        />
      }
      pie={
        <>
          {errorServidor ? <AvisoIngreso mensaje={errorServidor} /> : null}
          <Boton
            titulo="Confirmar"
            icono="visto"
            tituloCargando="Confirmando…"
            cargando={isSubmitting}
            onPress={() => void alVerificar()}
          />
        </>
      }
    >
      <Controller
        control={control}
        name="codigo"
        render={({ field }) => (
          <CasillasCodigo
            valor={field.value}
            onCambio={field.onChange}
            onBlur={field.onBlur}
            error={errors.codigo?.message}
            ayuda="Son 6 números y sirven por 10 minutos."
            returnKeyType="go"
            onSubmitEditing={() => void alVerificar()}
          />
        )}
      />
      <Grupo>
        <Seccion>¿No llegó?</Seccion>
        <Cuerpo color={v6.colores.apoyo}>Mira en correo no deseado o pide otro.</Cuerpo>
        <Boton
          titulo={restantes > 0 ? `Enviar otro código (${restantes} s)` : 'Enviar otro código'}
          variante="secundario"
          deshabilitado={restantes > 0 || reenviando}
          onPress={() => void alReenviar()}
        />
        {avisoReenvio ? <AvisoIngreso tono="info" mensaje={avisoReenvio} /> : null}
      </Grupo>
    </Pantalla>
  );
}
