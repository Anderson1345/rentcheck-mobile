import { useState } from 'react';
import { View } from 'react-native';

import { type ConversacionBusca, escogerHorario, ningunoSirve, type VisitaBusca } from '../../../api/conversaciones';
import { useAnotarCharla } from '../../../consultas/charla';
import { useEnvio } from '../../../consultas/useEnvio';
import { cosasPorMirar, useCasillas } from '../../../conversacion/casillas';
import { cuandoEs, diaCompleto, diaCorto, diaDe, horaDe, yaPaso } from '../../../conversacion/horas';
import { abrirCalendario, abrirMapas } from '../../../conversacion/salidas';
import { conQuien, enFrase, porQueNoSeEscribe, visitaEnPalabras } from '../../../conversacion/textos';
import { hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { BotonDoble, Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { AvisoV6 } from '../Listas';
import { Casilla, OpcionConCirculo } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';
import { CancelarVisita } from './CancelarVisita';
import { ConCharla } from './ConCharla';
import { NoPagues } from './NoPagues';
import { useAhora } from './useAhora';
import { VisitaSinMas } from './VisitaSinMas';

/** La visita de quien busca: escoger la hora y, con ella confirmada, a dónde ir. */
export function VisitaDeBusca() {
  return (
    <ConCharla rol="inquilino" titulo="La visita">
      {({ cabeza }, volver) => <LaVisita charla={cabeza} volver={volver} />}
    </ConCharla>
  );
}

interface Props {
  charla: ConversacionBusca;
  volver: () => void;
}

type Envio = ReturnType<typeof useEnvio>;

function LaVisita({ charla, volver }: Props) {
  const ahora = useAhora();
  // Aquí y no en cada una: si la visita cambió mientras tanto, lo que pasó se dice encima de la de ahora.
  const envio = useEnvio('inquilino');
  const { visita } = charla;
  if (visita?.estado === 'PROPUESTA') return <Escoger key={visita.id} charla={charla} visita={visita} ahora={ahora} volver={volver} envio={envio} />;
  if (visita?.estado === 'CONFIRMADA' && visita.escogido) {
    return (
      <Confirmada
        key={visita.id}
        charla={charla}
        visita={visita}
        escogido={visita.escogido}
        ahora={ahora}
        volver={volver}
        envio={envio}
      />
    );
  }
  return <VisitaSinMas que={visitaEnPalabras(charla, 'inquilino', ahora)} error={envio.error} volver={volver} />;
}

function Escoger({ charla, visita, ahora, volver, envio }: Props & { visita: VisitaBusca; ahora: number; envio: Envio }) {
  const anotar = useAnotarCharla('inquilino', charla.id);
  const [elegido, setElegido] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const quedan = visita.horarios.filter((h) => !yaPaso(h, ahora));
  // Uno que pasó mientras se miraba ya no está escogido.
  const horario = elegido && quedan.includes(elegido) ? elegido : quedan.length === 1 ? quedan[0] : null;
  const otra = enFrase(conQuien(charla).nombre, 'inquilino');
  const sePuede = porQueNoSeEscribe(charla, 'inquilino', false) === null;
  return (
    <Pantalla
      testID="escoger-horario"
      cabecera={
        <CabeceraTitulo
          titulo={quedan.length === 0 ? 'Esos horarios ya pasaron' : '¿Cuándo quieres ir?'}
          bajada={charla.anuncio.titulo}
          onVolver={volver}
        />
      }
      pie={
        sePuede ? (
          <>
            {envio.error && !cancelando ? <Aviso mensaje={envio.error} /> : null}
            {quedan.length > 0 ? (
              <Boton
                testID="confirmar-visita"
                titulo="Confirmar la visita"
                tituloCargando="Confirmando…"
                cargando={envio.enviando && !cancelando}
                onPress={() => {
                  if (!horario) return envio.setError('Escoge uno de los horarios.');
                  void envio.enviar(async () => anotar(await escogerHorario(charla.id, visita.id, horario)));
                }}
              />
            ) : null}
            <NingunoSirve
              titulo={quedan.length === 0 ? 'Pedir otros horarios' : 'Ninguno me sirve'}
              principal={quedan.length === 0}
              ocupado={envio.enviando}
              onPress={() => void envio.enviar(async () => anotar(await ningunoSirve(charla.id, visita.id)), { alExito: volver })}
            />
          </>
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      <View accessibilityRole="radiogroup" accessibilityLabel="¿Cuándo quieres ir?">
        {visita.horarios.map((h) => {
          const paso = yaPaso(h, ahora);
          return (
            <OpcionConCirculo
              key={h}
              testID={`horario-${h}`}
              titulo={diaCompleto(diaDe(h))}
              detalle={`${horaDe(h)}${paso ? '. Ya pasó' : ''}`}
              elegida={h === horario}
              deshabilitada={paso || !sePuede}
              onElegir={() => {
                envio.setError(null);
                setElegido(h);
              }}
            />
          );
        })}
      </View>
      <AvisoV6 dibujo="pin" titulo="La dirección te llega al confirmar" texto={`También ves quién te recibe. Le avisamos a ${otra}.`} />
      <NoPagues />
      <Enlace testID="cancelar-visita" titulo="Ya no quiero visitarlo" onPress={() => setCancelando(true)} />
      {cancelando ? (
        <CancelarVisita rol="inquilino" charla={charla} otra={otra} envio={envio} onCerrar={() => setCancelando(false)} />
      ) : null}
    </Pantalla>
  );
}

function NingunoSirve({ titulo, principal, ocupado, onPress }: { titulo: string; principal: boolean; ocupado: boolean; onPress: () => void }) {
  return principal ? (
    <Boton testID="ninguno-sirve" titulo={titulo} tituloCargando="Enviando…" cargando={ocupado} onPress={onPress} />
  ) : (
    <Enlace testID="ninguno-sirve" titulo={titulo} deshabilitado={ocupado} onPress={onPress} />
  );
}

function Confirmada({
  charla,
  visita,
  escogido,
  ahora,
  volver,
  envio,
}: Props & { visita: VisitaBusca; escogido: string; ahora: number; envio: Envio }) {
  const casillas = useCasillas(visita.id);
  const [cancelando, setCancelando] = useState(false);
  const [noAbrio, setNoAbrio] = useState<string | null>(null);
  const { lugar } = visita;
  const paso = yaPaso(escogido, ahora);
  const dia = diaDe(escogido);
  const hoy = dia === hoyBogota(new Date(ahora));
  const otra = enFrase(conQuien(charla).nombre, 'inquilino');
  const mirar = cosasPorMirar(charla.anuncio.tipo);
  const abrir = (como: () => Promise<unknown>, mensaje: string) => {
    setNoAbrio(null);
    como().catch(() => setNoAbrio(mensaje));
  };
  return (
    <Pantalla
      testID="visita-confirmada"
      cabecera={
        <CabeceraMomento
          tema="menta"
          dibujo="calendario_ok"
          titulo={paso ? `La visita era el ${diaCorto(dia)}` : hoy ? 'Vas hoy' : `Vas el ${diaCorto(dia)}`}
          bajada={`A las ${horaDe(escogido)}${lugar?.recibe ? ` Te recibe ${lugar.recibe}` : ''}`}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      {envio.error && !cancelando ? <Aviso mensaje={envio.error} /> : null}
      {lugar ? (
        <Grupo testID="la-direccion">
          <Seccion>La dirección</Seccion>
          <AvisoV6 dibujo="pin" titulo={lugar.direccion} texto={`${lugar.nombre}, ${lugar.ciudad}`} />
          <BotonDoble
            mitades={[
              {
                titulo: 'Cómo llegar',
                icono: 'ubicacion',
                accessibilityLabel: 'Cómo llegar, en la app de mapas',
                onPress: () => abrir(() => abrirMapas(lugar), 'No encontramos una app de mapas en tu teléfono.'),
              },
              {
                titulo: 'Agendar',
                icono: 'agendar',
                accessibilityLabel: 'Abrir el calendario en ese día',
                onPress: () => abrir(() => abrirCalendario(escogido), `No pudimos abrir tu calendario. Anótala para el ${cuandoEs(escogido)}.`),
              },
            ]}
          />
          {noAbrio ? <Aviso mensaje={noAbrio} /> : null}
        </Grupo>
      ) : null}
      <NoPagues />
      {mirar.length > 0 ? (
        <Grupo testID="mira-esto">
          <Seccion>Mira esto cuando estés allá</Seccion>
          <View>
            {mirar.map(({ clave, texto }) => (
              <Casilla
                key={clave}
                testID={`mirar-${clave}`}
                titulo={texto}
                valor={casillas.marcada(clave)}
                onCambiar={(puesta) => casillas.cambiar(clave, puesta)}
              />
            ))}
          </View>
        </Grupo>
      ) : null}
      {paso ? (
        <Cuerpo>{`¿Qué te pareció? Cuéntale a ${otra} en el chat.`}</Cuerpo>
      ) : (
        <Enlace testID="cancelar-visita" titulo="No puedo ir" onPress={() => setCancelando(true)} />
      )}
      {cancelando ? (
        <CancelarVisita rol="inquilino" charla={charla} otra={otra} envio={envio} onCerrar={() => setCancelando(false)} />
      ) : null}
    </Pantalla>
  );
}
