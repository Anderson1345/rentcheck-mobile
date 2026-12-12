// «Cambiar o terminar» (v5): un botón que abre la hoja con las opciones de siempre (opcionesContrato). Las que
// tienen formulario llevan a su pantalla; cancelar el aviso se confirma con la alerta de siempre; cancelar un
// contrato programado pide la casilla en la misma hoja.
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  cancelarAvisoNoRenovacion,
  cancelarProgramado,
  type ContratoDetalle,
} from '../../../api/contratos';
import {
  type ClaveOpcion,
  type OpcionContrato,
  opcionesContrato,
  TEXTO_CANCELAR_PROGRAMADO,
} from '../../../contratos/opcionesV5';
import { useAccionContrato } from '../../../contratos/useAccionContrato';
import { fuentes, v5 } from '../../../tema';
import { Aviso } from '../../Aviso';
import { confirmarAccion, MensajeAccion } from '../../contratos/AccionesContrato';
import { HojaInferior } from '../../v2/HojaInferior';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { IconoV5 } from '../iconos/IconoV5';
import { Titular } from '../Titular';
import { PieAcuerdo } from './PieDecision';

const RUTAS = {
  incremento: '/contrato/[id]/incremento',
  prorroga: '/contrato/[id]/prorroga',
  darAviso: '/contrato/[id]/aviso',
  solicitarTerminacion: '/contrato/[id]/terminacion',
  corregir: '/contrato/[id]/corregir',
  corregirInquilino: '/contrato/[id]/corregir-inquilino',
} as const;

const navega = (clave: ClaveOpcion): clave is keyof typeof RUTAS => clave in RUTAS;

export function CambiarOTerminar({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [porCancelar, setPorCancelar] = useState(false);
  const [marcada, setMarcada] = useState(false);
  const aviso = useAccionContrato(contrato.id, 'cancelarAviso');
  const programado = useAccionContrato(contrato.id, 'cancelarProgramado');
  const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';

  // Cancelado el programado, se vuelve a la lista con el estado ya actualizado.
  useEffect(() => {
    if (programado.fase === 'exito') router.replace('/contratos-arrendador');
  }, [programado.fase, router]);

  const opciones = opcionesContrato(contrato).filter((o) => o.donde === 'hoja');
  const cambios = opciones.filter((o) => !o.legal);
  const legales = opciones.filter((o) => o.legal);

  function cerrar() {
    setAbierta(false);
    setPorCancelar(false);
    setMarcada(false);
  }

  function elegir(clave: ClaveOpcion) {
    if (clave === 'cancelarProgramado') {
      setPorCancelar(true);
      return;
    }
    cerrar();
    if (navega(clave)) {
      router.push({ pathname: RUTAS[clave], params: { id: contrato.id } });
    } else if (clave === 'cancelarAviso' && !ocupado(aviso.fase)) {
      confirmarAccion(
        'Cancelar aviso',
        'El contrato seguirá su curso: sin aviso, se prorroga automáticamente por el mismo término.',
        'Cancelar aviso',
        () => void aviso.iniciar(() => cancelarAvisoNoRenovacion(contrato.id)),
      );
    }
  }

  return (
    <View style={estilos.grupo}>
      {[aviso, programado].map((accion, indice) => (
        <MensajeAccion
          key={indice}
          fase={accion.fase}
          error={accion.error}
          onVerificar={() => void accion.verificar()}
          recargable={accion.recargable}
          onRecargar={() => void accion.recargar()}
        />
      ))}
      {aviso.fase === 'exito' ? <Aviso tono="exito" mensaje="Aviso cancelado." /> : null}
      {opciones.length > 0 ? (
        <Boton titulo="Cambiar o terminar" variante="linea" onPress={() => setAbierta(true)} />
      ) : null}
      <HojaInferior
        testID="hoja-cambiar"
        visible={abierta && opciones.length > 0}
        onCerrar={cerrar}
        accessibilityLabel="Cambiar o terminar el contrato"
      >
        {porCancelar ? (
          <View style={estilos.grupo}>
            <Ceja color={v5.colores.ladrilloTexto}>Tiene efecto legal</Ceja>
            <Titular nivel="seccion">Cancelar contrato</Titular>
            <Text style={estilos.explicacion}>{TEXTO_CANCELAR_PROGRAMADO}</Text>
            <PieAcuerdo
              titulo="Cancelar este contrato"
              variante="ladrillo"
              marcada={marcada}
              onMarcar={setMarcada}
              enviando={ocupado(programado.fase)}
              onConfirmar={() => {
                if (!marcada || ocupado(programado.fase)) return;
                cerrar();
                void programado.iniciar(() => cancelarProgramado(contrato.id));
              }}
            />
            <BotonTexto titulo="Volver a las opciones" onPress={() => setPorCancelar(false)} />
          </View>
        ) : (
          <View style={estilos.grupos}>
            {cambios.length > 0 ? (
              <Grupo
                testID="cambiar-contrato"
                titulo="Cambiar el contrato"
                opciones={cambios}
                onElegir={elegir}
              />
            ) : null}
            {legales.length > 0 ? (
              <Grupo
                testID="accion-legal"
                titulo="Acción con efecto legal"
                opciones={legales}
                onElegir={elegir}
              />
            ) : null}
          </View>
        )}
      </HojaInferior>
    </View>
  );
}

function Grupo({
  testID,
  titulo,
  opciones,
  onElegir,
}: {
  testID: string;
  titulo: string;
  opciones: OpcionContrato[];
  onElegir: (clave: ClaveOpcion) => void;
}) {
  return (
    <View testID={testID}>
      <Ceja color={opciones[0].legal ? v5.colores.ladrilloTexto : undefined}>{titulo}</Ceja>
      {opciones.map((o) => (
        <Pressable
          key={o.clave}
          testID={`opcion-${o.clave}`}
          accessibilityRole="button"
          accessibilityLabel={o.titulo}
          accessibilityHint={o.explicacion}
          onPress={() => onElegir(o.clave)}
          style={({ pressed }) => [estilos.opcion, pressed && estilos.presionada]}
        >
          <View style={estilos.textos}>
            <Text style={[estilos.titulo, o.legal && estilos.legal]}>{o.titulo}</Text>
            <Text style={estilos.explicacion}>{o.explicacion}</Text>
          </View>
          <IconoV5 nombre="adelante" tamano={18} />
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 10 },
  grupos: { gap: 20 },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  presionada: { opacity: 0.7 },
  textos: { flex: 1, minWidth: 0 },
  titulo: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  legal: { color: v5.colores.ladrilloTexto },
  explicacion: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
});
