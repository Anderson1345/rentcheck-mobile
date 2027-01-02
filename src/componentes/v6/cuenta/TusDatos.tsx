// Tus datos (v6, pantalla 131), igual para los dos roles: descargarlos, salir de los otros celulares y cerrar la
// cuenta. Es un componente y no solo una ruta: también se abre desde la puerta de la política, sin navegar.
import { useState } from 'react';

import { cerrarOtrasSesiones, obtenerMisDatos } from '../../../api/cuenta';
import { ErrorApi } from '../../../api/cliente';
import { esCodigo, mensajeDeError } from '../../../api/errores';
import { useIaActiva, usePortalActivo } from '../../../consultas/capacidades';
import { usePoliticaVigente } from '../../../consultas/politica';
import { useEnvio } from '../../../consultas/useEnvio';
import { borrarLoGuardado } from '../../../cuenta/borrarLoGuardado';
import { cerrarla } from '../../../cuenta/cerrarla';
import { useLectorIa } from '../../../preferencias/lectorIa';
import { useSesion } from '../../../sesion/SesionProvider';
import type { RolSesion } from '../../../sesion/tipos';
import { compartirTexto, ErrorDescarga } from '../../../utilidades/documentos';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { confirmarAccion } from '../../contratos/AccionesContrato';
import { abrirVerificacion } from '../../recibos/Recibos';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { PieDecision } from '../contratos/PieDecision';
import { Dibujo } from '../Dibujo';
import { AvisoV6, Fila } from '../Listas';
import { Interruptor } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';

interface Props {
  rol: RolSesion;
  onVolver: () => void;
  /** Sin esto (desde la puerta de la política) no se ofrece ir a otra pantalla. */
  onPerfil?: () => void;
  onContrato?: (id: string) => void;
  /** A quién bloqueó. Quien arrienda llega desde «Quién ve lo tuyo». */
  onBloqueados?: () => void;
}

interface ContratoVigente {
  id: string;
  unidad: string;
  estado: string;
}

/** Los arriendos que impiden cerrar la cuenta, si el servidor los nombró. */
function contratosDe(falla: unknown): ContratoVigente[] {
  if (!(falla instanceof ErrorApi)) return [];
  const lista = (falla.detalles as { contratos?: unknown } | null | undefined)?.contratos;
  if (!Array.isArray(lista)) return [];
  return lista.filter(
    (c): c is ContratoVigente => typeof c?.id === 'string' && typeof c?.unidad === 'string',
  );
}

const SE_BORRA = 'tu nombre, tu correo, tu celular, tu cédula con su foto y tu contraseña.';
const SE_CONSERVA =
  'lo que hace parte de un arriendo: contratos, pagos y recibos, con los nombres que llevan. Son prueba para las dos partes.';

/** Con el portal: lo que de verdad hace el servidor al cerrar la cuenta de cada rol. */
const DEL_PORTAL: Record<RolSesion, { seBorra: string; seConserva: string; queCambia: string }> = {
  inquilino: {
    seBorra: 'tus búsquedas, lo que guardaste, tus mensajes y a quién bloqueaste.',
    seConserva: 'Si reportaste un anuncio, queda el motivo, sin tu nombre.',
    queCambia: 'Tus conversaciones se cierran y tus visitas se cancelan. A la otra persona le avisamos.',
  },
  arrendador: {
    seBorra: 'lo que escribiste en tus anuncios y en tus mensajes, y a quién bloqueaste.',
    seConserva: 'Quedan también los mensajes que escribiste antes de un contrato que sí se hizo.',
    queCambia: 'Tus anuncios se quitan, tus conversaciones se cierran y tus visitas se cancelan. A quien preguntó le avisamos.',
  },
};
/** El servidor quita los anuncios antes de cerrar la cuenta: si no alcanzó, pueden haberse quitado ya. */
const SIGUE_ABIERTA: Record<RolSesion, string> = {
  inquilino: 'Tu cuenta sigue abierta: algo se estaba guardando al mismo tiempo. Toca otra vez para cerrarla.',
  arrendador:
    'Tu cuenta sigue abierta: algo se estaba guardando al mismo tiempo. Puede que tus anuncios ya se hayan quitado. Toca otra vez para cerrarla.',
};

/** Llenar los datos de un pago a partir de la foto. Solo si el servidor tiene la IA activa. */
function LectorDeComprobantes() {
  const iaActiva = useIaActiva();
  const lector = useLectorIa();
  if (!iaActiva) return null;
  return (
    <Grupo testID="grupo-lector-ia">
      <Interruptor
        imagen={<Dibujo nombre="recibosolo" />}
        titulo="Leer comprobantes con IA"
        detalle="Llena el monto y la fecha a partir de la foto"
        valor={lector.activo ?? true}
        deshabilitado={lector.activo === null}
        onCambiar={lector.cambiar}
      />
    </Grupo>
  );
}

