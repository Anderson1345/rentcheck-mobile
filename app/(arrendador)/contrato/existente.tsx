import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { RegistrarArriendo } from '@/componentes/v6/existente/RegistrarArriendo';
import { EleccionBorrador } from '@/componentes/v6/nuevo-contrato/Hojas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useContratos, useInquilinos } from '@/consultas/contratos';
import { useInmuebles } from '@/consultas/inmuebles';
import { type BorradorExistente, borrarBorradorExistente } from '@/existente/borrador';
import { DATOS_VACIOS } from '@/existente/reglas';
import { useBorradorExistente } from '@/existente/useBorradorExistente';
import { primerNombre } from '@/pagos/presentacion';

// «Ya vive alguien ahí» (v6, pantallas 148 a 151): registrar un arriendo que ya existe, sin hacer otro contrato ni dejar
// deudas viejas. Lo escrito se va guardando cifrado en este teléfono. `?unidadId=` llega con ese lugar escogido;
// `?continuar=1`, a seguir el que quedó a medias.
export default function ArriendoExistente() {
  const { unidadId, continuar } = useLocalSearchParams<{ unidadId?: string; continuar?: string }>();
  const volver = useVolver('/contratos-arrendador');
  const inmuebles = useInmuebles();
  const contratos = useContratos();
  const inquilinos = useInquilinos();
  const { borrador, arrendadorId } = useBorradorExistente();
  // El que había al abrir: lo que se guarde desde aquí no cambia la pregunta.
  const [ofrecido, setOfrecido] = useState<BorradorExistente | null | undefined>(undefined);
  if (ofrecido === undefined && borrador !== undefined) setOfrecido(borrador);
  const [eleccion, setEleccion] = useState<'seguir' | 'cero' | null>(
    continuar === '1' ? 'seguir' : null,
  );

  if (
    inmuebles.data === undefined ||
    contratos.data === undefined ||
    inquilinos.data === undefined ||
    ofrecido === undefined ||
    !arrendadorId
  ) {
    const falla = [inmuebles, contratos, inquilinos].find((q) => q.data === undefined && q.error);
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="¿Quién vive ahí?" onVolver={volver} />}>
        {falla ? (
          <ErrorConReintento
            que="tus inmuebles y contratos"
            error={falla.error}
            onReintentar={() =>
              void Promise.all([inmuebles.refetch(), contratos.refetch(), inquilinos.refetch()])
            }
          />
        ) : (
          <Esqueleto filas={4} />
        )}
      </Pantalla>
    );
  }

  const unidades = inmuebles.data.flatMap((i) => i.unidades ?? []);
  if (ofrecido && eleccion === null) {
    const { datos, paso } = ofrecido;
    return (
      <EleccionBorrador
        titulo="Tienes un arriendo a medias"
        paso={paso + 1}
        pasos={3}
        quien={
          primerNombre(
            inquilinos.data.find((q) => q.id === datos.inquilinoId)?.nombre ?? datos.nombre,
          ) || undefined
        }
        unidad={
          (datos.lugar === 'MIO'
            ? unidades.find((u) => u.id === datos.unidadId)?.nombre
            : datos.lugarNombre.trim()) || undefined
        }
        onContinuar={() => setEleccion('seguir')}
        onEmpezar={() => void borrarBorradorExistente().then(() => setEleccion('cero'))}
        onSalir={volver}
      />
    );
  }

  const conUnidad = unidades.some((u) => u.id === unidadId);
  const inicial: BorradorExistente =
    ofrecido && eleccion === 'seguir'
      ? ofrecido
      : {
          paso: 0,
          clave: null,
          datos: conUnidad
            ? { ...DATOS_VACIOS, lugar: 'MIO', unidadId: unidadId ?? null }
            : DATOS_VACIOS,
        };
  return (
    <RegistrarArriendo
      arrendadorId={arrendadorId}
      inicial={inicial}
      inmuebles={inmuebles.data}
      contratos={contratos.data}
      inquilinos={inquilinos.data}
      onSalir={volver}
    />
  );
}
