// El recibo de un servicio (v6, pantallas 160 y 161): la foto, el valor y si ya se pagó. Sin lectura automática. Con
// foto y comprobante son dos envíos: si el segundo falla, el recibo ya quedó y solo se repite el comprobante.
import { type ReactNode, useState } from 'react';

import { detalleDeError, esCodigo, mensajeDeErrorEnvio } from '../../../api/errores';
import type { DestinoFactura, FacturaServicio, TipoServicio } from '../../../api/servicios';
import { ErrorComprobantePendiente, subirFactura } from '../../../consultas/servicios';
import { useEnvio, useRefrescarTodo } from '../../../consultas/useEnvio';
import { sumarMeses } from '../../../contratos/fechasContrato';
import { mesYAnio } from '../../../panel/presentacion';
import { servicioConMayuscula, textoServicio } from '../../../servicios/textos';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import type { Comprobante } from '../../../utilidades/comprobante';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { SelectorComprobante } from '../../pagos/SelectorComprobante';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { GrupoCampos } from '../Formulario';
import { AvisoV6 } from '../Listas';
import { BarraOpciones } from '../Opciones';
import { CampoCuando, type Cuando, fechaDeCuando } from '../pagos/CamposDePago';
import { Pantalla } from '../Pantalla';

interface Props {
  destino: DestinoFactura;
  servicio: TipoServicio;
  /** «AAAA-MM». */
  mes: string;
  /** Primer nombre de la otra parte; null en el que se reparte. */
  otra: string | null;
  bajada?: string;
  /** Escoger el servicio y el mes, si no vienen dados. */
  arriba?: ReactNode;
  onVolver: () => void;
  /** Abre uno que ya está; null si no se sabe cuál. */
  onVerRepetido: (facturaId: string | null) => void;
  /** Si guardar es solo el primer paso. */
  tituloGuardar?: string;
  /** En vez de la pantalla de «listo». */
  onListo?: (factura: FacturaServicio) => void;
}

interface Errores {
  valor?: string;
  pagado?: string;
  fecha?: string;
}

