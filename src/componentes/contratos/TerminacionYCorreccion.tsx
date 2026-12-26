// Documentos faltantes y resultado de una corrección. (La terminación y la corrección del detalle se
// ofrecen en v6/contratos/CambiarOTerminar.)
import { useState } from 'react';

import {
  listarDocumentos,
  type RespuestaCorreccion,
  regenerarDocumentos,
} from '../../api/contratos';
import { useAccionContrato } from '../../contratos/useAccionContrato';
import { useDocumentos } from '../../consultas/contratos';
import { Aviso } from '../Aviso';
import { Boton } from '../v6/Boton';
import { Grupo } from '../v6/Pantalla';
import { Apoyo } from '../v6/Textos';
import { confirmarAccion, MensajeAccion } from './AccionesContrato';

/** "Se generó 1 documento." / "Se generaron 2 documentos." / "No faltaba ninguno." */
export function textoGenerados(cantidad: number): string {
  if (cantidad <= 0) return 'No faltaba ninguno.';
  return cantidad === 1 ? 'Se generó 1 documento.' : `Se generaron ${cantidad} documentos.`;
}

/**
 * Genera solo los documentos que faltan (idempotente). Tras "sin respuesta" recarga la lista de
 * documentos y compara cuántos había antes.
 */
export function BotonRegenerar({
  contratoId,
  titulo,
  conConfirmacion,
}: {
  contratoId: string;
  titulo: string;
  conConfirmacion: boolean;
}) {
  const documentos = useDocumentos(contratoId);
  const accion = useAccionContrato<
    Awaited<ReturnType<typeof regenerarDocumentos>>,
    Awaited<ReturnType<typeof listarDocumentos>>
  >(contratoId, 'regenerarDocumentos');
  const [verificados, setVerificados] = useState(0);
  const ocupado = accion.fase === 'enviando' || accion.fase === 'verificando';

  function generar() {
    const antes = documentos.data?.length ?? 0;
    void accion.iniciar(() => regenerarDocumentos(contratoId), {
      leer: () => listarDocumentos(contratoId),
      cambio: (leidos) => {
        setVerificados(leidos.length - antes);
        return leidos.length > antes;
      },
    });
  }

  return (
    <Grupo>
      <Boton
        titulo={titulo}
        tituloCargando="Generando…"
        cargando={ocupado}
        variante="secundario"
        icono="mas"
        onPress={() =>
          conConfirmacion
            ? confirmarAccion(
                '¿Falta un documento?',
                'Se generarán solo los documentos que falten; no se cambia ninguno de los existentes.',
                'Generar',
                generar,
              )
            : generar()
        }
      />
      <MensajeAccion
        fase={accion.fase}
        error={accion.error}
        onVerificar={() => void accion.verificar()}
      />
      {accion.fase === 'exito' ? (
        <Aviso
          tono="exito"
          mensaje={textoGenerados(
            accion.resultado ? accion.resultado.generados.length : verificados,
          )}
        />
      ) : null}
    </Grupo>
  );
}

/** Resultado de un PATCH de corrección: versión nueva del PDF o aviso con "Generar documentos faltantes". */
export function ResultadoCorreccion({
  contratoId,
  respuesta,
  sinDocumento = false,
  trasDuda = false,
}: {
  contratoId: string;
  respuesta: RespuestaCorreccion;
  /** Un arriendo que ya existía no tiene documento que volver a hacer. */
  sinDocumento?: boolean;
  /** Un intento de antes se quedó sin respuesta: el PDF pudo salir con ese, y este ya no tuvo qué cambiar. */
  trasDuda?: boolean;
}) {
  if (sinDocumento) {
    return <Aviso tono="exito" mensaje="Quedó corregido. El acuerdo que tienen sigue igual." />;
  }
  if (respuesta.documento) {
    return (
      <Aviso
        tono="exito"
        mensaje={`Se generó una versión nueva del contrato (versión ${respuesta.documento.version}).`}
      />
    );
  }
  return (
    <Grupo>
      <Aviso
        tono={trasDuda ? 'exito' : 'advertencia'}
        mensaje={
          trasDuda ? 'Quedó corregido.' : 'La corrección se aplicó, pero el PDF no se pudo generar.'
        }
      />
      <Apoyo>
        {trasDuda
          ? 'Como falló la señal, no sabemos si salió el PDF nuevo. Puedes pedirlo: si ya está, no se repite.'
          : 'Puedes generarlo ahora o más tarde desde los documentos del contrato.'}
      </Apoyo>
      <BotonRegenerar
        contratoId={contratoId}
        titulo="Generar documentos faltantes"
        conConfirmacion={false}
      />
    </Grupo>
  );
}
