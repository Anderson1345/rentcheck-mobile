// El paz y salvo completo (v6, pantalla 42): antes de crearlo se ve qué dice con respaldo, qué dice quien arrienda y
// qué queda sin comprobar. Los renglones los escribe el servidor.
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoDetalle } from '../../../api/contratos';
import type { GruposPazYSalvo, VistaPreviaPazYSalvo } from '../../../api/recibos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useEmitirPazYSalvo, useVistaPreviaPazYSalvo } from '../../../consultas/recibos';
import { mensajePazYSalvoNoProcede } from '../../../pagos/pazYSalvo';
import { primerNombre } from '../../../pagos/presentacion';
import { v6 } from '../../../tema';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { useVolver } from '../../navegacion/useVolver';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Contador } from '../Contador';
import { PieDecision } from '../contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { AvisoV6 } from '../Listas';
import { OpcionConCirculo } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

const MINIMO = 3;
const MAXIMO = 1000;

const esPrevia = (x: unknown): x is VistaPreviaPazYSalvo => {
  const grupos = (x as Partial<VistaPreviaPazYSalvo> | undefined)?.grupos;
  return Array.isArray(grupos?.con_respaldo) && Array.isArray(grupos?.sin_comprobar);
};

export function PazCompleto({ contrato: c }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const lista = { pathname: '/contrato/[id]/paz-y-salvo', params: { id: c.id } } as const;
  const volver = useVolver(lista);
  const consulta = useVistaPreviaPazYSalvo(c.id);
  useRefrescarAlEnfocar(consulta);
  const emision = useEmitirPazYSalvo(c.id);
  const [lugar, setLugar] = useState('');
  const [llaves, setLlaves] = useState<boolean | null>(null);
  /** Cuántos juegos: sale puesto el de la última devolución que se envió. `undefined`: no lo ha tocado. */
  const [juegos, setJuegos] = useState<number | undefined>(undefined);
  const [marcada, setMarcada] = useState(false);
  const previa = esPrevia(consulta.data) ? consulta.data : undefined;
  const propuestos = previa?.juegos_de_llaves_propuestos ?? null;
  const cuantos = juegos ?? (propuestos && propuestos > 0 ? propuestos : 1);
  const nombre = primerNombre(c.inquilino.nombre);
  const ocupado = emision.fase === 'enviando' || emision.fase === 'verificando';
  const completo = lugar.trim().length >= MINIMO && llaves !== null;

  if (emision.emitido) {
    return (
      <ResultadoAccion
        dibujo="medalla"
        titulo={
          emision.emitido.nuevo
            ? `Paz y salvo ${emision.emitido.etiqueta} creado`
            : `Ya tenías el ${emision.emitido.etiqueta}, que dice lo mismo`
        }
        acciones={<Boton titulo="Ver y enviar" onPress={() => router.replace(lista)} />}
      >
        <LineaResultado>Todavía no se lo has enviado a nadie.</LineaResultado>
      </ResultadoAccion>
    );
  }

  async function crear() {
    if (!completo || !marcada || ocupado) return;
    await emision.emitir({
      alcance: 'COMPLETO',
      estado_del_lugar: lugar.trim(),
      llaves_devueltas: llaves,
      ...(llaves ? { juegos_de_llaves: cuantos } : {}),
    });
    // Si no se creó, lo que diría pudo cambiar: se vuelve a mostrar antes de confirmar otra vez.
    setMarcada(false);
    void consulta.refetch();
  }

  let pie = null;
  if (previa?.procede) {
    pie =
      emision.fase === 'incierto' ? (
        <Boton titulo="Verificar" onPress={() => void emision.verificar()} />
      ) : (
        <PieDecision
          titulo="Crear paz y salvo"
          detalle={completo ? 'Queda con la fecha de hoy' : 'Falta lo que dices tú'}
          variante="rojo"
          marcada={marcada}
          onMarcar={setMarcada}
          enviando={ocupado}
          bloqueado={!completo || consulta.isFetching}
          onConfirmar={() => void crear()}
        />
      );
  }

  return (
    <Pantalla
      testID="paz-completo"
      cabecera={
        <CabeceraMomento
          tema={previa ? (previa.procede ? 'menta' : 'rojoSuave') : 'cielo'}
          titulo={previa && !previa.procede ? 'Todavía no se puede' : 'Paz y salvo completo'}
          bajada={
            previa?.procede ? 'Esto es lo que va a decir el papel' : `${nombre}, ${c.unidad.nombre}`
          }
          dibujo="medalla"
          onVolver={volver}
        />
      }
      pie={pie}
    >
      <AvisoSinConexion hayDatos={previa !== undefined} />
      {previa === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={5} />
        ) : (
          <ErrorConReintento que="el paz y salvo" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <>
          {previa.procede ? null : <NoProcede contratoId={c.id} previa={previa} />}
          <Renglones
            testID="con-respaldo"
            titulo="Con respaldo en RentCheck"
            color={v6.colores.verde}
            renglones={previa.grupos.con_respaldo}
          />
          {previa.procede ? (
            <Grupo testID="lo-dices-tu">
              <Seccion color={v6.colores.azul}>Lo dices tú</Seccion>
              <CampoTexto
                etiqueta="¿Cómo recibiste el lugar?"
                placeholder="Limpio, pintado y sin daños"
                valor={lugar}
                onCambio={setLugar}
                keyboardType="default"
                autoCapitalize="sentences"
                maxLength={MAXIMO}
                multiline
              />
              <Apoyo>Queda en el papel tal como lo escribas.</Apoyo>
              <OpcionConCirculo
                testID="llaves-si"
                titulo="Me devolvió las llaves"
                elegida={llaves === true}
                onElegir={() => setLlaves(true)}
              />
              {llaves ? (
                <Contador
                  testID="juegos-de-llaves"
                  nombre="Juegos de llaves"
                  detalle={
                    propuestos && cuantos === propuestos ? 'Los que dice la devolución' : undefined
                  }
                  unidad="juegos"
                  valor={cuantos}
                  minimo={1}
                  maximo={50}
                  onCambiar={setJuegos}
                />
              ) : null}
              <OpcionConCirculo
                testID="llaves-no"
                titulo="Todavía no me ha devuelto las llaves"
                elegida={llaves === false}
                onElegir={() => setLlaves(false)}
              />
            </Grupo>
          ) : null}
          <Renglones
            testID="sin-comprobar"
            titulo="Sin comprobar"
            renglones={previa.grupos.sin_comprobar}
          />
          <AvisoV6
            dibujo="escudo"
            titulo="No promete lo que no sabemos"
            texto="Quien lo lea ve de dónde sale cada cosa."
          />
        </>
      )}
      {emision.error ? (
        <Grupo>
          <Aviso mensaje={emision.error.mensaje} />
          {emision.error.motivo === null ? (
            <Boton
              testID="ver-los-que-hay"
              variante="secundario"
              titulo="Ver los que ya hay"
              onPress={() => router.push(lista)}
            />
          ) : null}
        </Grupo>
      ) : null}
    </Pantalla>
  );
}

