import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import {
  confirmarTerminacionInquilino,
  type ContratoInquilinoDetalle,
  solicitarTerminacionInquilino,
} from '@/api/inquilino';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { AvisosContrato } from '@/componentes/contratos/LecturaContrato';
import { CancelarSolicitud } from '@/componentes/inquilino/AccionesInquilino';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import {
  ConfirmarTerminacion,
  SolicitarTerminacion,
  textoConfirmada,
} from '@/componentes/v6/contratos/AccionesLegales';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { estilosInquilino } from '@/componentes/v5/inquilino/estilos';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { FUENTE_INQUILINO, useDetalleInquilino } from '@/consultas/inquilino';
import { accionesInquilino } from '@/contratos/acciones';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { useNombreDeUnidad } from '@/inquilino/ContratoSeleccionado';

const TITULO = 'Terminación anticipada';

// Terminación anticipada por mutuo acuerdo (v5, la misma mesa de decisión del arrendador). Según el contrato:
// pedirla (es una SOLICITUD, la otra parte la confirma), confirmar la que pidió el arrendador, o solo ver
// cómo va y cancelar la propia. Confirmada es solo información: sin acta ni liquidación (B-53).
export default function TerminacionInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato
      id={id}
      titulo={TITULO}
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
    >
      {(contrato) => <Contenido contrato={contrato} />}
    </CargaContrato>
  );
}

function Contenido({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  // Lo que se podía hacer al abrirla: tras enviar, el contrato cambia y el resultado (o el error del
  // servidor) no debe desaparecer.
  const [modo] = useState(() => {
    const a = accionesInquilino(contrato);
    return a.solicitarTerminacion ? 'solicitar' : a.confirmarTerminacion ? 'confirmar' : 'ver';
  });
  if (modo === 'solicitar') return <Solicitar contrato={contrato} />;
  if (modo === 'confirmar') return <Confirmar contrato={contrato} />;

  const t = contrato.terminacion_anticipada;
  return (
    <PantallaV5 titulo={TITULO} respaldo="/mi-panel">
      <AvisosContrato aviso={undefined} terminacion={t} />
      {t.estado === 'NINGUNA' ? (
        <Text style={estilosInquilino.parrafo}>
          {contrato.estado === 'ACTIVO'
            ? 'Por ahora no hay una solicitud de terminación.'
            : 'La terminación anticipada solo se puede solicitar con el contrato activo.'}
        </Text>
      ) : null}
      <CancelarSolicitud contrato={contrato} />
    </PantallaV5>
  );
}

function Solicitar({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const id = contrato.contratoId;
  const accion = useAccionContrato(id, 'solicitarTerminacion', FUENTE_INQUILINO);
  const unidad = useNombreDeUnidad(id);
  const arrendador = contrato.arrendador?.nombre;
  if (accion.fase === 'exito') {
    return (
      <ResultadoAccion dibujo="sobre" titulo="Solicitud enviada">
        <LineaResultado>
          {`${arrendador ?? 'Tu arrendador'} debe confirmarla. Hasta entonces el contrato sigue igual.`}
        </LineaResultado>
      </ResultadoAccion>
    );
  }
  return (
    <SolicitarTerminacion
      contrato={contrato}
      unidad={unidad}
      persona={arrendador}
      respaldo="/mi-panel"
      accion={accion}
      onEnviar={(motivo, fecha) =>
        void accion.iniciar(() => solicitarTerminacionInquilino(id, motivo, fecha))
      }
    />
  );
}

function Confirmar({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const id = contrato.contratoId;
  const accion = useAccionContrato<unknown, unknown, ContratoInquilinoDetalle>(
    id,
    'confirmarTerminacion',
    FUENTE_INQUILINO,
  );
  const unidad = useNombreDeUnidad(id);
  if (accion.fase === 'exito') {
    return (
      <ResultadoAccion dibujo="caja" titulo="Aceptaste la solicitud">
        <LineaResultado>{textoConfirmada(accion.despues, contrato)}</LineaResultado>
      </ResultadoAccion>
    );
  }
  return (
    <ConfirmarTerminacion
      contrato={contrato}
      unidad={unidad}
      persona={contrato.arrendador?.nombre}
      respaldo="/mi-panel"
      terminacion={contrato.terminacion_anticipada}
      accion={accion}
      onConfirmar={() => void accion.iniciar(() => confirmarTerminacionInquilino(id))}
    />
  );
}
