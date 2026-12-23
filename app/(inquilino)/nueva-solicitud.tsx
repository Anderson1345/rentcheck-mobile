import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import type { ContratoInquilinoResumen } from '@/api/inquilino';
import type { UrgenciaSolicitud } from '@/api/mantenimiento';
import { type Entrega, leerEntrega, marcarUso, soltarEntrega } from '@/asistente/memoria';
import { Aviso } from '@/componentes/Aviso';
import { AvisoEmergencia } from '@/componentes/v5/AvisoEmergencia';
import { Boton } from '@/componentes/v5/Boton';
import { FilaEleccion, Punto } from '@/componentes/v5/formulario/Controles';
import { estilosInquilino } from '@/componentes/v5/inquilino/estilos';
import { PantallaV5, useVolver } from '@/componentes/v5/PantallaV5';
import { Titular } from '@/componentes/v5/Titular';
import { urgenciaArreglo } from '@/componentes/v5/arreglos/textos';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { SelectorAdjunto } from '@/componentes/mantenimiento/SelectorAdjunto';
import { descripcionContrato } from '@/inquilino/seleccion';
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
import { fuentes, v5 } from '@/tema';
import type { AdjuntoElegido } from '@/utilidades/adjuntoSolicitud';

const TITULO = 'Nueva solicitud';
const RESPALDO = '/solicitudes';

type Preparada = Extract<Entrega, { tipo: 'ARREGLO' }>;

// Pantalla de pila propia (necesita todo el ancho y el teclado; dos grupos de rutas no pueden
// compartir URL). La unidad sale del contrato seleccionado (`unidad.id`): nunca se le pide a la
// persona. Sin confirmación previa: no es una acción de dinero ni legal. R4-A: etiquetas fuera de la
// caja y "Enviar solicitud" (con el progreso y "Cancelar envío") en la barra fija.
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

  let cuerpo;
  if (lista.data === undefined) {
    cuerpo = lista.isPending ? (
      <EsqueletoCarga filas={3} />
    ) : (
      <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
    );
  } else if (contrato === null && preparada) {
    cuerpo = (
      <EstadoMensaje
        titulo="No encontramos ese contrato"
        mensaje="El contrato de esta solicitud ya no está en tu cuenta. No se envió nada."
      >
        <Boton titulo="Volver al asistente" onPress={volver} />
      </EstadoMensaje>
    );
  } else if (contrato === null) {
    cuerpo = (
      <EstadoMensaje
        titulo="Aún no tienes contratos"
        mensaje="Agrega tu contrato con el código que te dio tu arrendador para pedir arreglos."
      >
        <Boton titulo="Volver a Solicitudes" onPress={volver} />
      </EstadoMensaje>
    );
  } else if (!puedeCrearSolicitud(contrato.estado)) {
    // El servidor respondería 409 CONTRATO_NO_ACTIVO: ni se abre el formulario.
    cuerpo = (
      <EstadoMensaje
        titulo="No puedes crear solicitudes"
        mensaje={textoSinCrear(contrato.estado) ?? undefined}
      >
        <Boton titulo="Volver a Solicitudes" onPress={volver} />
      </EstadoMensaje>
    );
  } else {
    return <Formulario contrato={contrato} preparada={preparada} onListo={volver} />;
  }

  return (
    <PantallaV5 titulo={TITULO} respaldo={RESPALDO}>
      {cuerpo}
    </PantallaV5>
  );
}

