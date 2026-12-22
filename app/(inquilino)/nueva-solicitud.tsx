import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import type { ContratoInquilinoResumen } from '@/api/inquilino';
import type { UrgenciaSolicitud } from '@/api/mantenimiento';
import { Aviso } from '@/componentes/Aviso';
import {
  BotonInquilino as Boton,
  PantallaInquilino as PantallaPila,
  TextoInquilino as Texto,
} from '@/componentes/v2/inquilino/BaseInquilino';
import { AvisoEmergencia } from '@/componentes/v5/AvisoEmergencia';
import { Boton as BotonV5 } from '@/componentes/v5/Boton';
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
import { colores, espaciado, tintaAlfa, tipografia, v2 } from '@/tema';
import type { AdjuntoElegido } from '@/utilidades/adjuntoSolicitud';

// Pantalla de pila propia (necesita todo el ancho y el teclado; dos grupos de rutas no pueden
// compartir URL). La unidad sale del contrato seleccionado (`unidad.id`): nunca se le pide a la
// persona. Sin confirmación previa: no es una acción de dinero ni legal. R4-A: etiquetas fuera de la
// caja y "Enviar solicitud" (con el progreso y "Cancelar envío") en la barra fija.
export default function NuevaSolicitud() {
  const router = useRouter();
  const { lista, contrato } = useContratoSeleccionado();

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/solicitudes');
  }

  let cuerpo;
  if (lista.data === undefined) {
    cuerpo = lista.isPending ? (
      <EsqueletoCarga filas={3} />
    ) : (
      <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
    );
  } else if (contrato === null) {
    cuerpo = (
      <EstadoMensaje
        titulo="Aún no tienes contratos"
        mensaje="Agrega tu contrato con el código que te dio tu arrendador para pedir arreglos."
      >
        <Boton titulo="Volver a Solicitudes" variante="acento" ancho="completo" onPress={volver} />
      </EstadoMensaje>
    );
  } else if (!puedeCrearSolicitud(contrato.estado)) {
    // El servidor respondería 409 CONTRATO_NO_ACTIVO: ni se abre el formulario.
    cuerpo = (
      <EstadoMensaje
        titulo="No puedes crear solicitudes"
        mensaje={textoSinCrear(contrato.estado) ?? undefined}
      >
        <Boton titulo="Volver a Solicitudes" variante="acento" ancho="completo" onPress={volver} />
      </EstadoMensaje>
    );
  } else {
    return <Formulario contrato={contrato} onListo={volver} />;
  }

  return <PantallaPila>{cuerpo}</PantallaPila>;
}

