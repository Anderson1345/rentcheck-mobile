// Quien tiene una cuenta vieja, o no ha aceptado una versión nueva de la política, la ve al entrar, encima de todo. No es obligatoria: también
// puede salir, descargar sus datos o cerrar la cuenta desde aquí mismo.
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Modal } from 'react-native';

import { aceptarPolitica } from '../../../api/cuenta';
import { esCodigo, esRutaDesconocida } from '../../../api/errores';
import { usePortalActivo } from '../../../consultas/capacidades';
import { usePoliticaVigente } from '../../../consultas/politica';
import { useEnvio } from '../../../consultas/useEnvio';
import { useSesion } from '../../../sesion/SesionProvider';
import type { RolSesion } from '../../../sesion/tipos';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { abrirVerificacion } from '../../recibos/Recibos';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { PieDecision } from '../contratos/PieDecision';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { AvisoV6, Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';
import { TusDatos } from './TusDatos';

interface Props {
  rol: RolSesion;
  /** Lo que dice el perfil; undefined mientras llega, si falla o con un servidor viejo: no se pide nada. */
  requiere: boolean | undefined;
  clavePerfil: QueryKey;
  children: ReactNode;
}

export function PuertaPolitica({ rol, requiere, clavePerfil, children }: Props) {
  const cliente = useQueryClient();

  const aceptada = () =>
    cliente.setQueryData(clavePerfil, (perfil: object | undefined) =>
      perfil ? { ...perfil, requiere_aceptar_politica: false } : perfil,
    );

  return (
    <>
      {children}
      {requiere === true ? <Puerta rol={rol} alAceptar={aceptada} /> : null}
    </>
  );
}

function Puerta({ rol, alAceptar }: { rol: RolSesion; alAceptar: () => void }) {
  const { cerrarSesion } = useSesion();
  const consulta = usePoliticaVigente();
  const envio = useEnvio(rol);
  const [marcada, setMarcada] = useState(false);
  const [enDatos, setEnDatos] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const politica = consulta.data;
  const conPortal = usePortalActivo();

  return (
    <Modal
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setEnDatos(false)}
    >
      {enDatos ? (
        <TusDatos rol={rol} onVolver={() => setEnDatos(false)} />
      ) : (
        <Pantalla
          testID="puerta-politica"
          cabecera={
            <CabeceraMomento
              tema="cielo"
              recta
              titulo="Cómo cuidamos tus datos"
              bajada="Míralo antes de seguir"
              dibujo="candado"
            />
          }
          pie={
            politica ? (
              <>
                {envio.error ? <Aviso mensaje={envio.error} /> : null}
                <PieDecision
                  marcada={marcada}
                  onMarcar={setMarcada}
                  titulo="Aceptar y seguir"
                  enviando={envio.enviando}
                  onConfirmar={() =>
                    void envio.enviar(() => aceptarPolitica(politica.version), {
                      alExito: alAceptar,
                      atender: (falla) => {
                        if (esCodigo(falla, 'POLITICA_DESACTUALIZADA')) {
                          setMarcada(false);
                          void consulta.refetch();
                        }
                        return false;
                      },
                    })
                  }
                />
              </>
            ) : undefined
          }
        >
          <AvisoSinConexion hayDatos />
          <AvisoV6
            dibujo="cedula"
            titulo="Qué guardamos"
            texto="Tu nombre, correo, celular y cédula, y lo que se anota de tus arriendos: contratos, pagos, recibos y fotos."
          />
          <AvisoV6
            dibujo="casa"
            titulo="Para qué"
            texto="Para llevar tus arriendos y sus cuentas. No vendemos tus datos ni los usamos para publicidad."
          />
          {conPortal ? (
            <AvisoV6
              dibujo="letrero"
              titulo="Qué ve cualquiera en un anuncio"
              texto="Las fotos, los datos del lugar, el barrio y el primer nombre de quien arrienda. Nunca la dirección ni el celular."
            />
          ) : null}
          <AvisoV6
            dibujo="reloj"
            titulo="Por cuánto tiempo"
            texto="Lo tuyo, mientras tengas la cuenta. Los contratos, pagos y recibos se conservan: son prueba para las dos partes."
          />
          {politica ? (
            <Grupo>
              <Enlace
                alInicio
                titulo="Leerla completa"
                onPress={() => void abrirVerificacion(politica.url).then(setAviso)}
              />
              <Apoyo>
                {`Vale desde el ${formatearFechaLarga(politica.vigente_desde)}.${politica.borrador ? ' Todavía es un borrador en revisión.' : ''}`}
              </Apoyo>
              {aviso ? <Aviso mensaje={aviso} /> : null}
            </Grupo>
          ) : consulta.isPending ? (
            <Esqueleto filas={1} />
          ) : esRutaDesconocida(consulta.error) ? null : (
            <ErrorConReintento
              que="la política completa"
              error={consulta.error}
              onReintentar={() => void consulta.refetch()}
            />
          )}
          <Grupo>
            <Seccion>¿No la aceptas?</Seccion>
            <Fila
              testID="puerta-tus-datos"
              dibujo="candado"
              titulo="Tus datos"
              detalle="Descargarlos o cerrar tu cuenta"
              onPress={() => setEnDatos(true)}
            />
            <Boton
              variante="secundario"
              titulo="Cerrar sesión"
              onPress={() => void cerrarSesion()}
            />
          </Grupo>
        </Pantalla>
      )}
    </Modal>
  );
}
