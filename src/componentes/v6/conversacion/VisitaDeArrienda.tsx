import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import { type ConversacionArrienda, noVino, type VisitaArrienda } from '../../../api/conversaciones';
import { useAnotarCharla } from '../../../consultas/charla';
import { useEnvio } from '../../../consultas/useEnvio';
import { cuandoEs, diaCompleto, diaCorto, diaDe, horaDe, yaPaso } from '../../../conversacion/horas';
import { conQuien, enFrase, porQueNoSeEscribe, textoChoque, visitaEnPalabras } from '../../../conversacion/textos';
import { conMayuscula } from '../../../pagos/presentacion';
import { rutaCharla } from '../../../portal/rutas';
import { hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { HojaInferior } from '../HojaInferior';
import { Dato, Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { CancelarVisita } from './CancelarVisita';
import { ConCharla } from './ConCharla';
import { rutaDelContrato } from './LoQueToca';
import { useAhora } from './useAhora';
import { VisitaSinMas } from './VisitaSinMas';

/** La visita de quien arrienda: qué falta que responda la otra persona y qué sigue después de la hora. */
export function VisitaDeArrienda() {
  return (
    <ConCharla rol="arrendador" titulo="La visita">
      {({ cabeza }, volver) => <LaVisita charla={cabeza} volver={volver} />}
    </ConCharla>
  );
}

interface Props {
  charla: ConversacionArrienda;
  volver: () => void;
}

function LaVisita({ charla, volver }: Props) {
  const router = useRouter();
  const ahora = useAhora();
  // Aquí y no en la de abajo: si la visita cambió mientras tanto, lo que pasó se dice encima de la de ahora.
  const envio = useEnvio('arrendador');
  const { visita } = charla;
  const sePuede = porQueNoSeEscribe(charla, 'arrendador', false) === null;
  const proponer = () => router.push(rutaCharla('arrendador', charla.id, 'proponer'));
  if (visita?.estado === 'PROPUESTA' || (visita?.estado === 'CONFIRMADA' && visita.escogido)) {
    return (
      <EnPie
        key={visita.id}
        charla={charla}
        visita={visita}
        sePuede={sePuede}
        ahora={ahora}
        volver={volver}
        proponer={proponer}
        envio={envio}
      />
    );
  }
  return (
    <VisitaSinMas que={visitaEnPalabras(charla, 'arrendador', ahora)} error={envio.error} volver={volver}>
      {sePuede && !charla.contrato ? (
        <Boton titulo={visita ? 'Proponer otros horarios' : 'Proponer una visita'} icono="agendar" onPress={proponer} />
      ) : null}
    </VisitaSinMas>
  );
}

interface PropsEnPie extends Props {
  visita: VisitaArrienda;
  sePuede: boolean;
  ahora: number;
  proponer: () => void;
  envio: ReturnType<typeof useEnvio>;
}

function EnPie({ charla, visita, sePuede, ahora, volver, proponer, envio }: PropsEnPie) {
  const router = useRouter();
  const [hoja, setHoja] = useState<'cancelar' | 'no-vino' | null>(null);
  const { nombre } = conQuien(charla);
  const otra = enFrase(nombre, 'arrendador');
  const quien = conMayuscula(otra);
  const { escogido } = visita;
  const paso = escogido !== null && yaPaso(escogido, ahora);
  const choque = textoChoque(visita.con_otra_visita);
  const contrato: Href = rutaDelContrato(charla) ?? rutaCharla('arrendador', charla.id, 'contrato');
  const dia = escogido ? diaDe(escogido) : null;
  const titulo = !dia
    ? `Falta que ${otra} escoja`
    : paso
      ? `${quien} iba el ${diaCorto(dia)}`
      : dia === hoyBogota(new Date(ahora))
        ? `${quien} va hoy`
        : `${quien} va el ${diaCorto(dia)}`;
  return (
    <Pantalla
      testID="visita-en-pie"
      cabecera={
        <CabeceraMomento
          tema={dia ? 'menta' : 'azulSuave'}
          dibujo={dia ? 'calendario_ok' : 'calendario'}
          titulo={titulo}
          bajada={escogido ? `A las ${horaDe(escogido)} ${paso ? 'Ya tenía' : 'Ya tiene'} la dirección` : 'Te avisamos apenas responda'}
          onVolver={volver}
        />
      }
      pie={
        envio.error || (sePuede && !paso) ? (
          <>
            {envio.error && !hoja ? <Aviso mensaje={envio.error} /> : null}
            {sePuede && !paso ? (
              <Boton
                testID="cambiar-hora"
                variante="secundario"
                icono="agendar"
                titulo={escogido ? 'Cambiar la hora' : 'Cambiar los horarios'}
                onPress={proponer}
              />
            ) : null}
          </>
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      {choque ? <Aviso tono="advertencia" mensaje={choque} /> : null}
      {escogido ? (
        <Grupo testID="despues">
          <Seccion>Después de la visita</Seccion>
          <Fila
            testID="arrendarle"
            dibujo="contrato"
            titulo={charla.contrato ? 'Ver el contrato' : `Arrendarle a ${otra}`}
            detalle={charla.contrato ? undefined : 'El contrato va casi lleno'}
            onPress={() => router.push(contrato)}
          />
          <Fila testID="seguir-hablando" dibujo="celular" titulo="Seguir hablando" onPress={volver} />
          {paso ? <Fila testID="no-vino" dibujo="calendario_x" titulo="No vino" onPress={() => setHoja('no-vino')} /> : null}
        </Grupo>
      ) : (
        <Grupo>
          <Seccion>Los horarios que propusiste</Seccion>
          {visita.horarios.map((h) => (
            <Dato key={h} nombre={diaCompleto(diaDe(h))} valor={`${horaDe(h)}${yaPaso(h, ahora) ? ', ya pasó' : ''}`} />
          ))}
        </Grupo>
      )}
      {visita.recibe ? <Dato nombre="Quién recibe" valor={visita.recibe} /> : null}
      {charla.contrato ? null : <Apoyo>El anuncio sigue visible hasta que haya contrato.</Apoyo>}
      {paso ? null : <Enlace testID="cancelar-visita" titulo="Cancelar la visita" onPress={() => setHoja('cancelar')} />}
      {hoja === 'cancelar' ? (
        <CancelarVisita rol="arrendador" charla={charla} otra={otra} envio={envio} onCerrar={() => setHoja(null)} />
      ) : null}
      {hoja === 'no-vino' && escogido ? (
        <NoVino charla={charla} visitaId={visita.id} quien={quien} cuando={cuandoEs(escogido)} envio={envio} onCerrar={() => setHoja(null)} />
      ) : null}
    </Pantalla>
  );
}

/** Solo anota que no hubo visita: no le llega nada a la otra persona. */
function NoVino({
  charla,
  visitaId,
  quien,
  cuando,
  envio,
  onCerrar,
}: {
  charla: ConversacionArrienda;
  visitaId: string;
  quien: string;
  cuando: string;
  envio: ReturnType<typeof useEnvio>;
  onCerrar: () => void;
}) {
  const anotar = useAnotarCharla('arrendador', charla.id);
  return (
    <HojaInferior visible onCerrar={onCerrar} accessibilityLabel="No vino" testID="hoja-no-vino">
      <Grupo>
        <Seccion>{`¿${quien} no vino?`}</Seccion>
        <Cuerpo>{`Queda anotado que no hubo visita el ${cuando}. Después puedes proponer otra.`}</Cuerpo>
        {envio.error ? <Aviso mensaje={envio.error} /> : null}
        <Boton
          testID="confirmar-no-vino"
          titulo="No vino"
          tituloCargando="Guardando…"
          cargando={envio.enviando}
          onPress={() => void envio.enviar(async () => anotar(await noVino(charla.id, visitaId)), { alExito: onCerrar })}
        />
        <Boton variante="secundario" titulo="Dejarlo así" deshabilitado={envio.enviando} onPress={onCerrar} />
      </Grupo>
    </HojaInferior>
  );
}