function Formulario({
  contrato,
  onListo,
}: {
  contrato: ContratoInquilinoResumen;
  onListo: () => void;
}) {
  const envio = useCrearSolicitud(contrato.id);
  const [descripcion, setDescripcion] = useState('');
  const [urgencia, setUrgencia] = useState<UrgenciaSolicitud>(URGENCIA_POR_DEFECTO);
  const [adjunto, setAdjunto] = useState<AdjuntoElegido | null>(null);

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

  if (envio.fase === 'exito') {
    return (
      <PantallaPila>
        <View style={estilos.grupo}>
          <Aviso tono="exito" mensaje="Solicitud enviada · sin iniciar" />
          <Boton titulo="Volver a Solicitudes" ancho="completo" onPress={onListo} />
        </View>
      </PantallaPila>
    );
  }

  // El botón principal queda fijo abajo (maqueta Formulario); el error, el progreso y "Cancelar envío"
  // van con él.
  const accionFija = (
    <View style={estilos.campo}>
      {envio.cancelado ? <Aviso tono="informacion" mensaje="Envío cancelado." /> : null}
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {enviando && envio.progreso !== null ? <Progreso fraccion={envio.progreso} /> : null}
      <BotonV5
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
          variante="secundario"
          ancho="completo"
          onPress={envio.cancelar}
        />
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={estilos.pantalla}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <PantallaPila hoja accionFija={accionFija}>
        <View style={estilos.formulario}>
          <Titular>Nueva solicitud</Titular>
          <Texto variante="secundario">{descripcionContrato(contrato)}</Texto>

          <View style={estilos.campo}>
            <Texto variante="etiqueta" color={colores.textoFuerte}>
              ¿Qué necesita arreglo?
            </Texto>
            <TextInput
              accessibilityLabel="Descripción"
              value={descripcion}
              onChangeText={setDescripcion}
              editable={!enviando}
              multiline
              textAlignVertical="top"
              placeholder="Cuéntale a tu arrendador qué pasa y dónde."
              placeholderTextColor={colores.textoSecundario}
              cursorColor={colores.tintaCapa}
              selectionColor={colores.lima}
              style={[
                tipografia.cuerpo,
                estilos.entrada,
                errorDescripcion ? estilos.conError : null,
              ]}
            />
            <Texto
              variante="secundario"
              color={errorDescripcion ? colores.peligroTexto : colores.textoSecundario}
            >
              {errorDescripcion ?? `${descripcion.trim().length} / ${MAXIMO_DESCRIPCION}`}
            </Texto>
          </View>

          <View style={estilos.campo}>
            <Texto variante="etiqueta" color={colores.textoFuerte}>
              Urgencia
            </Texto>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Urgencia"
              style={estilos.campo}
            >
              {OPCIONES_URGENCIA.map(({ valor }) => (
                <Pressable
                  key={valor}
                  accessibilityRole="radio"
                  accessibilityLabel={urgenciaArreglo[valor]}
                  accessibilityState={{ checked: urgencia === valor }}
                  disabled={enviando}
                  onPress={() => setUrgencia(valor)}
                  style={[estilos.radio, urgencia === valor && estilos.radioElegido]}
                >
                  <Texto variante="etiqueta">{urgenciaArreglo[valor]}</Texto>
                </Pressable>
              ))}
            </View>
            {urgencia === 'ALTO' ? <AvisoEmergencia /> : null}
            {ayudaUrgencia ? (
              <Texto variante="secundario" color={colores.textoSecundario}>
                {ayudaUrgencia}
              </Texto>
            ) : null}
          </View>

          <View style={estilos.campo}>
            <Texto variante="etiqueta" color={colores.textoFuerte}>
              Adjunto (opcional)
            </Texto>
            <Texto variante="secundario" color={colores.textoSecundario}>
              Una foto o un video MP4 de hasta 20 MB. Los videos cortos suben más rápido.
            </Texto>
            <SelectorAdjunto valor={adjunto} onCambio={setAdjunto} deshabilitado={enviando} />
          </View>
        </View>
      </PantallaPila>
    </KeyboardAvoidingView>
  );
}

function Progreso({ fraccion }: { fraccion: number }) {
  const porcentaje = Math.round(Math.min(1, Math.max(0, fraccion)) * 100);
  return (
    <View style={estilos.campo}>
      <Texto variante="secundario" color={colores.textoSecundario}>
        {`Subiendo… ${porcentaje} %`}
      </Texto>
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
  pantalla: { flex: 1 },
  radio: {
    minHeight: 50,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: v2.colores.lineaFuerte,
    borderRadius: 12,
  },
  radioElegido: { borderWidth: 2, borderColor: v2.colores.tinta },
  grupo: { gap: espaciado.md },
  formulario: { gap: espaciado.xl },
  campo: { gap: espaciado.xs },
  // La caja del campo de texto del sistema (CampoTexto), en varias líneas.
  entrada: {
    minHeight: 120,
    padding: espaciado.md,
    borderBottomWidth: 1,
    borderColor: v2.colores.lineaFuerte,
    color: v2.colores.tinta,
  },
  conError: { boxShadow: `0 0 0 2px ${colores.peligroTexto}` },
  pista: { height: 8, borderRadius: 4, backgroundColor: tintaAlfa(0.1), overflow: 'hidden' },
  barra: { height: 8, borderRadius: 4, backgroundColor: colores.tinta },
});
