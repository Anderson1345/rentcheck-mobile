import { type Href, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useAhora } from '@/componentes/v6/Recordatorio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { CobrarleA } from '@/componentes/v6/pagos/CobrarleA';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { cuotaDeAcuerdo, fueraDelAcuerdo } from '@/acuerdos/textos';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { rutaAcuerdo, rutaProponerAcuerdo } from '@/componentes/v6/acuerdos/rutas';
import { useAcuerdos } from '@/consultas/acuerdos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePanelArrendador } from '@/consultas/panel';
import {
  abrioWhatsApp,
  cuotaVencidaDe,
  noAbrio,
  RECORRIDO_INICIAL,
  siguientePorCobrar,
  volvio,
} from '@/inicio/cobrar';

// Cobrarle a una persona (`?contratoId=`). Sin contrato (los enlaces viejos), la lista de quienes deben es Pagos.
export default function Cobrar() {
  const { contratoId } = useLocalSearchParams<{ contratoId?: string }>();
  if (!contratoId) return <Redirect href="/pagos-arrendador" />;
  return <Recorrer key={contratoId} desde={contratoId} />;
}

// Quién debe, cuánto, qué meses y su teléfono salen del Panel. Escribir y llamar siguen las reglas de src/cobro. Al
// volver de WhatsApp solo se marca que se abrió, y desde ahí se sigue con la próxima persona sin salir.
function Recorrer({ desde }: { desde: string }) {
  const router = useRouter();
  const volver = useVolver('/pagos-arrendador');
  const consulta = usePanelArrendador();
  const { data: panel } = consulta;
  useRefrescarAlEnfocar(consulta);
  const ahora = useAhora();
  const [actual, setActual] = useState(desde);
  const [recorrido, setRecorrido] = useState(RECORRIDO_INICIAL);
  const [refrescando, setRefrescando] = useState(false);
  const acuerdos = useAcuerdos('arrendador', actual);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') setRecorrido(volvio);
    });
    return () => suscripcion.remove();
  }, []);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  const morosos = panel?.morosos ?? [];
  const moroso = morosos.find((m) => m.contrato_id === actual);

  if (panel === undefined || moroso === undefined) {
    const hayMas = panel !== undefined && panel.mora.contratos > morosos.length;
    // Una cuota de solo un arreglo o del saldo de antes no pone en mora: el Panel no trae a esa persona aquí.
    const sinMora = cuotaVencidaDe(panel, actual);
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Cobrar" onVolver={volver} />}>
        {panel === undefined ? (
          consulta.isPending ? (
            <Esqueleto filas={3} />
          ) : (
            <ErrorConReintento
              que="a quién cobrarle"
              error={consulta.error}
              onReintentar={() => void consulta.refetch()}
            />
          )
        ) : sinMora ? (
          <EstadoVacio
            dibujo="calendario_x"
            titulo={`Tiene vencida la cuota ${sinMora.numero}`}
            detalle={`Faltan ${centavosAPesosTexto(sinMora.falta_centavos)} de su acuerdo de pago.`}
            accion={{
              titulo: 'Ver el acuerdo',
              onPress: () =>
                router.push(
                  rutaAcuerdo({ rol: 'arrendador', contratoId: actual }, sinMora.acuerdo_id),
                ),
            }}
          />
        ) : (
          <EstadoVacio
            dibujo={hayMas ? 'contrato' : 'medalla'}
            titulo={
              hayMas
                ? `Aquí solo están los ${morosos.length} contratos que más deben`
                : 'No tiene saldo vencido'
            }
            detalle={hayMas ? 'A esta persona le puedes escribir desde su contrato.' : undefined}
            accion={{
              titulo: 'Ver su contrato',
              onPress: () => router.push({ pathname: '/contrato/[id]', params: { id: actual } }),
            }}
          />
        )}
      </Pantalla>
    );
  }

  const delPanel = cuotaVencidaDe(panel, actual);
  const cuotaVencida = delPanel ?? cuotaDeAcuerdo(acuerdos.data);
  // Con uno vigente se cambia ese; con una propuesta sin responder, otra la reemplazaría sin avisar.
  const conAcuerdo =
    acuerdos.data?.acuerdos.some((a) => a.estado === 'VIGENTE' || a.estado === 'PROPUESTO') ?? false;
  const siguienteId = siguientePorCobrar(
    recorrido,
    morosos.map((m) => m.contrato_id),
    actual,
  );
  const siguiente = morosos.find((m) => m.contrato_id === siguienteId) ?? null;
  return (
    <CobrarleA
      key={actual}
      moroso={moroso}
      cuota={cuotaVencida}
      averiguando={delPanel === null && acuerdos.isLoading}
      aparte={cuotaVencida ? fueraDelAcuerdo(acuerdos.data, moroso.periodos_detalle) : []}
      onProponer={
        !conAcuerdo && (acuerdos.data?.se_puede_cubrir.length ?? 0) > 0
          ? () => router.push(rutaProponerAcuerdo({ rol: 'arrendador', contratoId: actual }))
          : null
      }
      anioActual={Number(panel.calculado_para.slice(0, 4))}
      ahora={ahora}
      abierto={recorrido.abiertos.includes(actual)}
      siguiente={siguiente}
      debeSiguiente={
        (siguiente && cuotaVencidaDe(panel, siguiente.contrato_id)?.falta_centavos) ??
        siguiente?.monto_centavos ??
        0
      }
      onAbriendo={() => setRecorrido((r) => abrioWhatsApp(r, actual))}
      onNoAbrio={() => setRecorrido(noAbrio)}
      onSeguir={() => {
        if (siguienteId) setActual(siguienteId);
      }}
      onVerPagos={() =>
        router.push({ pathname: '/contrato/[id]/estado-cuenta', params: { id: actual } })
      }
      onYaPago={() =>
        router.push({
          pathname: '/me-pago',
          params: {
            contratoId: actual,
            ...(cuotaVencida ? { cuotaId: cuotaVencida.cuota_id } : {}),
          },
        } as unknown as Href)
      }
      onVolver={volver}
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
    />
  );
}
