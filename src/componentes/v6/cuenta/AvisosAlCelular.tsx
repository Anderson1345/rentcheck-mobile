// Avisos al celular (v6, pantalla 185): cuáles quiere cada quien. Cada interruptor rige al tocarlo.
import { useQueryClient } from '@tanstack/react-query';
import { isRunningInExpoGo } from 'expo';
import { useState } from 'react';

import {
  cambiarPreferencia,
  type GrupoAviso,
  type PreferenciasAvisos,
} from '../../../api/avisos';
import { claveAvisos, usePreferenciasAvisos } from '../../../consultas/avisos';
import { usePortalActivo } from '../../../consultas/capacidades';
import { useEnvio } from '../../../consultas/useEnvio';
import { porQueNoLlegan, type RolAvisos, textoDeGrupo } from '../../../cuenta/avisos';
import { Aviso } from '../../Aviso';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraMomento } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { AvisoV6 } from '../Listas';
import { Interruptor } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';

const DE_NOCHE: Record<RolAvisos, string> = {
  arrendador: 'De 9 p. m. a 7 a. m. solo te llega un daño urgente o un desacuerdo.',
  inquilino: 'De 9 p. m. a 7 a. m. no te llega ninguno.',
};

export function AvisosAlCelular({ rol, onVolver }: { rol: RolAvisos; onVolver: () => void }) {
  const cliente = useQueryClient();
  const consulta = usePreferenciasAvisos();
  const envio = useEnvio(rol);
  /** Lo que se acaba de tocar, mientras el servidor responde. */
  const [tocado, setTocado] = useState<{ grupo: GrupoAviso; activo: boolean } | null>(null);
  const datos = Array.isArray(consulta.data?.preferencias) ? consulta.data : undefined;
  // El servidor manda el grupo de mensajes aunque tenga el portal apagado.
  const portal = usePortalActivo();
  const grupos = datos?.preferencias.filter((p) => portal || p.grupo !== 'MENSAJES') ?? [];

  function cambiar(grupo: GrupoAviso, activo: boolean) {
    if (envio.enviando) return;
    setTocado({ grupo, activo });
    void envio
      .enviar(() => cambiarPreferencia(grupo, activo), {
        alExito: (quedo: PreferenciasAvisos) => cliente.setQueryData(claveAvisos, quedo),
        // Sin respuesta pudo haber quedado: se vuelve a mirar.
        atender: () => (void consulta.refetch(), false),
      })
      .finally(() => setTocado(null));
  }

  const motivo = datos ? porQueNoLlegan(datos.disponible, isRunningInExpoGo()) : null;
  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="cielo"
          dibujo="campana"
          titulo="¿Te avisamos al celular?"
          bajada="Aunque la app esté cerrada"
          onVolver={onVolver}
        />
      }
    >
      <AvisoSinConexion hayDatos={datos !== undefined} />
      {datos === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="tus avisos al celular" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <>
          {motivo ? (
            <AvisoV6
              testID="avisos-no-llegan"
              tono="ambar"
              dibujo="celular"
              titulo="Todavía no te llegan"
              texto={`${motivo} Lo que escojas queda guardado. Mientras tanto, todo está en Avisos, dentro de la app.`}
            />
          ) : null}
          <Grupo>
            <Seccion>Escoge cuáles</Seccion>
            {grupos.map(({ grupo, activo }) => {
              const texto = textoDeGrupo(rol, grupo);
              return (
                <Interruptor
                  key={grupo}
                  testID={`aviso-${grupo}`}
                  imagen={<Dibujo nombre={texto.dibujo} />}
                  titulo={texto.titulo}
                  detalle={texto.detalle}
                  valor={tocado?.grupo === grupo ? tocado.activo : activo}
                  deshabilitado={envio.enviando}
                  onCambiar={(valor) => cambiar(grupo, valor)}
                />
              );
            })}
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
          </Grupo>
          <AvisoV6 dibujo="reloj" titulo="De noche no suenan" texto={DE_NOCHE[rol]} />
        </>
      )}
    </Pantalla>
  );
}
