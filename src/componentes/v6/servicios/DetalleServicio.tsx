// Un servicio en un mes: sus recibos y lo que puede hacer quien mira.
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { pudoLlegar } from '../../../api/cliente';
import {
  type FacturaServicio,
  pagarFactura,
  type ServicioAlDia,
  type TipoServicio,
} from '../../../api/servicios';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useAlDia } from '../../../consultas/servicios';
import { useEnvio } from '../../../consultas/useEnvio';
import { mesYAnio } from '../../../panel/presentacion';
import {
  aspectoAlDia,
  esAlDia,
  loManeja,
  puedeSubir,
  servicioConMayuscula,
  textoModo,
  textoServicio,
} from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { Grupo, Pantalla } from '../Pantalla';
import { Cuerpo } from '../Textos';
import { rutaCompartido, rutaMiParte, rutaServicioCompartido } from '../reparto/rutas';
import { type Arriendo, rutaArriendo, rutaMes } from './ConArriendo';
import { quienDijo, TarjetaRecibo } from './TarjetaRecibo';

const TEMA = { verde: 'menta', rojo: 'rojoSuave', azul: 'azulSuave', apoyo: 'gris' } as const;

export function DetalleServicio({ arriendo }: { arriendo: Arriendo }) {
  const { rol, contratoId, otra } = arriendo;
  const router = useRouter();
  const { servicio, mes } = useLocalSearchParams<{ servicio: TipoServicio; mes: string }>();
  const volver = useVolver(rutaMes(arriendo, mes));
  const consulta = useAlDia(rol, contratoId, mes);
  useRefrescarAlEnfocar(consulta);
  const [refrescando, setRefrescando] = useState(false);
  const texto = textoServicio(servicio);
  const alDia = esAlDia(consulta.data) ? consulta.data : undefined;
  const s = alDia?.servicios.find((x) => x.servicio === servicio);

  if (!s) {
    return (
      <Pantalla
        cabecera={<CabeceraTitulo titulo={texto.nombre} bajada={mesYAnio(mes)} onVolver={volver} />}
      >
        {alDia ? (
          <EstadoVacio
            dibujo={texto.dibujo}
            titulo={`Falta decir quién paga ${texto.con}`}
            detalle={
              rol === 'arrendador'
                ? 'Se dice una vez y vale para todos los meses.'
                : `Lo dice ${otra}.`
            }
            accion={
              arriendo.inmuebleId === null
                ? undefined
                : {
                    titulo: 'Decir quién paga',
                    onPress: () =>
                      router.push({
                        pathname: '/inmueble/[id]/unidad/[unidadId]/quien-paga',
                        params: { id: arriendo.inmuebleId, unidadId: arriendo.unidadId, servicio },
                      } as unknown as Href),
                  }
            }
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="el servicio" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }
  const renovar = async (id: string): Promise<FacturaServicio | null> => {
    const { data } = await consulta.refetch();
    return (
      data?.servicios.flatMap((x) => x.facturas).find((f) => f.id === id) ?? null
    );
  };
  const aspecto = aspectoAlDia(s.estado, rol);
  const sube = puedeSubir(rol, s.modo);
  const subir = () => router.push(rutaArriendo(arriendo, 'subir-recibo', { servicio, mes }));

  return (
    <Pantalla
      testID="detalle-servicio"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraMomento
          tema={TEMA[aspecto.tono]}
          dibujo={texto.dibujo}
          titulo={servicioConMayuscula(servicio)}
          bajada={`${mesYAnio(mes)}. ${aspecto.texto}`}
          onVolver={volver}
        />
      }
      pie={
        sube && s.facturas.length === 0 ? (
          <Boton testID="subir-recibo" titulo="Subir el recibo" icono="camara" onPress={subir} />
        ) : s.modo === 'SE_REPARTE' && arriendo.inmuebleId !== null ? (
          <Boton
            testID="ver-compartido"
            titulo="Recibos que se reparten"
            onPress={() => router.push(rutaServicioCompartido(arriendo.inmuebleId!, servicio, mes))}
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      <Cuerpo>{explicacion(s, arriendo)}</Cuerpo>
      {s.facturas.map((f) => (
        <TarjetaRecibo key={f.id} factura={f} rol={rol} otra={otra} renovar={() => renovar(f.id)}>
          {f.compartida ? <VerReparto factura={f} arriendo={arriendo} /> : null}
          {loManeja(rol, f, s.modo) ? (
            <Acciones factura={f} arriendo={arriendo} mes={mes} />
          ) : null}
        </TarjetaRecibo>
      ))}
      {sube && s.facturas.length > 0 ? (
        <Enlace alInicio titulo="Subir otro recibo de este mes" onPress={subir} />
      ) : null}
    </Pantalla>
  );
}

function explicacion(s: ServicioAlDia, { rol, otra }: Arriendo): string {
  const { con } = textoServicio(s.servicio);
  if (s.modo === 'SE_REPARTE') {
    const parte =
      s.valor_centavos === null
        ? 'Todavía no hay un recibo repartido.'
        : `${rol === 'arrendador' ? `La parte de ${otra}` : 'Tu parte'} es ${centavosAPesosTexto(s.valor_centavos)}.`;
    return `Llega un solo recibo y se reparte. ${parte}`;
  }
  if (s.modo === 'VA_EN_EL_ARRIENDO') {
    return rol === 'arrendador'
      ? 'Va en el arriendo: le pagas tú a la empresa.'
      : `Va en el arriendo: le paga ${otra} a la empresa.`;
  }
  if (s.modo !== 'QUIEN_VIVE_AHI') return textoModo(s.modo);
  const paga = rol === 'arrendador' ? `${otra} le paga` : 'Le pagas';
  return s.facturas.length === 0
    ? `${paga} ${con} a la empresa. Nadie ha subido el recibo de este mes; eso no quiere decir que se deba.`
    : `${paga} ${con} a la empresa.`;
}

function VerReparto({ factura: f, arriendo }: { factura: FacturaServicio; arriendo: Arriendo }) {
  const router = useRouter();
  const { rol, contratoId, inmuebleId } = arriendo;
  return (
    <Boton
      testID={`ver-reparto-${f.id}`}
      variante="secundario"
      titulo={rol === 'arrendador' ? 'Ver cómo va el reparto' : 'Ver mi parte'}
      onPress={() =>
        router.push(
          rol === 'arrendador'
            ? rutaCompartido(f.id, null, { ...(inmuebleId ? { inmuebleId } : {}), mes: f.mes })
            : rutaMiParte(contratoId, f.id),
        )
      }
    />
  );
}

/** Lo que se puede hacer con un recibo según cómo va. */
export function Acciones({
  factura: f,
  arriendo,
  mes,
}: {
  factura: FacturaServicio;
  arriendo: Arriendo;
  mes: string;
}) {
  const { rol, contratoId, otra } = arriendo;
  const router = useRouter();
  const envio = useEnvio(rol);
  const params = { facturaId: f.id, servicio: f.servicio, mes };
  const irAPagar = () => router.push(rutaArriendo(arriendo, 'pago-recibo', params));
  // Quien vive ahí solo anula lo que subió.
  const anula = rol === 'arrendador' || f.subida_por === 'INQUILINO';
  return (
    <Grupo>
      {f.estado === 'FALTA' ? (
        <Boton
          testID={`ya-se-pago-${f.id}`}
          titulo="Ya se pagó"
          onPress={irAPagar}
        />
      ) : null}
      {f.estado === 'POR_CONFIRMAR' ? (
        rol === 'arrendador' ? (
          <Boton
            testID={`confirmar-${f.id}`}
            titulo="Confirmar que se pagó"
            detalle={`Lo dijo ${quienDijo(f.pago_anotado_por, rol, otra) ?? otra}, sin comprobante`}
            cargando={envio.enviando}
            tituloCargando="Confirmando…"
            onPress={() =>
              void envio.enviar(() => pagarFactura(rol, contratoId, f.id, null, null))
            }
          />
        ) : (
          <Boton
            testID={`comprobante-${f.id}`}
            variante="secundario"
            titulo="Agregar el comprobante"
            detalle={`O ${otra} lo confirma`}
            onPress={irAPagar}
          />
        )
      ) : null}
      {/* Si la respuesta se perdió pero quedó confirmado, ya se ve arriba: no se pide repetir. */}
      {envio.error && !(pudoLlegar(envio.falla) && f.estado === 'PAGADO') ? (
        <Aviso mensaje={envio.error} />
      ) : null}
      {anula ? (
        <Enlace
          alInicio
          titulo="Anular este recibo"
          deshabilitado={envio.enviando}
          onPress={() => router.push(rutaArriendo(arriendo, 'anular-recibo', params))}
        />
      ) : null}
    </Grupo>
  );
}
