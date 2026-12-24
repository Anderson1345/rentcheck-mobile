// «Cambiar o terminar» (v6, pantalla 44): una fila que abre la hoja con lo que el servidor permite hoy
// (opcionesContrato). Lo que tiene formulario lleva a su pantalla; cancelar el aviso se confirma con la alerta de
// siempre; cancelar un contrato por empezar pide la casilla en la misma hoja.
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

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
} from '../../../contratos/opcionesContrato';
import { useAccionContrato } from '../../../contratos/useAccionContrato';
import { enumerar } from '../../../pagos/presentacion';
import { Aviso } from '../../Aviso';
import { confirmarAccion, MensajeAccion } from '../../contratos/AccionesContrato';
import { HojaInferior } from '../HojaInferior';
import { Boton } from '../Boton';
import type { NombreDibujo } from '../dibujos';
import { AvisoV6, Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';
import { PieDecision } from './PieDecision';

const RUTAS = {
  incremento: '/contrato/[id]/incremento',
  prorroga: '/contrato/[id]/prorroga',
  darAviso: '/contrato/[id]/aviso',
  solicitarTerminacion: '/contrato/[id]/terminacion',
  corregir: '/contrato/[id]/corregir',
  corregirInquilino: '/contrato/[id]/corregir-inquilino',
} as const;

const DIBUJO: Record<ClaveOpcion, NombreDibujo> = {
  incremento: 'subir',
  prorroga: 'calendario',
  darAviso: 'calendario_x',
  cancelarAviso: 'calendario_ok',
  solicitarTerminacion: 'caja',
  confirmarTerminacion: 'caja',
  cancelarTerminacion: 'caja',
  corregir: 'lapiz',
  corregirInquilino: 'cedula',
  cancelarProgramado: 'calendario_x',
};

/** Lo que dice la fila que abre la hoja: solo lo que de verdad se puede hoy. */
const EN_CORTO: Partial<Record<ClaveOpcion, string>> = {
  incremento: 'subir',
  prorroga: 'alargar',
  corregir: 'corregir',
  darAviso: 'no renovar',
  solicitarTerminacion: 'terminar',
  cancelarAviso: 'cancelar el aviso',
  cancelarProgramado: 'cancelar',
};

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
  const enCorto = opciones.flatMap((o) => EN_CORTO[o.clave] ?? []);
  const resumen = enumerar(enCorto.slice(0, 3));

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
    <>
      {opciones.length > 0 ? (
        <Fila
          dibujo="calendario"
          titulo="Cambiar o terminar"
          detalle={resumen.charAt(0).toUpperCase() + resumen.slice(1)}
          onPress={() => setAbierta(true)}
        />
      ) : null}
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
      <HojaInferior
        testID="hoja-cambiar"
        visible={abierta && opciones.length > 0}
        onCerrar={cerrar}
        accessibilityLabel="¿Qué quieres hacer?"
      >
        {porCancelar ? (
          <Grupo>
            <Seccion>¿Cancelar este contrato?</Seccion>
            <Cuerpo>{TEXTO_CANCELAR_PROGRAMADO}</Cuerpo>
            <PieDecision
              titulo="Cancelar este contrato"
              variante="rojo"
              icono="cerrar"
              marcada={marcada}
              onMarcar={setMarcada}
              enviando={ocupado(programado.fase)}
              onConfirmar={() => {
                if (!marcada || ocupado(programado.fase)) return;
                cerrar();
                void programado.iniciar(() => cancelarProgramado(contrato.id));
              }}
            />
            <Boton
              titulo="Volver a las opciones"
              variante="secundario"
              icono="atras"
              onPress={() => setPorCancelar(false)}
            />
          </Grupo>
        ) : (
          <View style={estilos.grupos}>
            {cambios.length > 0 ? (
              <Opciones
                testID="cambiar-contrato"
                titulo="Seguir con cambios"
                opciones={cambios}
                onElegir={elegir}
              />
            ) : null}
            {legales.length > 0 ? (
              <>
                <Opciones
                  testID="accion-legal"
                  titulo="Terminar"
                  opciones={legales}
                  onElegir={elegir}
                />
                <AvisoV6
                  dibujo="escudo"
                  texto="Terminar tiene efecto legal. Antes de confirmar te mostramos qué va a pasar."
                />
              </>
            ) : null}
          </View>
        )}
      </HojaInferior>
    </>
  );
}

function Opciones({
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
    <Grupo testID={testID}>
      <Seccion>{titulo}</Seccion>
      <View>
        {opciones.map((o) => (
          <Fila
            key={o.clave}
            testID={`opcion-${o.clave}`}
            dibujo={DIBUJO[o.clave]}
            titulo={o.titulo}
            detalle={o.explicacion}
            onPress={() => onElegir(o.clave)}
          />
        ))}
      </View>
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  grupos: { gap: 24 },
});
