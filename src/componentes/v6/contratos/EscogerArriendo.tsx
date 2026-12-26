// «¿Quién te pagó?», «¿De quién es?»: las personas con las que hay arriendo, los vigentes primero.
import { useContratos } from '../../../consultas/contratos';
import { useInmueblesEnMemoria } from '../../../consultas/inmuebles';
import type { ContratoResumen } from '../../../api/contratos';
import { CabeceraTitulo } from '../Cabeceras';
import { Caras } from '../Caras';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { Pantalla } from '../Pantalla';
import { PorTandas } from '../PorTandas';
import { caraDeContrato } from './caraDeContrato';

/** Lo que ya empezó: lo que terminó también, por si quedó algo por anotar. */
const YA_EMPEZO: Record<ContratoResumen['estado'], boolean> = {
  ACTIVO: true,
  PROXIMO_A_VENCER: true,
  VENCIDO: true,
  TERMINADO_ANTICIPADAMENTE: true,
  PROGRAMADO: false,
  CANCELADO: false,
};

export function EscogerArriendo({
  titulo,
  bajada,
  vacio,
  testID,
  onVolver,
  onElegir,
}: {
  titulo: string;
  bajada: string;
  /** Qué se podrá hacer cuando haya un arriendo. */
  vacio: string;
  testID: string;
  onVolver: () => void;
  onElegir: (contratoId: string) => void;
}) {
  const contratos = useContratos();
  // Las fotos, solo si ya se tienen: escoger una persona no las espera.
  const casas = useInmueblesEnMemoria() ?? [];
  const lista = (contratos.data ?? []).filter((c) => YA_EMPEZO[c.estado]);
  const vigente = (c: ContratoResumen) => c.estado === 'ACTIVO' || c.estado === 'PROXIMO_A_VENCER';
  const caras = [...lista.filter(vigente), ...lista.filter((c) => !vigente(c))].map((c) => {
    const cara = caraDeContrato(c, casas);
    return {
      ...cara,
      ...(vigente(c)
        ? {}
        : { dato: 'Ya terminó', accessibilityLabel: `${cara.accessibilityLabel}, ya terminó` }),
      onPress: () => onElegir(c.id),
    };
  });
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={titulo} bajada={bajada} onVolver={onVolver} />}>
      {contratos.data === undefined ? (
        contratos.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="tus contratos"
            error={contratos.error}
            onReintentar={() => void contratos.refetch()}
          />
        )
      ) : lista.length === 0 ? (
        <EstadoVacio dibujo="contrato" titulo="No hay arriendos" detalle={vacio} />
      ) : (
        <PorTandas filas={caras}>{(aLaVista) => <Caras testID={testID} caras={aLaVista} />}</PorTandas>
      )}
    </Pantalla>
  );
}
