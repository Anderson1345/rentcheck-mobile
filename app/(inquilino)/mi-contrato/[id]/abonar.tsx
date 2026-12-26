import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { SaldoAnterior } from '@/api/existente';
import type { ContratoInquilinoDetalle } from '@/api/inquilino';
import { type MedioPago, type PagoCreado, reportarPago } from '@/api/pagos';
import { Aviso } from '@/componentes/Aviso';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { SelectorComprobante } from '@/componentes/pagos/SelectorComprobante';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Copiable } from '@/componentes/v6/inquilino/Copiable';
import { EfectivoPorConfirmar } from '@/componentes/v6/inquilino/EfectivoPorConfirmar';
import { nombreOArrendador } from '@/componentes/v6/inquilino/formato';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import {
  CampoCuando,
  type Cuando,
  fechaDeCuando,
  Persona,
  type Quien,
} from '@/componentes/v6/pagos/CamposDePago';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { useSaldoAnterior } from '@/consultas/existente';
import { useDetalleInquilino } from '@/consultas/inquilino';
import { useMisPagos } from '@/consultas/pagos';
import { useEnvio } from '@/consultas/useEnvio';
import { primerNombre } from '@/pagos/presentacion';
import { AVISO_REEMPLAZO } from '@/pagos/reglas';
import { esSaldoAnterior } from '@/pagos/situacion';
import { BorradorIdempotente } from '@/utilidades/borradorIdempotente';
import type { Comprobante } from '@/utilidades/comprobante';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

const TITULO = 'Abonar al saldo de antes';

const MEDIOS: readonly { clave: MedioPago; etiqueta: string }[] = [
  { clave: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
  { clave: 'CONSIGNACION', etiqueta: 'Consignación' },
  { clave: 'EFECTIVO', etiqueta: 'Efectivo' },
];

// Contar un abono al saldo de antes. No es de ningún mes; en efectivo la foto es opcional y falta que quien arrienda
// diga que lo recibió.
export default function Abonar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato
      id={id}
      titulo={TITULO}
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
    >
      {(contrato) => <Carga contrato={contrato} />}
    </CargaContrato>
  );
}

function Carga({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const volver = useVolver('/pagos');
  const saldo = useSaldoAnterior('inquilino', contrato.contratoId);
  // Lo que faltaba al abrir: después de enviar, el refresco no cambia el formulario por otra pantalla.
  const [abierto, setAbierto] = useState<SaldoAnterior | null>(null);
  if (saldo.data && !abierto) setAbierto(saldo.data);
  if (!abierto) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {saldo.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="el saldo de antes" error={saldo.error} onReintentar={() => void saldo.refetch()} />
        )}
      </Pantalla>
    );
  }
  if (abierto.pendiente === 0) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        <EstadoVacio
          dibujo="medalla"
          titulo="No falta nada del saldo de antes"
          detalle="Tu cuenta sigue solo por meses."
        />
      </Pantalla>
    );
  }
  return <Campos contrato={contrato} saldo={abierto} onVolver={volver} />;
}

interface Errores {
  monto?: string;
  fecha?: string;
  quien?: string;
  foto?: string;
}