function Formulario({
  contrato,
  preparada,
  onListo,
}: {
  contrato: ContratoInquilinoResumen;
  preparada: Preparada | null;
  onListo: () => void;
}) {
  const envio = useCrearSolicitud(contrato.id);
  const [descripcion, setDescripcion] = useState(preparada?.descripcion ?? '');
  const [urgencia, setUrgencia] = useState<UrgenciaSolicitud>(
    preparada?.urgencia ?? URGENCIA_POR_DEFECTO,
  );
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
      <PantallaV5
        titulo={TITULO}
        respaldo={RESPALDO}
        pie={
          <Boton
            titulo={preparada ? 'Volver al asistente' : 'Volver a Solicitudes'}
            onPress={onListo}
          />
        }
      >
        <Aviso tono="exito" mensaje="Solicitud enviada · sin iniciar" />
      </PantallaV5>
    );
  }

  // El botón principal queda fijo abajo (maqueta Formulario); el error, el progreso y "Cancelar envío"
  // van con él.
  const accionFija = (
    <>
      {envio.cancelado ? <Aviso tono="informacion" mensaje="Envío cancelado." /> : null}
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {enviando && envio.progreso !== null ? <Progreso fraccion={envio.progreso} /> : null}
      <Boton
        titulo="Enviar solicitud"
        tituloCargando="Enviando…"
        cargando={enviando}
        deshabilitado={'error' in validacion}
        variante="ambar"
        onPress={enviar}
      />
      {enviando ? (
        <Boton
          titulo="Cancelar envío"
          variante="linea"

          onPress={envio.cancelar}
        />
      ) : null}
    </>
  );

  return (
    <PantallaV5
      titulo={TITULO}
      ceja={descripcionContrato(contrato)}
      respaldo={RESPALDO}
      pie={accionFija}
    >
      <View style={estilos.campo}>
        <Titular nivel="seccion">¿Qué necesita arreglo?</Titular>
        <TextInput
          accessibilityLabel="Descripción"
          value={descripcion}
          onChangeText={setDescripcion}
          editable={!enviando}
          multiline
          textAlignVertical="top"
          placeholder="Cuéntale a tu arrendador qué pasa y dónde."
          placeholderTextColor={v5.colores.texto}
          cursorColor={v5.colores.tinta}
          selectionColor={v5.colores.ambar}
          style={[estilos.entrada, errorDescripcion ? estilos.conError : null]}
        />
        <Text style={errorDescripcion ? estilosInquilino.alerta : estilosInquilino.nota}>
          {errorDescripcion ?? `${descripcion.trim().length} / ${MAXIMO_DESCRIPCION}`}
        </Text>
      </View>

      <View style={estilos.campo}>
        <Titular nivel="seccion">Urgencia</Titular>
        <View accessibilityRole="radiogroup" accessibilityLabel="Urgencia">
          {OPCIONES_URGENCIA.map(({ valor }) => (
            <FilaEleccion
              key={valor}
              elegida={urgencia === valor}
              deshabilitada={enviando}
              accessibilityLabel={urgenciaArreglo[valor]}
              onElegir={() => setUrgencia(valor)}
            >
              <Text style={[estilosInquilino.fuerte, estilos.opcion]}>
                {urgenciaArreglo[valor]}
              </Text>
              <Punto elegido={urgencia === valor} />
            </FilaEleccion>
          ))}
        </View>
        {urgencia === 'ALTO' ? <AvisoEmergencia /> : null}
        {ayudaUrgencia ? <Text style={estilosInquilino.nota}>{ayudaUrgencia}</Text> : null}
      </View>

      <View style={estilos.campo}>
        <Titular nivel="seccion">Adjunto (opcional)</Titular>
        <Text style={estilosInquilino.nota}>
          Una foto o un video MP4 de hasta 20 MB. Los videos cortos suben más rápido.
        </Text>
        <SelectorAdjunto valor={adjunto} onCambio={setAdjunto} deshabilitado={enviando} />
      </View>
    </PantallaV5>
  );
}

function Progreso({ fraccion }: { fraccion: number }) {
  const porcentaje = Math.round(Math.min(1, Math.max(0, fraccion)) * 100);
  return (
    <View style={estilos.campo}>
      <Text style={estilosInquilino.nota}>{`Subiendo… ${porcentaje} %`}</Text>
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
  campo: { gap: 10 },
  opcion: { flex: 1 },
  entrada: {
    minHeight: 120,
    padding: 14,
    borderWidth: 1,
    borderColor: v5.colores.campoBorde,
    borderRadius: 14,
    backgroundColor: v5.colores.campoFondo,
    fontFamily: fuentes.media,
    fontSize: 16,
    lineHeight: 23,
    color: v5.colores.tinta,
  },
  conError: { borderWidth: 2, borderColor: v5.colores.ladrilloTexto },
  pista: {
    height: 8,
    borderRadius: 4,
    backgroundColor: v5.colores.divisor,
    overflow: 'hidden',
  },
  barra: { height: 8, borderRadius: 4, backgroundColor: v5.colores.tinta },
});
