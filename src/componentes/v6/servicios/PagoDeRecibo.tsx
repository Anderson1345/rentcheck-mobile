// Un recibo que ya está: anotar que se le pagó a la empresa (o agregar el comprobante) y anularlo.
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { pudoLlegar } from '../../../api/cliente';
import {
  anularFactura,
  type FacturaServicio,
  type MotivoAnulacionFactura,
  pagarFactura,
  type Rol,
} from '../../../api/servicios';
import { useEnvio } from '../../../consultas/useEnvio';
import { sumarMeses } from '../../../contratos/fechasContrato';
import { mesYAnio } from '../../../panel/presentacion';
import { MOTIVOS_RECIBO, textoServicio } from '../../../servicios/textos';
import type { Comprobante } from '../../../utilidades/comprobante';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { SelectorComprobante } from '../../pagos/SelectorComprobante';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorDeEnvio } from '../ErrorDeEnvio';
import { PieDecision } from '../contratos/PieDecision';
import { EstadoVacio } from '../EstadoVacio';
import { GrupoCampos } from '../Formulario';
import { Pasos } from '../Listas';
import { OpcionConCirculo } from '../Opciones';
import { CampoCuando, type Cuando, fechaDeCuando } from '../pagos/CamposDePago';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';
import { Listo } from './SubirRecibo';

interface Props {
  factura: FacturaServicio;
  rol: Rol;
  /** Vacío en el recibo que se reparte (es del inmueble). */
  contratoId: string;
  otra: string | null;
  onVolver: () => void;
  /** Cómo se llama a dónde se vuelve. */
  volverA?: string;
}

const bajadaDe = (f: FacturaServicio) =>
  `${mesYAnio(f.mes)}, ${centavosAPesosTexto(f.valor_centavos)}`;

function YaNoSePuede({ titulo, onVolver }: { titulo: string; onVolver: () => void }) {
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="El recibo" onVolver={onVolver} />}>
      <EstadoVacio
        dibujo="recibosolo"
        titulo={titulo}
        accion={{ titulo: 'Volver', onPress: onVolver }}
      />
    </Pantalla>
  );
}

export function PagarRecibo({ factura, rol, contratoId, otra, onVolver, volverA }: Props) {
  const envio = useEnvio(rol);
  const [hoy] = useState(() => hoyBogota());
  const [cuando, setCuando] = useState<Cuando>('HOY');
  const [otroDia, setOtroDia] = useState(hoy);
  const [comprobante, setComprobante] = useState<Comprobante | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [listo, setListo] = useState<FacturaServicio | null>(null);
  const [antes] = useState(factura.estado);
  // Se perdió la respuesta pero sí quedó: el recibo ya cambió. Se dice cómo quedó, no se pide otra vez.
  const quedo = listo ?? (pudoLlegar(envio.falla) && factura.estado !== antes ? factura : null);

  if (quedo) return <Listo factura={quedo} otra={otra} onVolver={onVolver} volverA={volverA} />;
  if (factura.anulada_en) return <YaNoSePuede titulo="Este recibo está anulado" onVolver={onVolver} />;
  if (factura.estado === 'PAGADO') {
    return <YaNoSePuede titulo="Ya está anotado que se pagó" onVolver={onVolver} />;
  }
  // La fecha ya está dicha: solo falta el comprobante.
  const soloComprobante = factura.estado === 'POR_CONFIRMAR';
  const minimo = sumarMeses(`${factura.mes}-01`, -2);
  const fecha = fechaDeCuando(cuando, hoy, otroDia);

  function guardar() {
    if (!soloComprobante && (fecha > hoy || fecha < minimo)) {
      setError(`Escoge un día entre el ${formatearFechaLarga(minimo)} y hoy.`);
      return;
    }
    if (soloComprobante && comprobante === null) {
      envio.setError('Pon el comprobante del pago.');
      return;
    }
    void envio.enviar(
      () =>
        pagarFactura(rol, contratoId, factura.id, soloComprobante ? null : fecha, comprobante),
      { alExito: setListo },
    );
  }

  return (
    <Pantalla
      testID="pagar-recibo"
      cabecera={
        <CabeceraTitulo
          titulo={
            soloComprobante
              ? 'Agrega el comprobante'
              : `¿Cuándo se pagó ${textoServicio(factura.servicio).con}?`
          }
          bajada={bajadaDe(factura)}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="guardar-pago-recibo"
            titulo="Guardar"
            cargando={envio.enviando}
            tituloCargando="Guardando…"
            onPress={guardar}
          />
        </>
      }
    >
      {soloComprobante ? null : (
        <CampoCuando
          pregunta="Se pagó"
          cuando={cuando}
          onCuando={(c) => {
            setCuando(c);
            setError(undefined);
          }}
          otroDia={otroDia}
          onOtroDia={(d) => {
            setOtroDia(d);
            setError(undefined);
          }}
          hoy={hoy}
          minimo={minimo}
          error={error}
        />
      )}
      <GrupoCampos
        titulo="El comprobante del pago"
        explicacion={
          soloComprobante
            ? undefined
            : rol === 'inquilino'
              ? `Si no lo tienes, ${otra} lo confirma.`
              : 'Es opcional.'
        }
      >
        <SelectorComprobante
          valor={comprobante}
          deshabilitado={envio.enviando}
          onCambio={(f) => {
            setComprobante(f);
            envio.setError(null);
          }}
        />
      </GrupoCampos>
    </Pantalla>
  );
}

