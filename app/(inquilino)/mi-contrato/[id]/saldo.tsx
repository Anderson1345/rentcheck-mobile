import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { ErrorApi } from '@/api/cliente';
import { abrirDesacuerdoSaldo, resolverSaldoInquilino } from '@/api/existente';
import type { ContratoInquilinoDetalle } from '@/api/inquilino';
import { Aviso } from '@/componentes/Aviso';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { useCuentaDe } from '@/componentes/v6/acuerdos/OtrosCobros';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { SaldoDeAntes } from '@/componentes/v6/existente/SaldoDeAntes';
import { HojaContar } from '@/componentes/v6/inquilino/HojaContar';
import { Fila } from '@/componentes/v6/Listas';
import { HojaAprobar } from '@/componentes/v6/pagos/HojasPago';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useSaldoAnterior } from '@/consultas/existente';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useDetalleInquilino } from '@/consultas/inquilino';
import { useMisPagos } from '@/consultas/pagos';
import { useEnvio } from '@/consultas/useEnvio';
import { estaAbierto } from '@/pagos/desacuerdo';
import { primerNombre } from '@/pagos/presentacion';

const TITULO = 'Saldo de antes';

// El saldo de antes, para quien vive ahí: cuánto era, cuánto falta, sus abonos, abonar y decir que no es así.
export default function SaldoInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato
      id={id}
      titulo={TITULO}
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
    >
      {(contrato) => <Saldo contrato={contrato} />}
    </CargaContrato>
  );
}

function Saldo({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  const router = useRouter();
  const volver = useVolver('/pagos');
  const id = c.contratoId;
  const consulta = useSaldoAnterior('inquilino', id);
  const acuerdo = useCuentaDe('inquilino', id).data?.acuerdo_vigente;
  const pagos = useMisPagos(id);
  const contar = useEnvio('inquilino');
  const ceder = useEnvio('inquilino');
  const [hoja, setHoja] = useState<'contar' | 'ceder' | null>(null);
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);
  useRefrescarAlEnfocar(pagos);

  const { data: saldo, error } = consulta;
  if (saldo === undefined) {
    const sinSaldo = error instanceof ErrorApi && error.status === 404;
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : sinSaldo ? (
          <EstadoVacio
            dibujo="carpeta"
            titulo="No hay un saldo de antes"
            detalle="Tu cuenta va solo por meses."
          />
        ) : (
          <ErrorConReintento que="el saldo de antes" error={error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }

  const otra = c.arrendador ? primerNombre(c.arrendador.nombre) : 'Tu arrendador';
  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([consulta.refetch(), pagos.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <>
      <SaldoDeAntes
        rol="inquilino"
        contratoId={id}
        saldo={saldo}
        enAcuerdo={acuerdo?.cubre_saldo_anterior}
        otra={otra}
        pagos={pagos.data ?? []}
        onVolver={volver}
        refrescando={refrescando}
        onRefrescar={() => void arrastrar()}
        onAbrirPago={(pagoId) =>
          router.push({
            pathname: '/enviado/[id]',
            params: { id: pagoId, contratoId: id },
          } as unknown as Href)
        }
        acciones={[
          {
            clave: 'ceder',
            dibujo: 'recibosolo',
            titulo: 'Está bien',
            detalle: 'El saldo queda como está',
            onPress: () => setHoja('ceder'),
          },
        ]}
        pie={
          saldo.pendiente > 0 ? (
            <Boton
              testID="abonar"
              titulo="Ya aboné"
              onPress={() =>
                router.push({
                  pathname: '/mi-contrato/[id]/abonar',
                  params: { id },
                } as unknown as Href)
              }
            />
          ) : undefined
        }
      >
        {estaAbierto(saldo.desacuerdo) ? null : (
          <Fila
            testID="no-es-asi"
            dibujo="balanza"
            titulo="Ese saldo no es así"
            detalle="Cuentas qué pasó y quedan las dos versiones"
            onPress={() => setHoja('contar')}
          />
        )}
      </SaldoDeAntes>
      <HojaContar
        visible={hoja === 'contar'}
        titulo="¿Ese saldo no es así?"
        explicacion={`${otra} recibe el aviso. El saldo no cambia hasta que lo aclaren.`}
        boton="Enviar"
        enviando={contar.enviando}
        error={contar.error}
        onEnviar={(texto) =>
          void contar.enviar(() => abrirDesacuerdoSaldo(id, texto), {
            alExito: () => setHoja(null),
          })
        }
        onCerrar={() => setHoja(null)}
      />
      <HojaAprobar
        visible={hoja === 'ceder'}
        titulo="¿El saldo está bien?"
        boton="Está bien"
        resumen="El saldo queda como está y se cierra el tema."
        mensajes={ceder.error ? <Aviso mensaje={ceder.error} /> : null}
        enviando={ceder.enviando}
        onConfirmar={() =>
          void ceder.enviar(() => resolverSaldoInquilino(id), { alExito: () => setHoja(null) })
        }
        onCancelar={() => {
          if (!ceder.enviando) setHoja(null);
        }}
      />
    </>
  );
}
