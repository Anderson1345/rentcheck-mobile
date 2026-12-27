import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoDetalle } from '@/api/contratos';
import { resolverSaldoArrendador } from '@/api/existente';
import { Aviso } from '@/componentes/Aviso';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { useCuentaDe } from '@/componentes/v6/acuerdos/OtrosCobros';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorDeEnvio } from '@/componentes/v6/ErrorDeEnvio';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { CorregirSaldo } from '@/componentes/v6/existente/CorregirSaldo';
import { SaldoDeAntes } from '@/componentes/v6/existente/SaldoDeAntes';
import { HojaInferior } from '@/componentes/v6/HojaInferior';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useSaldoAnterior } from '@/consultas/existente';
import { useNoHay } from '@/consultas/noHay';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useTodosLosPagosDeContrato } from '@/consultas/pagos';
import { useEnvio } from '@/consultas/useEnvio';
import { yaExistia } from '@/existente/reglas';
import { estaAbierto } from '@/pagos/desacuerdo';
import { primerNombre } from '@/pagos/presentacion';

const TITULO = 'Saldo de antes';

// El saldo de antes, para quien arrienda: cuánto era, cuánto falta, sus abonos, anotar otro, aclararlo si no coinciden y
// corregirlo mientras el servidor lo permite. `?corregir=1` abre el formulario; sin saldo todavía, también.
export default function SaldoArrendador() {
  const { id, corregir } = useLocalSearchParams<{ id: string; corregir?: string }>();
  return (
    <CargaContrato id={id} titulo={TITULO}>
      {(contrato) => <Saldo contrato={contrato} corregir={corregir === '1'} />}
    </CargaContrato>
  );
}

function Saldo({ contrato: c, corregir }: { contrato: ContratoDetalle; corregir: boolean }) {
  const router = useRouter();
  const volver = useVolver({ pathname: '/contrato/[id]', params: { id: c.id } });
  const consulta = useSaldoAnterior('arrendador', c.id);
  const acuerdo = useCuentaDe('arrendador', c.id).data?.acuerdo_vigente;
  const suyos = useTodosLosPagosDeContrato(c.id);
  const [refrescando, setRefrescando] = useState(false);
  const [cediendo, setCediendo] = useState(false);
  const [noSeCorrigio, setNoSeCorrigio] = useState<string | null>(null);
  useRefrescarAlEnfocar(consulta);

  const nombre = primerNombre(c.inquilino.nombre);
  // Los que no aprobó y los que se reemplazaron por otro envío no son abonos.
  const pagos = (suyos.data ?? []).filter(
    (p) => p.estado === 'APROBADO' || p.estado === 'PENDIENTE' || p.estado === 'ANULADO',
  );
  // El servidor decide; aquí solo se deja de ofrecer cuando ya se sabe que no.
  const corregible = yaExistia(c) && !c.vinculado && (suyos.data ?? []).length === 0;
  const { data: saldo, error } = consulta;
  const sinSaldo = useNoHay(consulta);

  if (saldo === undefined && !sinSaldo) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="el saldo de antes" error={error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }
  if (corregible && (corregir || !saldo)) {
    return (
      <CorregirSaldo
        contrato={c}
        saldoCentavos={saldo?.inicial ?? null}
        onListo={volver}
        onYaNoSePuede={setNoSeCorrigio}
      />
    );
  }
  if (!saldo) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {noSeCorrigio ? <Aviso mensaje={noSeCorrigio} /> : null}
        <EstadoVacio
          dibujo="carpeta"
          titulo="No hay un saldo de antes"
          detalle="Se anota al registrar un arriendo que ya existe, antes de que haya pagos."
        />
      </Pantalla>
    );
  }

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([consulta.refetch(), suyos.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <>
      <SaldoDeAntes
        rol="arrendador"
        contratoId={c.id}
        saldo={saldo}
        enAcuerdo={acuerdo?.cubre_saldo_anterior}
        otra={nombre}
        pagos={pagos}
        onVolver={volver}
        refrescando={refrescando}
        onRefrescar={() => void arrastrar()}
        onAbrirPago={(id) => router.push({ pathname: '/pago/[id]', params: { id } })}
        acciones={[
          {
            clave: 'corregir',
            dibujo: 'lapiz',
            titulo: 'Corregir el saldo',
            detalle: 'Escribes cuánto era y se cierra el tema',
            onPress: () => setCediendo(true),
          },
        ]}
        pie={
          saldo.pendiente > 0 ? (
            <Boton
              testID="anotar-abono"
              titulo="Anotar un abono"
              onPress={() =>
                router.push({
                  pathname: '/me-pago',
                  params: { contratoId: c.id },
                } as unknown as Href)
              }
            />
          ) : undefined
        }
      >
        {noSeCorrigio ? <Aviso mensaje={noSeCorrigio} /> : null}
        {corregible && !estaAbierto(saldo.desacuerdo) ? (
          <Fila
            testID="corregir-saldo"
            dibujo="lapiz"
            titulo="Corregirlo"
            detalle={`Se puede hasta que ${nombre} entre o haya un pago`}
            onPress={() =>
              router.push({
                pathname: '/contrato/[id]/saldo',
                params: { id: c.id, corregir: '1' },
              } as unknown as Href)
            }
          />
        ) : null}
      </SaldoDeAntes>
      {cediendo ? (
        <HojaCorregir
          contratoId={c.id}
          inicial={saldo.inicial}
          nombre={nombre}
          onCerrar={() => setCediendo(false)}
        />
      ) : null}
    </>
  );
}

function HojaCorregir({
  contratoId,
  inicial,
  nombre,
  onCerrar,
}: {
  contratoId: string;
  inicial: number;
  nombre: string;
  onCerrar: () => void;
}) {
  const envio = useEnvio('arrendador');
  const [monto, setMonto] = useState<number | null>(inicial);
  const [error, setError] = useState<string | undefined>();
  return (
    <HojaInferior
      visible
      onCerrar={() => {
        if (!envio.enviando) onCerrar();
      }}
      accessibilityLabel="Corregir el saldo"
      testID="hoja-corregir-saldo"
    >
      <Grupo>
        <Seccion>¿Cuánto te debía de antes?</Seccion>
        <Cuerpo>{`Queda en lo que escribas y se cierra el tema. ${nombre} recibe el aviso.`}</Cuerpo>
        <CampoDinero
          etiqueta="Saldo de antes"
          valorCentavos={monto}
          onCambio={(valor) => {
            setMonto(valor);
            setError(undefined);
            envio.setError(null);
          }}
          error={error}
          ayuda="Todo lo que era, sin restar los abonos. Si no debía nada, escribe 0."
        />
        <ErrorDeEnvio envio={envio} rol="arrendador" contratoId={contratoId} />
        <Boton
          testID="confirmar-corregir-saldo"
          titulo="Guardar"
          cargando={envio.enviando}
          tituloCargando="Guardando…"
          onPress={() => {
            if (monto === null) {
              setError('Escribe cuánto era. Si no debía nada, escribe 0.');
              return;
            }
            void envio.enviar(() => resolverSaldoArrendador(contratoId, monto), {
              alExito: onCerrar,
            });
          }}
        />
        <Boton
          variante="secundario"
          titulo="Cancelar"
          deshabilitado={envio.enviando}
          onPress={onCerrar}
        />
      </Grupo>
    </HojaInferior>
  );
}