export function SubirRecibo({
  destino,
  servicio,
  mes,
  otra,
  bajada = mesYAnio(mes),
  arriba,
  onVolver,
  onVerRepetido,
  tituloGuardar = 'Guardar',
  onListo,
}: Props) {
  const { rol } = destino;
  const envio = useEnvio(rol);
  const refrescar = useRefrescarTodo(rol);
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  const [foto, setFoto] = useState<Comprobante | null>(null);
  const [valor, setValor] = useState<number | null>(null);
  const [pagado, setPagado] = useState<'si' | 'no' | null>(null);
  const [cuando, setCuando] = useState<Cuando>('HOY');
  const [otroDia, setOtroDia] = useState(hoy);
  const [comprobante, setComprobante] = useState<Comprobante | null>(null);
  const [vence, setVence] = useState('');
  const [mas, setMas] = useState(false);
  const [deuda, setDeuda] = useState<number | null>(null);
  const [numero, setNumero] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const [repetido, setRepetido] = useState<{ id: string | null; seguro: boolean } | null>(null);
  /** El recibo ya quedó y falta su comprobante. */
  const [aMedias, setAMedias] = useState<FacturaServicio | null>(null);
  const [listo, setListo] = useState<FacturaServicio | null>(null);

  const { con, de } = textoServicio(servicio);
  if (listo) return <Listo factura={listo} otra={otra} onVolver={onVolver} />;

  const minimo = sumarMeses(`${mes}-01`, -2);
  const fecha = fechaDeCuando(cuando, hoy, otroDia);
  const cambio = (campo?: keyof Errores) => {
    if (campo) setErrores((e) => ({ ...e, [campo]: undefined }));
    setRepetido(null);
    envio.setError(null);
  };

  function guardar(confirmarRepetida = false) {
    const nuevos: Errores = {};
    if (valor === null || valor < 1) nuevos.valor = 'Escribe cuánto dice el recibo.';
    if (pagado === null) nuevos.pagado = 'Di si ya se pagó.';
    if (pagado === 'si' && (fecha > hoy || fecha < minimo)) {
      nuevos.fecha = `Escoge un día entre el ${formatearFechaLarga(minimo)} y hoy.`;
    }
    setErrores(nuevos);
    if (valor === null || Object.values(nuevos).some(Boolean)) {
      envio.setError('Revisa lo que está marcado.');
      return;
    }
    const datos = {
      servicio,
      mes,
      valorCentavos: valor,
      deudaAnteriorCentavos: deuda,
      vence: pagado === 'no' && vence ? vence : null,
      numeroFactura: numero,
      pagadaEn: pagado === 'si' ? fecha : null,
      confirmarRepetida,
      foto,
      comprobante: pagado === 'si' ? comprobante : null,
    };
    // La clave es del contenido: reintentar no lo sube dos veces, tampoco al confirmar que es otro.
    const clave = borrador.claveParaEnvio(
      [
        servicio,
        mes,
        valor,
        deuda,
        datos.vence,
        numero.trim(),
        datos.pagadaEn,
        datos.comprobante?.uri,
      ],
      foto?.uri,
    );
    setRepetido(null);
    void envio.enviar(() => subirFactura(destino, datos, clave, aMedias), {
      alExito: (factura) => {
        borrador.reiniciar();
        if (onListo) onListo(factura);
        else setListo(factura);
      },
      atender: (falla) => {
        if (falla instanceof ErrorComprobantePendiente) {
          void refrescar();
          // El envío anterior sí había llegado: con comprobante, eso es que ya está pagado.
          if (esCodigo(falla.causa, 'FACTURA_YA_PAGADA')) {
            setListo({ ...falla.factura, estado: 'PAGADO', con_comprobante: true });
            return true;
          }
          setAMedias(falla.factura);
          envio.setError(mensajeDeErrorEnvio(falla.causa));
          return true;
        }
        if (esCodigo(falla, 'POSIBLE_FACTURA_REPETIDA', 'FACTURA_REPETIDA')) {
          setRepetido({
            id: detalleDeError(falla, 'factura_id'),
            seguro: esCodigo(falla, 'FACTURA_REPETIDA'),
          });
          return true;
        }
        return false;
      },
    });
  }

  if (aMedias) {
    return (
      <Pantalla
        testID="recibo-a-medias"
        cabecera={<CabeceraTitulo titulo={`El recibo ${de}`} bajada={bajada} />}
        pie={
          <>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="reintentar-comprobante"
              titulo="Subir el comprobante"
              cargando={envio.enviando}
              tituloCargando="Subiendo…"
              onPress={() => guardar()}
            />
            <Boton
              variante="secundario"
              titulo="Dejarlo para después"
              deshabilitado={envio.enviando}
              onPress={onVolver}
            />
          </>
        }
      >
        <AvisoV6
          tono="ambar"
          dibujo="recibosolo"
          titulo="El recibo ya quedó guardado"
          texto="Falta el comprobante de que se pagó. Sin él, el recibo sigue como pendiente de pago."
        />
      </Pantalla>
    );
  }

  return (
    <Pantalla
      testID="subir-recibo"
      cabecera={<CabeceraTitulo titulo={`El recibo ${de}`} bajada={bajada} onVolver={onVolver} />}
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          {repetido ? (
            <AvisoV6
              testID="recibo-repetido"
              tono="ambar"
              dibujo="factura"
              titulo={repetido.seguro ? 'Ese recibo ya está' : '¿Es el mismo recibo?'}
              texto={
                repetido.seguro
                  ? 'Hay uno con ese mismo número de factura.'
                  : `Ya hay uno ${de}, de ese mes y por ese valor.`
              }
            >
              <Boton
                variante="secundario"
                titulo="Ver el que ya está"
                onPress={() => onVerRepetido(repetido.id)}
              />
              {repetido.seguro ? null : (
                <Boton
                  testID="es-otro-recibo"
                  variante="secundario"
                  titulo="Es otro, guardarlo"
                  icono="visto"
                  onPress={() => guardar(true)}
                />
              )}
            </AvisoV6>
          ) : (
            <Boton
              testID="guardar-recibo"
              titulo={tituloGuardar}
              detalle={otra ? `${otra} también lo ve` : undefined}
              icono="visto"
              cargando={envio.enviando}
              tituloCargando="Guardando…"
              onPress={() => guardar()}
            />
          )}
        </>
      }
    >
      {arriba}
      <GrupoCampos titulo="La foto del recibo" explicacion="Es opcional, pero ayuda si hay una duda.">
        <SelectorComprobante
          que="recibo"
          valor={foto}
          deshabilitado={envio.enviando}
          onCambio={(f) => {
            setFoto(f);
            cambio();
          }}
        />
      </GrupoCampos>
      <CampoDinero
        etiqueta="Valor"
        valorCentavos={valor}
        onCambio={(v) => {
          setValor(v);
          cambio('valor');
        }}
        error={errores.valor}
        ayuda="Lo de este mes, sin la deuda de antes."
      />
      <GrupoCampos titulo="¿Ya se le pagó a la empresa?">
        <BarraOpciones
          testID="ya-se-pago"
          rol="radio"
          accessibilityLabel="Ya se le pagó a la empresa"
          opciones={[
            { clave: 'si', etiqueta: 'Sí' },
            { clave: 'no', etiqueta: 'Todavía no' },
          ]}
          activa={pagado}
          onCambiar={(p) => {
            setPagado(p);
            cambio('pagado');
          }}
        />
        {errores.pagado ? <Aviso mensaje={errores.pagado} /> : null}
      </GrupoCampos>
      {pagado === 'si' ? (
        <>
          <CampoCuando
            accessibilityLabel="Qué día se pagó"
            cuando={cuando}
            onCuando={(c) => {
              setCuando(c);
              cambio('fecha');
            }}
            otroDia={otroDia}
            onOtroDia={(d) => {
              setOtroDia(d);
              cambio('fecha');
            }}
            hoy={hoy}
            minimo={minimo}
            error={errores.fecha}
          />
          <GrupoCampos
            titulo="El comprobante del pago"
            explicacion={
              rol === 'inquilino'
                ? `Si no lo tienes, ${otra} lo confirma.`
                : 'Es opcional.'
            }
          >
            <SelectorComprobante
              valor={comprobante}
              deshabilitado={envio.enviando}
              onCambio={(f) => {
                setComprobante(f);
                cambio();
              }}
            />
          </GrupoCampos>
        </>
      ) : null}
      {pagado === 'no' ? (
        <SelectorFecha
          etiqueta="¿Hasta cuándo se paga? (opcional)"
          valor={vence}
          hoy={hoy}
          onCambio={(f) => {
            setVence(f);
            cambio();
          }}
        />
      ) : null}
      {mas ? (
        <GrupoCampos>
          <CampoDinero
            etiqueta="Deuda de antes (opcional)"
            valorCentavos={deuda}
            onCambio={(v) => {
              setDeuda(v);
              cambio();
            }}
            ayuda="Si el recibo trae una. Va aparte y no se suma."
          />
          <CampoTexto
            etiqueta="Número de la factura (opcional)"
            valor={numero}
            onCambio={(t) => {
              setNumero(t);
              cambio();
            }}
            ayuda="Sirve para que el mismo recibo no entre dos veces."
            keyboardType="default"
            autoCapitalize="characters"
            maxLength={40}
          />
        </GrupoCampos>
      ) : (
        <Enlace
          alInicio
          titulo="Trae una deuda de antes o quiero poner el número"
          accessibilityLabel={`Más datos del recibo ${con}`}
          onPress={() => setMas(true)}
        />
      )}
    </Pantalla>
  );
}

