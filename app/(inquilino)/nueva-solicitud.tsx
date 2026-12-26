import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ContratoInquilinoResumen } from '@/api/inquilino';
import type { UrgenciaSolicitud } from '@/api/mantenimiento';
import { type Entrega, leerEntrega, marcarUso, soltarEntrega } from '@/asistente/memoria';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { SelectorAdjunto } from '@/componentes/mantenimiento/SelectorAdjunto';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoEmergencia } from '@/componentes/v6/AvisoEmergencia';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import type { NombreDibujo } from '@/componentes/v6/dibujos';
import { Celda, Cuadricula } from '@/componentes/v6/Listas';
import { Opciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import {
  MAXIMO_DESCRIPCION,
  OPCIONES_URGENCIA,
  puedeCrearSolicitud,
  textoSinCrear,
  URGENCIA_POR_DEFECTO,
  validarDescripcion,
} from '@/mantenimiento/reglas';
import { useCrearSolicitud } from '@/mantenimiento/useCrearSolicitud';
import { v6 } from '@/tema';
import type { AdjuntoElegido } from '@/utilidades/adjuntoSolicitud';

const TITULO = '¿Qué se dañó?';
const RESPALDO = '/solicitudes';

type Preparada = Extract<Entrega, { tipo: 'ARREGLO' }>;

/** Qué se dañó: solo ayuda a contarlo con un ejemplo. No se guarda ni se envía (el servidor no lo recibe). */
const TIPOS: readonly { titulo: string; dibujo: NombreDibujo; ejemplo: string }[] = [
  { titulo: 'Agua', dibujo: 'grifo', ejemplo: 'El grifo de la cocina gotea.' },
  { titulo: 'Luz', dibujo: 'bombillo', ejemplo: 'No prende la luz de la sala.' },
  { titulo: 'Gas', dibujo: 'calentador', ejemplo: 'El calentador no prende.' },
  { titulo: 'Puertas', dibujo: 'puerta', ejemplo: 'La puerta del baño no cierra.' },
  { titulo: 'Paredes', dibujo: 'rodillo', ejemplo: 'Hay humedad en la pared del cuarto.' },
  { titulo: 'Otra cosa', dibujo: 'herramientas', ejemplo: 'Cuenta qué pasa y dónde.' },
];

const URGENCIAS: Record<UrgenciaSolicitud, { etiqueta: string; detalle: string }> = {
  BAJO: { etiqueta: 'Puede', detalle: 'esperar' },
  MEDIO: { etiqueta: 'Pronto', detalle: 'esta semana' },
  ALTO: { etiqueta: 'Urgente', detalle: 'hoy' },
};

// Pedir un arreglo (v6, pantalla 85), en una pantalla de pila propia. La unidad sale del contrato seleccionado
// (`unidad.id`): nunca se le pide a la persona. Sin confirmación previa: no es una acción de dinero ni legal.
export default function NuevaSolicitud() {
  const volver = useVolver(RESPALDO);
  const { lista, contrato: seleccionado } = useContratoSeleccionado();
  const { desde } = useLocalSearchParams<{ desde?: string }>();
  // Lo que preparó el asistente llega por la memoria (nunca en la URL) y se suelta al recibirlo.
  const [preparada] = useState(() => (desde === 'asistente' ? leerEntrega('ARREGLO') : null));
  useEffect(soltarEntrega, []);
  // La solicitud va al contrato que se dijo en el chat, sin cambiar el que está elegido en la app.
  const contrato = preparada
    ? (lista.data?.find((c) => c.id === preparada.contratoId) ?? null)
    : seleccionado;

  if (contrato !== null && puedeCrearSolicitud(contrato.estado)) {
    return <Formulario contrato={contrato} preparada={preparada} onVolver={volver} />;
  }
  let cuerpo;
  if (lista.data === undefined) {
    cuerpo = lista.isPending ? (
      <Esqueleto filas={3} />
    ) : (
      <ErrorConReintento que="tus contratos" error={lista.error} onReintentar={() => void lista.refetch()} />
    );
  } else {
    const [titulo, detalle] =
      contrato !== null
        ? // El servidor respondería 409 CONTRATO_NO_ACTIVO: ni se abre el formulario.
          ['No puedes pedir arreglos', textoSinCrear(contrato.estado) ?? undefined]
        : preparada
          ? [
              'No encontramos ese contrato',
              'El contrato de este arreglo ya no está en tu cuenta. No se envió nada.',
            ]
          : [
              'Aún no tienes contratos',
              'Agrega tu contrato con el código que te dio tu arrendador para pedir arreglos.',
            ];
    cuerpo = (
      <Grupo>
        <EstadoVacio dibujo="herramientas" titulo={titulo ?? ''} detalle={detalle} />
        <Boton
          titulo={preparada ? 'Volver al asistente' : 'Volver a Arreglos'}
          onPress={volver}
        />
      </Grupo>
    );
  }
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>{cuerpo}</Pantalla>
  );
}

