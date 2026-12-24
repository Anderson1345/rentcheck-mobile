import { type Href, useLocalSearchParams, useRouter } from 'expo-router';

import type { ContratoInquilinoResumen, DeudaVencidaPanel } from '@/api/inquilino';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { useVolver } from '@/componentes/v5/PantallaV5';
import { TarjetaLlave } from '@/componentes/v5/TarjetaLlave';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraCifra, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contacto } from '@/componentes/v6/Contacto';
import { Copiable } from '@/componentes/v6/inquilino/Copiable';
import { lineaDelMes, nombreDelMes, nombreOArrendador } from '@/componentes/v6/inquilino/formato';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { puedeVerDatosDePago } from '@/inquilino/mesQueManda';
import { primerNombre } from '@/pagos/presentacion';
import { diaDePeriodo, montoSugerido, periodoInicial } from '@/pagos/reglas';
import { AVISO_SIN_LLAVE } from '@/pagos/textos';
import { v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { hoyBogota } from '@/utilidades/fechas';

const TITULO = 'Cómo pagar';

// Cómo pagar un mes (v6, pantalla 69): a dónde transferir, qué escribir en la descripción y volver a enviar el
// comprobante. La llave y los datos de recaudo solo salen cuando corresponde (regla 11) y nunca se guardan. RentCheck
// no mueve plata.
export default function ComoPagar() {
  const { contratoId, periodo } = useLocalSearchParams<{ contratoId?: string; periodo?: string }>();
  const { lista } = useContratoSeleccionado();
  const volver = useVolver('/mi-panel');
  const contrato = lista.data?.find((c) => c.id === contratoId);
  if (!contrato) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {lista.data !== undefined ? (
          <ContratoNoEncontrado />
        ) : lista.isPending ? (
          <EsqueletoV2 filas={3} />
        ) : (
          <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
        )}
      </Pantalla>
    );
  }
  return <Pasos contrato={contrato} preferido={periodo} onVolver={volver} />;
}

function Pasos({
  contrato,
  preferido,
  onVolver,
}: {
  contrato: ContratoInquilinoResumen;
  preferido: string | undefined;
  onVolver: () => void;
}) {
  const router = useRouter();
  const id = contrato.id;
  const activo = contrato.estado === 'ACTIVO';
  const cuenta = useEstadoCuentaInquilino(id);
  // Cerrado: solo con deuda se muestran los datos para pagar, y eso lo dice el panel.
  const panel = usePanelInquilino(id, !activo);
  const deuda = (panel.data as { periodos_vencidos?: DeudaVencidaPanel } | undefined)
    ?.periodos_vencidos;
  const puede = puedeVerDatosDePago(contrato.estado, deuda?.cantidad ?? 0);
  const detalle = useContratoInquilino(id, puede);
  const noEncontrado = useRefrescarSiNoEncontrado(cuenta.error);

  const base = noEncontrado ? cuenta : cuenta.data === undefined ? cuenta : activo ? null : panel;
  if (noEncontrado || (base && base.data === undefined)) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={onVolver} />}>
        {noEncontrado ? (
          <ContratoNoEncontrado
            textoBoton="Ver mis contratos"
            onPress={() => router.push('/mis-contratos')}
          />
        ) : base?.isPending ? (
          <EsqueletoV2 filas={3} />
        ) : (
          <ErrorConReintento error={base?.error} onReintentar={() => void base?.refetch()} />
        )}
      </Pantalla>
    );
  }

  const periodo = periodoInicial(cuenta.data?.periodos ?? [], contrato.estado, [preferido]);
  if (!puede || periodo === null) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={onVolver} />}>
        <EstadoVacio
          dibujo="medalla"
          titulo="No tienes nada por pagar"
          detalle="Cuando te toque pagar un mes, verás aquí cómo hacerlo."
        />
      </Pantalla>
    );
  }

  const arrendador = detalle.data?.arrendador;
  const nombre = arrendador ? primerNombre(arrendador.nombre) : null;
  const llave = arrendador?.llave_breb ?? null;
  const recaudo = detalle.data?.datos_recaudo ?? null;
  const mes = nombreDelMes(periodo.periodo).toLowerCase();
  const conReferencia = Boolean(periodo.referencia);

  return (
    <Pantalla
      cabecera={
        <CabeceraCifra
          onVolver={onVolver}
          frase={
            periodo.montoAprobadoCentavos > 0 ? `Te faltan de ${mes}` : `Arriendo de ${mes}`
          }
          cifra={centavosAPesosTexto(montoSugerido(periodo))}
          explicacion={lineaDelMes(periodo, hoyBogota())}
        />
      }
      pie={
        <Boton
          titulo="Ya pagué"
          detalle="Enviar el comprobante"
          onPress={() =>
            router.push({
              pathname: '/reportar-pago',
              params: { contratoId: id, periodo: diaDePeriodo(periodo.periodo) },
            } as Href)
          }
        />
      }
    >
      <Grupo testID="como-pagar">
        <Seccion>1. Transfiere desde tu banco</Seccion>
        {detalle.data === undefined ? (
          detalle.isPending ? (
            <EsqueletoV2 filas={2} />
          ) : (
            <ErrorConReintento
              error={detalle.error}
              onReintentar={() => void detalle.refetch()}
            />
          )
        ) : (
          <>
            {llave ? (
              <TarjetaLlave
                llave={llave}
                titular={arrendador?.nombre ?? ''}
                ceja={`A la llave Bre-B de ${nombreOArrendador(nombre)}`}
              />
            ) : null}
            {recaudo ? (
              <>
                <Apoyo>{llave ? 'O con estos datos' : AVISO_SIN_LLAVE}</Apoyo>
                <Copiable
                  testID="datos-recaudo"
                  texto={recaudo}
                  boton="Copiar los datos"
                  accessibilityLabel="Copiar datos de pago"
                  copiado="Datos copiados"
                  error="No pudimos copiar los datos."
                />
              </>
            ) : null}
            {!llave && !recaudo ? (
              <>
                <Cuerpo>{`Pregúntale a ${nombreOArrendador(nombre)} a dónde transferirle.`}</Cuerpo>
                <Contacto nombre={arrendador?.nombre ?? ''} telefono={arrendador?.telefono} />
              </>
            ) : null}
          </>
        )}
      </Grupo>
      {periodo.referencia ? (
        <Grupo>
          <Seccion>2. En la descripción escribe</Seccion>
          <Copiable
            key={periodo.referencia}
            testID="referencia-pago"
            grande
            texto={periodo.referencia}
            boton="Copiar la referencia"
            accessibilityLabel="Copiar referencia de pago"
            copiado="Referencia copiada"
            error="No pudimos copiar la referencia."
          />
        </Grupo>
      ) : null}
      <Grupo>
        <Seccion>{`${conReferencia ? 3 : 2}. Vuelve y envía el comprobante`}</Seccion>
        <Cuerpo color={v6.colores.apoyo}>
          {`Así ${nombreOArrendador(nombre)} sabe que pagaste. RentCheck no mueve tu plata.`}
        </Cuerpo>
      </Grupo>
    </Pantalla>
  );
}