function Campos({
  contrato: c,
  saldo,
  onVolver,
}: {
  contrato: ContratoInquilinoDetalle;
  saldo: SaldoAnterior;
  onVolver: () => void;
}) {
  const router = useRouter();
  const envio = useEnvio('inquilino');
  const pagos = useMisPagos(c.contratoId);
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  const [monto, setMonto] = useState<number | null>(saldo.pendiente);
  const [medio, setMedio] = useState<MedioPago>('TRANSFERENCIA');
  const [cuando, setCuando] = useState<Cuando>('HOY');
  const [otroDia, setOtroDia] = useState(hoy);
  const [quien, setQuien] = useState<Quien>('SI');
  const [otra, setOtra] = useState('');
  const [foto, setFoto] = useState<Comprobante | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [enviado, setEnviado] = useState<PagoCreado | null>(null);

  const arrendador = c.arrendador ? primerNombre(c.arrendador.nombre) : null;
  const inicio = () => router.dismissTo('/mi-panel');
  if (enviado) {
    return enviado.medio === 'EFECTIVO' ? (
      <EfectivoPorConfirmar
        pago={enviado}
        nombre={arrendador}
        telefono={c.arrendador?.telefono}
        onVolver={inicio}
      />
    ) : (
      <ResultadoAccion
        dibujo="sobre"
        titulo="Listo, ya lo enviaste"
        acciones={
          <>
            <Boton titulo="Volver al inicio" onPress={inicio} />
            <Boton variante="secundario" titulo="Ver el saldo de antes" onPress={onVolver} />
          </>
        }
      >
        <LineaResultado>
          {`${arrendador ?? 'Tu arrendador'} recibe el aviso del abono. Cuando lo apruebe, te llega el recibo y baja lo que falta.`}
        </LineaResultado>
      </ResultadoAccion>
    );
  }

  const efectivo = medio === 'EFECTIVO';
  const minimo = c.fecha_inicio.slice(0, 10);
  const fecha = fechaDeCuando(cuando, hoy, otroDia);
  const porRevisar = pagos.data?.some((p) => esSaldoAnterior(p) && p.estado === 'PENDIENTE');
  const limpiar = (campo: keyof Errores) => {
    setErrores((e) => ({ ...e, [campo]: undefined }));
    envio.setError(null);
  };

  function enviar() {
    const nuevos: Errores = {};
    if (monto === null || monto < 1) nuevos.monto = 'Escribe cuánto abonaste.';
    else if (monto > saldo.pendiente) nuevos.monto = 'Es más de lo que falta.';
    if (fecha > hoy || fecha < minimo) {
      nuevos.fecha = `Escoge un día entre el ${formatearFechaLarga(minimo)} y hoy.`;
    }
    const recibidoPor = efectivo && quien === 'OTRA' ? otra.trim() : undefined;
    if (recibidoPor === '') nuevos.quien = 'Escribe a quién se la diste.';
    if (!efectivo && !foto) nuevos.foto = 'Pon la foto o el PDF del comprobante.';
    setErrores(nuevos);
    if (monto === null || Object.keys(nuevos).length > 0) return;
    const claveIdempotencia = borrador.claveParaEnvio(
      [c.contratoId, 'SALDO_ANTERIOR', monto, fecha, medio, recibidoPor],
      foto?.uri,
    );
    void envio.enviar(
      () =>
        reportarPago({
          contratoId: c.contratoId,
          periodo: null,
          montoCentavos: monto,
          fechaReportada: fecha,
          comprobante: foto,
          medio,
          recibidoPor,
          claveIdempotencia,
        }),
      {
        alExito: (pago) => {
          borrador.reiniciar();
          setEnviado(pago);
        },
      },
    );
  }

  return (
    <Pantalla
      testID="abonar-saldo"
      cabecera={
        <CabeceraTitulo
          titulo={TITULO}
          bajada={`Faltan ${centavosAPesosTexto(saldo.pendiente)}`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="enviar-abono"
            titulo={`Enviar a ${nombreOArrendador(arrendador)}`}
            detalle={efectivo ? 'Falta que diga si la recibió' : 'Confirma que le llegó'}
            cargando={envio.enviando}
            tituloCargando="Enviando…"
            onPress={enviar}
          />
        </>
      }
    >
      {porRevisar ? <Aviso tono="advertencia" mensaje={AVISO_REEMPLAZO} /> : null}
      <Grupo>
        <Seccion>¿Cómo pagaste?</Seccion>
        <BarraOpciones
          testID="medio"
          rol="radio"
          accessibilityLabel="Cómo pagaste"
          opciones={MEDIOS}
          activa={medio}
          onCambiar={(m) => {
            setMedio(m);
            setErrores({});
            envio.setError(null);
          }}
        />
      </Grupo>
      {!efectivo && c.datos_recaudo ? (
        <Grupo>
          <Seccion>Dónde se paga</Seccion>
          <Copiable
            testID="datos-recaudo"
            texto={c.datos_recaudo}
            boton="Copiar los datos"
            accessibilityLabel="Copiar datos de recaudo"
            copiado="Datos copiados"
            error="No pudimos copiar los datos."
          />
        </Grupo>
      ) : null}
      <CampoDinero
        etiqueta="¿Cuánto abonaste?"
        valorCentavos={monto}
        onCambio={(valor) => {
          setMonto(valor);
          limpiar('monto');
        }}
        error={errores.monto}
        ayuda="Puede ser una parte."
      />
      <CampoCuando
        accessibilityLabel="Cuándo pagaste"
        cuando={cuando}
        onCuando={(x) => {
          setCuando(x);
          limpiar('fecha');
        }}
        otroDia={otroDia}
        onOtroDia={(f) => {
          setOtroDia(f);
          limpiar('fecha');
        }}
        hoy={hoy}
        minimo={minimo}
        error={errores.fecha}
      />
      {efectivo ? (
        <Persona
          testID="a-quien"
          pregunta="¿A quién se la diste?"
          propia={`A ${nombreOArrendador(arrendador)}`}
          otra="A otra persona"
          elegida={quien}
          onElegir={(q) => {
            setQuien(q);
            limpiar('quien');
          }}
          texto={otra}
          onTexto={(t) => {
            setOtra(t);
            limpiar('quien');
          }}
          etiqueta="A quién se la diste"
          error={errores.quien}
        />
      ) : null}
      <Grupo>
        <Seccion>{efectivo ? '¿Te dio un recibo de papel?' : 'Sube la foto o el PDF'}</Seccion>
        <Apoyo>
          {efectivo
            ? 'Si te dio uno, ponle foto. Si no, envíalo así.'
            : 'El pantallazo de la transferencia o la foto del recibo de consignación.'}
        </Apoyo>
        <SelectorComprobante
          valor={foto}
          onCambio={(archivo) => {
            setFoto(archivo);
            limpiar('foto');
          }}
          deshabilitado={envio.enviando}
          error={errores.foto}
        />
      </Grupo>
    </Pantalla>
  );
}