function Formulario({
  contrato,
  preparada,
  onVolver,
}: {
  contrato: ContratoInquilinoResumen;
  preparada: Preparada | null;
  onVolver: () => void;
}) {
  const envio = useCrearSolicitud(contrato.id);
  const [descripcion, setDescripcion] = useState(preparada?.descripcion ?? '');
  const [urgencia, setUrgencia] = useState<UrgenciaSolicitud>(
    preparada?.urgencia ?? URGENCIA_POR_DEFECTO,
  );
  const [tipo, setTipo] = useState<string | null>(null);
  const [adjunto, setAdjunto] = useState<AdjuntoElegido | null>(null);

  const enviada = envio.fase === 'exito';
  useEffect(() => {
    if (enviada && preparada) marcarUso(preparada.clave, { tipo: 'SOLICITUD_ENVIADA' });
  }, [enviada, preparada]);

  const validacion = validarDescripcion(descripcion);
  const enviando = envio.fase === 'enviando';
  const ayudaUrgencia = OPCIONES_URGENCIA.find((o) => o.valor === urgencia)?.ayuda;
  // Solo se avisa del tope: vacío no es un error mientras la persona aún escribe.
  const errorDescripcion =
    'error' in validacion && descripcion.trim() !== '' ? validacion.error : undefined;

  function enviar() {
    if ('error' in validacion) return;
    void envio.enviar({
      unidadId: contrato.unidad.id,
      descripcion: validacion.valor,
      urgencia,
      adjunto,
    });
  }

  if (enviada) {
    return (
      <ResultadoAccion
        dibujo="sobre"
        titulo="Listo, ya lo pediste"
        acciones={
          <Boton
            titulo={preparada ? 'Volver al asistente' : 'Volver a Arreglos'}
            onPress={onVolver}
          />
        }
      >
        <LineaResultado>Tu arrendador ya puede verlo. Te avisamos cuando empiece.</LineaResultado>
      </ResultadoAccion>
    );
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={TITULO}
          bajada={`${contrato.unidad.nombre}, ${contrato.inmueble.direccion}`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {envio.cancelado ? <Aviso tono="informacion" mensaje="Envío cancelado." /> : null}
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          {enviando && envio.progreso !== null ? <Progreso fraccion={envio.progreso} /> : null}
          <Boton
            titulo="Enviar"
            tituloCargando="Enviando…"
            cargando={enviando}
            deshabilitado={'error' in validacion}
            onPress={enviar}
          />
          {enviando ? (
            <Boton titulo="Cancelar envío" variante="secundario" onPress={envio.cancelar} />
          ) : null}
        </>
      }
    >
      {preparada ? null : (
        <Cuadricula columnas={3}>
          {TIPOS.map((t) => (
            <Celda
              key={t.titulo}
              titulo={t.titulo}
              dibujo={t.dibujo}
              fondo={v6.colores.durazno}
              elegida={tipo === t.titulo}
              deshabilitada={enviando}
              onPress={() => setTipo(t.titulo)}
            />
          ))}
        </Cuadricula>
      )}
      {tipo === 'Gas' && urgencia !== 'ALTO' ? <AvisoEmergencia /> : null}
      <CampoTexto
        etiqueta="Cuéntale a tu arrendador"
        valor={descripcion}
        onCambio={setDescripcion}
        editable={!enviando}
        multiline
        keyboardType="default"
        autoCapitalize="sentences"
        placeholder={TIPOS.find((t) => t.titulo === tipo)?.ejemplo ?? 'Qué pasa y dónde.'}
        error={errorDescripcion}
        ayuda={`${descripcion.trim().length} / ${MAXIMO_DESCRIPCION}`}
      />

      <Grupo>
        <Seccion>¿Qué tan rápido?</Seccion>
        <Opciones
          testID="urgencia"
          accessibilityLabel="Qué tan rápido"
          columnas={3}
          opciones={OPCIONES_URGENCIA.map(({ valor }) => ({ clave: valor, ...URGENCIAS[valor] }))}
          elegida={urgencia}
          onElegir={(valor) => {
            if (!enviando) setUrgencia(valor);
          }}
        />
        {ayudaUrgencia ? <Apoyo>{ayudaUrgencia}</Apoyo> : null}
        {urgencia === 'ALTO' ? <AvisoEmergencia /> : null}
      </Grupo>

      <Grupo>
        <Seccion>Muéstrale (opcional)</Seccion>
        <Apoyo>Una foto o un video de hasta 20 MB. Los videos cortos suben más rápido.</Apoyo>
        <SelectorAdjunto valor={adjunto} onCambio={setAdjunto} deshabilitado={enviando} />
      </Grupo>
    </Pantalla>
  );
}

function Progreso({ fraccion }: { fraccion: number }) {
  const porcentaje = Math.round(Math.min(1, Math.max(0, fraccion)) * 100);
  return (
    <View style={estilos.progreso}>
      <Apoyo>{`Subiendo… ${porcentaje} %`}</Apoyo>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: porcentaje }}
        style={estilos.pista}
      >
        <View style={[estilos.barra, { width: `${porcentaje}%` }]} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  progreso: { gap: 8 },
  pista: { height: 8, borderRadius: 4, backgroundColor: v6.colores.gris, overflow: 'hidden' },
  barra: { height: 8, borderRadius: 4, backgroundColor: v6.colores.tinta },
});