export function TusDatos({ rol, onVolver, onPerfil, onContrato, onBloqueados }: Props) {
  const { cerrarSesion, renovarToken, usuario } = useSesion();
  const politica = usePoliticaVigente().data;
  const delPortal = usePortalActivo() ? DEL_PORTAL[rol] : null;
  const [descargando, setDescargando] = useState(false);
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);
  const sesiones = useEnvio(rol);
  const cierre = useEnvio(rol);
  const [marcada, setMarcada] = useState(false);
  const [contrasena, setContrasena] = useState('');
  const [vigentes, setVigentes] = useState<ContratoVigente[]>([]);

  async function descargar() {
    if (descargando) return;
    setDescargando(true);
    setAviso(null);
    try {
      const datos = await obtenerMisDatos();
      await compartirTexto(JSON.stringify(datos, null, 2), 'mis-datos-rentcheck.json', 'Mis datos');
    } catch (falla) {
      setAviso({
        tono: 'peligro',
        texto:
          falla instanceof ErrorDescarga
            ? 'No pudimos preparar el archivo. Inténtalo de nuevo.'
            : mensajeDeError(falla),
      });
    } finally {
      setDescargando(false);
    }
  }

  const salirDeLosOtros = () =>
    confirmarAccion(
      'Salir de los otros celulares',
      'En este sigues con tu sesión. En los demás habrá que entrar otra vez.',
      'Salir de los otros',
      () => {
        setAviso(null);
        void sesiones.enviar(
          () => renovarToken(async () => (await cerrarOtrasSesiones()).access_token),
          {
            alExito: () =>
              setAviso({ tono: 'exito', texto: 'Listo. Tu sesión solo sigue abierta aquí.' }),
          },
        );
      },
    );

  const cerrar = () => {
    setVigentes([]);
    void cierre.enviar(
      async () => {
        await cerrarla(rol, usuario?.correo ?? null, contrasena);
        await borrarLoGuardado();
        await cerrarSesion('CUENTA_CERRADA');
      },
      {
        atender: (falla) => {
          setVigentes(contratosDe(falla));
          if (esCodigo(falla, 'CONTRASENA_INCORRECTA')) setContrasena('');
          if (esCodigo(falla, 'CUENTA_OCUPADA')) {
            cierre.setError(SIGUE_ABIERTA[rol]);
            return true;
          }
          if (esCodigo(falla, 'DEMASIADOS_INTENTOS')) {
            cierre.setError('La contraseña no coincidió varias veces. Espera 15 minutos e inténtalo de nuevo.');
            return true;
          }
          return false;
        },
      },
    );
  };

  return (
    <Pantalla
      testID="tus-datos"
      cabecera={
        <CabeceraTitulo
          titulo={rol === 'inquilino' ? 'Mis datos' : 'Tus datos'}
          bajada="Puedes corregirlos o irte cuando quieras"
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {cierre.error ? <Aviso mensaje={cierre.error} /> : null}
          <PieDecision
            marcada={marcada}
            onMarcar={setMarcada}
            variante="rojo"
            titulo="Cerrar mi cuenta"
            enviando={cierre.enviando}
            bloqueado={contrasena === ''}
            onConfirmar={cerrar}
          />
        </>
      }
    >
      <Grupo>
        <Boton
          testID="descargar-mis-datos"
          variante="secundario"
          titulo="Descargar mis datos"
          cargando={descargando}
          tituloCargando="Preparando el archivo…"
          onPress={() => void descargar()}
        />
        {onPerfil ? (
          <Fila dibujo="lapiz" titulo="Corregir mis datos" detalle="En tu perfil" onPress={onPerfil} />
        ) : null}
        <Fila
          testID="cerrar-otras-sesiones"
          dibujo="celular"
          titulo="Salir de los otros celulares"
          detalle={sesiones.enviando ? 'Un momento…' : 'Si perdiste uno o entraste en otro'}
          onPress={sesiones.enviando ? undefined : salirDeLosOtros}
        />
        {politica ? (
          <Enlace
            alInicio
            titulo="Leer la política de datos"
            onPress={() =>
              void abrirVerificacion(politica.url).then((falla) =>
                setAviso(falla ? { tono: 'peligro', texto: falla } : null),
              )
            }
          />
        ) : null}
        {delPortal && onBloqueados ? (
          <Enlace alInicio testID="bloqueados" titulo="Personas bloqueadas" onPress={onBloqueados} />
        ) : null}
        {sesiones.error ? <Aviso mensaje={sesiones.error} /> : null}
        {aviso ? <Aviso tono={aviso.tono} mensaje={aviso.texto} /> : null}
      </Grupo>
      {rol === 'inquilino' && onPerfil ? <LectorDeComprobantes /> : null}
      <Grupo>
        <Seccion>Si cierras tu cuenta</Seccion>
        <Cuerpo>{`Se borra ${SE_BORRA}`}</Cuerpo>
        {delPortal ? <Cuerpo>{`También ${delPortal.seBorra}`}</Cuerpo> : null}
        <Cuerpo>{`Se conserva ${SE_CONSERVA}${delPortal ? ` ${delPortal.seConserva}` : ''}`}</Cuerpo>
        {delPortal ? <Cuerpo>{delPortal.queCambia}</Cuerpo> : null}
        <Cuerpo>
          {rol === 'inquilino'
            ? 'Tu arriendo sigue igual, y a quien arrienda se le avisa. No se puede deshacer.'
            : 'Primero tienen que terminar tus arriendos. No se puede deshacer.'}
        </Cuerpo>
        {marcada ? (
          <CampoTexto
            etiqueta="Tu contraseña"
            ayuda="Para confirmar que eres tú."
            contrasena
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            valor={contrasena}
            onCambio={setContrasena}
            editable={!cierre.enviando}
          />
        ) : null}
      </Grupo>
      {vigentes.length > 0 ? (
        <Grupo testID="contratos-vigentes">
          <AvisoV6
            tono="ambar"
            dibujo="contrato"
            titulo="Todavía tienes arriendos"
            texto="Tu cuenta sigue abierta. Estos tienen que terminar primero:"
          />
          {vigentes.map((c) => (
            <Fila
              key={c.id}
              testID={`vigente-${c.id}`}
              dibujo="llave"
              titulo={c.unidad}
              detalle={c.estado === 'PROGRAMADO' ? 'Por empezar' : 'En curso'}
              onPress={onContrato ? () => onContrato(c.id) : undefined}
            />
          ))}
        </Grupo>
      ) : null}
    </Pantalla>
  );
}