export function AnularRecibo({
  factura,
  rol,
  contratoId,
  otra,
  onVolver,
  avisos,
}: Props & {
  /** Qué más pasa (el que se reparte avisa a cada persona). */
  avisos?: ReactNode;
}) {
  const envio = useEnvio(rol);
  const [motivo, setMotivo] = useState<MotivoAnulacionFactura | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [entiendo, setEntiendo] = useState(false);
  const { con, de } = textoServicio(factura.servicio);
  if (factura.anulada_en) return <YaNoSePuede titulo="Este recibo está anulado" onVolver={onVolver} />;

  function anular() {
    const texto = mensaje.trim();
    if (motivo === null) {
      envio.setError('Escoge por qué lo anulas.');
      return;
    }
    if (motivo === 'OTRO' && texto === '') {
      envio.setError('Escribe por qué lo anulas.');
      return;
    }
    void envio.enviar(
      () =>
        anularFactura(rol, contratoId, factura.id, {
          motivo,
          ...(texto ? { mensaje: texto } : {}),
        }),
      { alExito: onVolver },
    );
  }

  return (
    <Pantalla
      testID="anular-recibo"
      cabecera={
        <CabeceraTitulo
          titulo={`¿Por qué anulas el recibo ${de}?`}
          bajada={bajadaDe(factura)}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          <ErrorDeEnvio envio={envio} rol={rol} contratoId={contratoId} />
          <PieDecision
            marcada={entiendo}
            onMarcar={setEntiendo}
            titulo="Anular el recibo"
            variante="rojo"
            enviando={envio.enviando}
            onConfirmar={anular}
          />
        </>
      }
    >
      <View accessibilityRole="radiogroup">
        {MOTIVOS_RECIBO.map((m) => (
          <OpcionConCirculo
            key={m.valor}
            testID={`motivo-${m.valor}`}
            titulo={m.etiqueta}
            elegida={m.valor === motivo}
            onElegir={() => {
              setMotivo(m.valor);
              envio.setError(null);
            }}
          />
        ))}
      </View>
      <CampoTexto
        etiqueta="Cuenta algo más"
        valor={mensaje}
        onCambio={(t) => {
          setMensaje(t);
          envio.setError(null);
        }}
        ayuda={motivo === 'OTRO' ? 'Con «Otro motivo» es obligatorio.' : 'Es opcional.'}
        keyboardType="default"
        autoCapitalize="sentences"
        maxLength={200}
        multiline
      />
      <Grupo>
        <Seccion>Qué va a pasar</Seccion>
        <Pasos
          pasos={[
            {
              dibujo: textoServicio(factura.servicio).dibujo,
              cuando: mesYAnio(factura.mes),
              que: `Este recibo deja de contar para ${con}`,
            },
            {
              dibujo: 'cuaderno',
              cuando: 'La historia',
              que: 'Dice que se anuló y por qué. No se borra',
            },
          ]}
        />
        {avisos}
      </Grupo>
    </Pantalla>
  );
}