/** Solo lo que respondió el servidor: subirlo no es lo mismo que estar pagado. */
export function Listo({
  factura,
  otra,
  onVolver,
  volverA = 'Volver a Todo al día',
}: {
  factura: FacturaServicio;
  otra: string | null;
  onVolver: () => void;
  volverA?: string;
}) {
  const { con, dibujo } = textoServicio(factura.servicio);
  const acciones = <Boton titulo={volverA} onPress={onVolver} />;
  if (factura.estado === 'PAGADO') {
    return (
      <ResultadoAccion
        dibujo={dibujo}
        titulo={`${servicioConMayuscula(factura.servicio)} ya está al día`}
        acciones={acciones}
      >
        <LineaResultado>
          {factura.foto_url || factura.con_comprobante
            ? 'Queda guardado aunque borres la foto del celular.'
            : 'Quedó anotado que ya se pagó.'}
        </LineaResultado>
      </ResultadoAccion>
    );
  }
  return (
    <ResultadoAccion
      dibujo={factura.estado === 'POR_CONFIRMAR' ? 'reloj' : 'recibosolo'}
      titulo={
        factura.estado === 'POR_CONFIRMAR'
          ? `Falta que ${otra ?? 'quien arrienda'} confirme`
          : 'El recibo quedó guardado'
      }
      acciones={acciones}
    >
      <LineaResultado>
        {factura.estado === 'POR_CONFIRMAR'
          ? 'Todavía no cuenta como pagado. Con el comprobante queda listo de una vez.'
          : `Falta pagar ${con}. Cuando se pague, lo dices aquí.`}
      </LineaResultado>
    </ResultadoAccion>
  );
}
