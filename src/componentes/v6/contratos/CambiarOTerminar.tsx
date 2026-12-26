// Cambiar o terminar un contrato: cuánto falta y las puertas de lo que el servidor permite hoy (opcionesContrato).
// Terminarlo abre su página. Cancelar un aviso, una solicitud o un contrato por empezar va al final y se confirma; el que
// está por empezar pide, además, la casilla.
import { type Href, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  cancelarAvisoNoRenovacion,
  cancelarProgramado,
  cancelarTerminacion,
  type ContratoDetalle,
} from '../../../api/contratos';
import {
  type ClaveOpcion,
  opcionesContrato,
  TEXTO_CANCELAR_PROGRAMADO,
} from '../../../contratos/opcionesContrato';
import { vaHasta } from '../../../contratos/presentacion';
import { useAccionContrato } from '../../../contratos/useAccionContrato';
import { primerNombre } from '../../../pagos/presentacion';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import {
  AccionNoDisponible,
  confirmarAccion,
  MensajeAccion,
} from '../../contratos/AccionesContrato';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { HojaInferior } from '../HojaInferior';
import { Pasos } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Puertas } from '../Puertas';
import { Cuerpo, Seccion } from '../Textos';
import { PieDecision } from './PieDecision';
import { Plazo } from './Plazo';

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';

export function CambiarOTerminar({ contrato: c }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const volver = useVolver({ pathname: '/contrato/[id]', params: { id: c.id } });
  const [porCancelar, setPorCancelar] = useState(false);
  const [marcada, setMarcada] = useState(false);
  const aviso = useAccionContrato(c.id, 'cancelarAviso');
  const solicitud = useAccionContrato(c.id, 'cancelarTerminacion');
  const programado = useAccionContrato(c.id, 'cancelarProgramado');

  // Cancelado el que estaba por empezar, se vuelve a la lista con el estado ya actualizado.
  useEffect(() => {
    if (programado.fase === 'exito') router.replace('/contratos-arrendador');
  }, [programado.fase, router]);

  const claves = opcionesContrato(c)
    .filter((o) => o.donde === 'cambiar')
    .map((o) => o.clave);
  const permite = (clave: ClaveOpcion) => claves.includes(clave);
  const enCurso = [aviso, solicitud, programado].some((a) => a.fase !== 'inactivo' || a.error);
  if (claves.length === 0 && !enCurso) return <AccionNoDisponible />;

  const abrir = (pantalla: string) =>
    router.push({
      pathname: `/contrato/[id]/${pantalla}`,
      params: { id: c.id },
    } as unknown as Href);

  function cerrar() {
    setPorCancelar(false);
    setMarcada(false);
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="Cambiar o terminar"
          bajada={`Contrato de ${primerNombre(c.inquilino.nombre)}, ${c.unidad.nombre}`}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      {c.estado === 'PROGRAMADO' ? (
        <Pasos
          pasos={[
            {
              dibujo: 'calendario',
              cuando: 'Empieza',
              que: `El ${formatearFechaLarga(c.fecha_inicio)}`,
            },
            { dibujo: 'bandera', cuando: 'Termina', que: `El ${formatearFechaLarga(c.fecha_fin)}` },
          ]}
        />
      ) : (
        <Plazo inicio={c.fecha_inicio} fin={vaHasta(c)} hoy={hoyBogota()} />
      )}
      <Puertas
        puertas={[
          permite('incremento') && {
            clave: 'incremento',
            titulo: 'Subir el arriendo',
            dibujo: 'grafica',
            onPress: () => abrir('incremento'),
          },
          permite('prorroga') && {
            clave: 'prorroga',
            titulo: 'Alargarlo',
            dibujo: 'calendario',
            onPress: () => abrir('prorroga'),
          },
          permite('corregir') && {
            clave: 'corregir',
            titulo: 'Corregir un dato',
            dibujo: 'lapiz',
            onPress: () => abrir('corregir'),
          },
          (permite('solicitarTerminacion') || permite('darAviso')) && {
            clave: 'terminar',
            titulo: 'Terminarlo',
            dibujo: 'caja',
            onPress: () => abrir('como-termina'),
          },
        ]}
      />
      {permite('cancelarAviso') ? (
        <Enlace
          testID="cancelar-aviso"
          titulo="Cancelar el aviso de no renovar"
          deshabilitado={ocupado(aviso.fase)}
          onPress={() =>
            confirmarAccion(
              'Cancelar aviso',
              'El contrato seguirá su curso: sin aviso, se prorroga automáticamente por el mismo término.',
              'Cancelar aviso',
              () => void aviso.iniciar(() => cancelarAvisoNoRenovacion(c.id)),
            )
          }
        />
      ) : null}
      {permite('cancelarTerminacion') ? (
        <Enlace
          testID="cancelar-terminacion"
          titulo="Cancelar mi solicitud de terminar"
          deshabilitado={ocupado(solicitud.fase)}
          onPress={() =>
            confirmarAccion(
              'Cancelar solicitud',
              'La solicitud de terminación se cancelará y el contrato seguirá su curso.',
              'Cancelar solicitud',
              () => void solicitud.iniciar(() => cancelarTerminacion(c.id)),
            )
          }
        />
      ) : null}
      {permite('cancelarProgramado') ? (
        <Enlace
          testID="cancelar-programado"
          titulo="Cancelar el contrato"
          deshabilitado={ocupado(programado.fase)}
          onPress={() => setPorCancelar(true)}
        />
      ) : null}
      {enCurso ? (
        <View accessibilityLiveRegion="polite">
          {[aviso, solicitud, programado].map((accion, indice) => (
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
          {solicitud.fase === 'exito' ? <Aviso tono="exito" mensaje="Solicitud cancelada." /> : null}
        </View>
      ) : null}
      <HojaInferior
        testID="hoja-cancelar"
        visible={porCancelar && permite('cancelarProgramado')}
        onCerrar={cerrar}
        accessibilityLabel="¿Cancelar este contrato?"
      >
        <Grupo>
          <Seccion>¿Cancelar este contrato?</Seccion>
          <Cuerpo>{TEXTO_CANCELAR_PROGRAMADO}</Cuerpo>
          <PieDecision
            titulo="Cancelar este contrato"
            variante="rojo"
            marcada={marcada}
            onMarcar={setMarcada}
            enviando={ocupado(programado.fase)}
            onConfirmar={() => {
              if (!marcada || ocupado(programado.fase)) return;
              cerrar();
              void programado.iniciar(() => cancelarProgramado(c.id));
            }}
          />
          <Boton titulo="Dejarlo como está" variante="secundario" onPress={cerrar} />
        </Grupo>
      </HojaInferior>
    </Pantalla>
  );
}