function Renglones({
  testID,
  titulo,
  color,
  renglones,
}: {
  testID: string;
  titulo: string;
  color?: string;
  renglones: GruposPazYSalvo['con_respaldo'];
}) {
  if (renglones.length === 0) return null;
  return (
    <Grupo testID={testID}>
      <Seccion color={color}>{titulo}</Seccion>
      {renglones.map((r) => (
        <Cuerpo key={`${r.concepto}-${r.texto}`}>{r.texto}</Cuerpo>
      ))}
    </Grupo>
  );
}

/** Dónde se arregla cada motivo. Uno que la app no conozca se explica con la frase del servidor, sin botón. */
const SALIDA: Record<
  NonNullable<VistaPreviaPazYSalvo['motivo']>,
  { titulo: string; pantalla: 'estado-cuenta' | 'saldo' | 'al-dia' | 'pagos' | 'acuerdo' | 'otros-cobros' } | null
> = {
  ESTADO_CONTRATO: null,
  DEUDA_VENCIDA: { titulo: 'Ver lo que debe', pantalla: 'estado-cuenta' },
  PAGO_EN_REVISION: { titulo: 'Ir a revisar pagos', pantalla: 'pagos' },
  DESACUERDO_ABIERTO: { titulo: 'Ver qué falta aclarar', pantalla: 'al-dia' },
  SALDO_ANTERIOR_PENDIENTE: { titulo: 'Ver el saldo de antes', pantalla: 'saldo' },
  ACUERDO_VIGENTE: { titulo: 'Ver el acuerdo', pantalla: 'acuerdo' },
  OTROS_COBROS_PENDIENTES: { titulo: 'Ver lo que falta', pantalla: 'otros-cobros' },
  PARTES_SIN_DAR: { titulo: 'Ver los recibos', pantalla: 'al-dia' },
};

function NoProcede({ contratoId, previa }: { contratoId: string; previa: VistaPreviaPazYSalvo }) {
  return (
    <Grupo testID="no-procede">
      <Cuerpo>{previa.mensaje ?? mensajePazYSalvoNoProcede({ motivo: previa.motivo })}</Cuerpo>
      <IrAResolver contratoId={contratoId} motivo={previa.motivo} />
    </Grupo>
  );
}

/** Lleva a lo que no deja crear el paz y salvo, el de cánones o el completo. */
export function IrAResolver({
  contratoId,
  motivo,
  variante,
}: {
  contratoId: string;
  motivo: VistaPreviaPazYSalvo['motivo'];
  variante?: 'secundario';
}) {
  const router = useRouter();
  const salida = motivo ? SALIDA[motivo] : null;
  if (!salida) return null;
  return (
    <Boton
      testID="ir-a-resolver"
      variante={variante}
      titulo={salida.titulo}
      onPress={() =>
        router.push(
          (salida.pantalla === 'pagos'
            ? '/pagos-arrendador'
            : {
                pathname: `/contrato/[id]/${salida.pantalla}`,
                params: { id: contratoId },
              }) as unknown as Href,
        )
      }
    />
  );
}
