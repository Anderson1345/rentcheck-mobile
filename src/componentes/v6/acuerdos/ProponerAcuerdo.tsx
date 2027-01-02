// Proponer un acuerdo de pago, u otro plazo, igual para los dos roles: qué cubre, cuántas cuotas y desde cuándo. Las
// cuotas, las fechas y la suma las da el servidor; aquí solo se escoge.
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  type Acuerdo,
  type AcuerdosDelContrato,
  proponerAcuerdo,
  type PropuestaDeAcuerdo,
} from '../../../api/acuerdos';
import { pudoLlegar } from '../../../api/cliente';
import { esCodigo, mensajeDeErrorEnvio } from '../../../api/errores';
import {
  aCubre,
  aEscritas,
  claveDeDeuda,
  comoIguales,
  cuotasPorPagar,
  escalones,
  nombreDeDeuda,
  textoCuotas,
  valorDeCuotas,
} from '../../../acuerdos/textos';
import { useAcuerdos, usePreviaDeAcuerdo } from '../../../consultas/acuerdos';
import { useEnvio } from '../../../consultas/useEnvio';
import { sumarMeses } from '../../../contratos/fechasContrato';
import { conMayuscula } from '../../../pagos/presentacion';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { useQuieto } from '../../../utilidades/useQuieto';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraTitulo } from '../Cabeceras';
import { Contador } from '../Contador';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { ErrorConReintento } from '../ErrorConReintento';
import { ErrorDeEnvio } from '../ErrorDeEnvio';
import { EscaleraDeCuotas } from '../EscaleraDeCuotas';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { GrupoCampos } from '../Formulario';
import { AvisoV6 } from '../Listas';
import { BarraOpciones, Casilla } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Seccion } from '../Textos';
import { PorMes } from './PorMes';
import { rutaAcuerdo } from './rutas';

const TITULO = 'Pagar en cuotas';
const MINIMO = 2;
const MAXIMO = 24;
const FIJAS = ['3', '4', '6'] as const;

export function ProponerAcuerdo({ arriendo, desde }: { arriendo: Arriendo; desde?: string }) {
  const { rol, contratoId, otra } = arriendo;
  const consulta = useAcuerdos(rol, contratoId);
  const volver = useVolver(rutaArriendo(arriendo, 'otros-cobros'));
  const datos = consulta.data;
  if (datos === undefined || datos.se_puede_cubrir.length === 0) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {datos !== undefined ? (
          <EstadoVacio
            dibujo="medalla"
            titulo="No hay nada para dividir en cuotas"
            detalle={
              rol === 'arrendador'
                ? `${otra} no debe nada que entre en un acuerdo.`
                : 'No debes nada que entre en un acuerdo.'
            }
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="lo que se debe"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }
  return (
    <Armar
      arriendo={arriendo}
      datos={datos}
      base={datos.acuerdos.find((a) => a.id === desde) ?? null}
      onVolver={volver}
    />
  );
}

interface Escrita {
  clave: number;
  valor: number | null;
  vence: string;
}

function Armar({
  arriendo,
  datos,
  base,
  onVolver,
}: {
  arriendo: Arriendo;
  datos: AcuerdosDelContrato;
  /** El acuerdo del que se parte. */
  base: Acuerdo | null;
  onVolver: () => void;
}) {
  const router = useRouter();
  const { rol, contratoId, otra } = arriendo;
  const envio = useEnvio(rol);
  const [hoy] = useState(() => hoyBogota());
  const [borrador] = useState(() => new BorradorIdempotente());
  // De uno que ya va, solo lo que falta por pagar.
  const [deBase] = useState(() => (base ? cuotasPorPagar(base, hoy) : []));
  const iguales = comoIguales(deBase);
  // Lo de un acuerdo que se quedó con una fecha pasada arranca otra vez en un mes.
  const buena = (fecha: string | undefined) => (fecha && fecha >= hoy ? fecha : sumarMeses(hoy, 1));

  // Viene escogido todo lo que se puede, a la vista. Lo del acuerdo vigente entra siempre.
  const [fuera, setFuera] = useState<ReadonlySet<string>>(() => {
    if (!base) return new Set();
    const de = new Set(base.cubiertos.map(claveDeDeuda));
    return new Set(
      datos.se_puede_cubrir
        .filter((d) => !d.en_acuerdo && !de.has(claveDeDeuda(d)))
        .map(claveDeDeuda),
    );
  });
  const [aMano, setAMano] = useState(deBase.length >= MINIMO && iguales === null);
  const [cantidad, setCantidad] = useState(iguales?.cantidad ?? 3);
  const [otraCantidad, setOtraCantidad] = useState(
    iguales !== null && !(FIJAS as readonly string[]).includes(String(iguales.cantidad)),
  );
  const [primera, setPrimera] = useState(() => buena(iguales?.primera));
  const [escritas, setEscritas] = useState<Escrita[]>(() =>
    deBase.length >= MINIMO && iguales === null
      ? aEscritas(deBase).map((c, i) => ({
          clave: i,
          valor: c.valor_centavos,
          vence: c.vence,
        }))
      : [],
  );
  const [error, setError] = useState<string | null>(null);
  const [cambio, setCambio] = useState(false);
  const [enviado, setEnviado] = useState<Acuerdo | null>(null);
  const [habia] = useState(() => new Set(datos.acuerdos.map((a) => a.id)));
  // Se perdió la respuesta pero sí llegó: la propuesta nueva ya está en la lista. Otra le llegaría repetida.
  const propuesto =
    enviado ??
    (pudoLlegar(envio.falla)
      ? (datos.acuerdos.find(
          (a) =>
            a.estado === 'PROPUESTO' &&
            !habia.has(a.id) &&
            (a.propuesto_por === 'ARRENDADOR') === (rol === 'arrendador'),
        ) ?? null)
      : null);

  const cubre = datos.se_puede_cubrir.filter((d) => d.en_acuerdo || !fuera.has(claveDeDeuda(d)));
  const cantidadQuieta = useQuieto(cantidad);
  // La de cuotas iguales también dice cuánto suma lo escogido, aunque se escriban a mano.
  const pareja: PropuestaDeAcuerdo | null =
    cubre.length > 0
      ? { cubre: cubre.map(aCubre), iguales: { cantidad: cantidadQuieta, primera } }
      : null;
  const completas = escritas.every((c) => c.valor !== null && c.valor > 0 && c.vence !== '');
  const manual: PropuestaDeAcuerdo | null =
    aMano && cubre.length > 0 && escritas.length > 0 && completas
      ? {
          cubre: cubre.map(aCubre),
          cuotas: escritas.map((c) => ({ valor_centavos: c.valor ?? 0, vence: c.vence })),
        }
      : null;
  const quieta = useQuieto(JSON.stringify(manual));
  const manualQuieta = quieta === 'null' ? null : (JSON.parse(quieta) as PropuestaDeAcuerdo);
  const previaPareja = usePreviaDeAcuerdo(rol, contratoId, pareja);
  const total = previaPareja.data?.total_centavos ?? null;
  const van = escritas.reduce((suma, c) => suma + (c.valor ?? 0), 0);
  const cuadra = total !== null && van === total;
  const previaManual = usePreviaDeAcuerdo(
    rol,
    contratoId,
    cuadra && quieta === JSON.stringify(manual) ? manualQuieta : null,
  );
  const consulta = aMano ? previaManual : previaPareja;
  // Lo que se propone es siempre lo que se está viendo.
  const alDia = aMano ? cuadra && quieta === JSON.stringify(manual) : cantidadQuieta === cantidad;
  const previa = alDia ? consulta.data : undefined;
  const propuesta = aMano ? manualQuieta : pareja;

  if (propuesto) {
    return (
      <ResultadoAccion
        dibujo="calendario"
        titulo={`${conMayuscula(otra)} recibe tu propuesta`}
        acciones={
          <Boton
            titulo="Ver cómo va"
            onPress={() => router.replace(rutaAcuerdo(arriendo, propuesto.id))}
          />
        }
      >
        <LineaResultado>
          Nada cambia hasta que la acepte. Mientras tanto la puedes retirar.
        </LineaResultado>
      </ResultadoAccion>
    );
  }

  const elegir = (clave: string) => {
    setFuera((f) => {
      const nuevo = new Set(f);
      if (!nuevo.delete(clave)) nuevo.add(clave);
      return nuevo;
    });
    envio.setError(null);
  };

  function escribirAMano() {
    // Se parte de lo que ya se ve; si no, de una por mes sin valor.
    if (escritas.length === 0) {
      setEscritas(
        previa
          ? aEscritas(previa.cuotas).map((c, i) => ({
              clave: i,
              valor: c.valor_centavos,
              vence: c.vence,
            }))
          : [0, 1].map((i) => ({ clave: i, valor: null, vence: sumarMeses(primera, i) })),
      );
    }
    setAMano(true);
    envio.setError(null);
  }

  function enviar() {
    if (cubre.length === 0) {
      setError('Escoge al menos una cosa.');
      return;
    }
    if (aMano && !cuadra) {
      setError('Las cuotas tienen que sumar lo que se debe.');
      return;
    }
    if (!previa || !propuesta) {
      setError('Espera a ver cómo quedan las cuotas.');
      return;
    }
    setError(null);
    setCambio(false);
    const cuerpo = { ...propuesta, huella: previa.huella };
    void envio.enviar(
      () => proponerAcuerdo(rol, contratoId, cuerpo, borrador.claveDe(cuerpo)),
      {
        alExito: setEnviado,
        atender: (falla) => {
          if (!esCodigo(falla, 'DEUDA_CAMBIO', 'NO_SE_DEBE')) return false;
          // La cuenta y la vista previa nuevas (las pide `useEnvio`) reemplazan a las que se veían; lo escogido sigue.
          setCambio(true);
          return true;
        },
      },
    );
  }

  const cuotas = previa?.cuotas ?? [];
  const { valor, salvo } = valorDeCuotas(cuotas);
  const arrendador = rol === 'arrendador';
  return (
    <Pantalla
      testID="proponer-acuerdo"
      cabecera={
        previa ? (
          <CabeceraCifra
            frase={`${arrendador ? `${conMayuscula(otra)} pagaría` : 'Pagarías'} ${textoCuotas(cuotas.length)} de`}
            cifra={centavosAPesosTexto(valor)}
            explicacion={`${salvo ? `${salvo}. ` : ''}Son ${centavosAPesosTexto(previa.total_centavos)} en total, sin intereses`}
            onVolver={onVolver}
          />
        ) : (
          <CabeceraTitulo titulo={TITULO} bajada="Así se vería cada cuota" onVolver={onVolver} />
        )
      }
      pie={
        <>
          {error ? <Aviso mensaje={error} /> : null}
          <ErrorDeEnvio envio={envio} rol={rol} contratoId={contratoId} />
          <Boton
            testID="proponer"
            titulo={`Proponérselo a ${otra}`}
            tituloCargando="Enviando…"
            cargando={envio.enviando}
            onPress={enviar}
          />
        </>
      }
    >
      {cambio ? (
        <AvisoV6
          testID="deuda-cambio"
          tono="ambar"
          dibujo="monedas"
          titulo="La cuenta cambió"
          texto="Estas son las cuotas con lo que se debe hoy. Míralas antes de proponerlas."
        />
      ) : null}
      {previa ? (
        <EscaleraDeCuotas cuotas={escalones(cuotas)} />
      ) : consulta.isFetching || !alDia ? (
        aMano && !cuadra ? null : (
          <Esqueleto filas={2} />
        )
      ) : consulta.isError ? (
        <>
          <ErrorDeEnvio
            envio={{ error: mensajeDeErrorEnvio(consulta.error, true), falla: consulta.error }}
            rol={rol}
            contratoId={contratoId}
          />
          {/* Lo que ese pago cubre se puede dejar para después. */}
          {esCodigo(consulta.error, 'PAGO_POR_REVISAR') ? (
            <Apoyo>También puedes quitar eso de lo que cubre el acuerdo.</Apoyo>
          ) : null}
        </>
      ) : null}

      {aMano ? (
        <CuotasAMano
          escritas={escritas}
          onCambiar={(nuevas) => {
            setEscritas(nuevas);
            setError(null);
          }}
          hoy={hoy}
          van={van}
          total={total}
          onIguales={() => setAMano(false)}
        />
      ) : (
        <GrupoCampos titulo="¿En cuántas cuotas?">
          <BarraOpciones
            testID="cuotas"
            rol="radio"
            accessibilityLabel="En cuántas cuotas"
            opciones={[
              ...FIJAS.map((n) => ({
                clave: n as string,
                etiqueta: n,
                etiquetaAccesible: `${n} cuotas`,
              })),
              { clave: 'OTRA', etiqueta: 'Otra' },
            ]}
            activa={otraCantidad ? 'OTRA' : String(cantidad)}
            onCambiar={(n) => {
              setOtraCantidad(n === 'OTRA');
              if (n !== 'OTRA') setCantidad(Number(n));
            }}
          />
          {otraCantidad ? (
            <Contador
              testID="otra-cantidad"
              nombre="Cuotas"
              unidad="cuotas"
              valor={cantidad}
              minimo={MINIMO}
              maximo={MAXIMO}
              onCambiar={setCantidad}
            />
          ) : null}
          <RespuestaPuesta
            testID="respuesta-primera"
            pregunta="La primera se paga el"
            respuesta={formatearFechaLarga(primera)}
          >
            {(cerrar) => (
              <SelectorFecha
                etiqueta="El día de la primera"
                valor={primera}
                hoy={hoy}
                minimo={hoy}
                onCambio={(f) => {
                  setPrimera(f);
                  cerrar();
                }}
              />
            )}
          </RespuestaPuesta>
          <Apoyo>Las demás, el mismo día de cada mes.</Apoyo>
          <Enlace alInicio testID="a-mano" titulo="Escribir cada cuota" onPress={escribirAMano} />
        </GrupoCampos>
      )}

      <Grupo testID="que-cubre">
        <Seccion>Qué cubre</Seccion>
        {datos.se_puede_cubrir.map((d) => {
          const clave = claveDeDeuda(d);
          return (
            <Casilla
              key={clave}
              testID={`cubre-${clave}`}
              titulo={`${nombreDeDeuda(d, hoy.slice(0, 4))}, ${centavosAPesosTexto(d.valor_centavos)}`}
              detalle={d.en_acuerdo ? 'Es del acuerdo de hoy: entra siempre' : undefined}
              valor={d.en_acuerdo || !fuera.has(clave)}
              deshabilitado={d.en_acuerdo}
              onCambiar={() => elegir(clave)}
            />
          );
        })}
      </Grupo>
      {previa ? (
        <PorMes meses={previa.por_mes} verbo={arrendador ? 'Pagaría' : 'Pagarías'} />
      ) : null}
      <AvisoV6
        dibujo="contrato"
        titulo="El contrato no cambia"
        texto="Es un acuerdo aparte sobre lo que ya se debe. Sin intereses."
      />
      {arrendador ? null : (
        <Enlace
          titulo="Mejor pagar todo"
          onPress={() =>
            router.push({ pathname: '/como-pagar', params: { contratoId } } as unknown as Href)
          }
        />
      )}
    </Pantalla>
  );
}

function CuotasAMano({
  escritas,
  onCambiar,
  hoy,
  van,
  total,
  onIguales,
}: {
  escritas: readonly Escrita[];
  onCambiar: (escritas: Escrita[]) => void;
  hoy: string;
  van: number;
  total: number | null;
  onIguales: () => void;
}) {
  const cambiar = (clave: number, parcial: Partial<Escrita>) =>
    onCambiar(escritas.map((c) => (c.clave === clave ? { ...c, ...parcial } : c)));
  const ultima = escritas[escritas.length - 1];
  const falta = total === null ? null : total - van;
  return (
    <GrupoCampos titulo="Cada cuota">
      {escritas.map((c, i) => (
        <View key={c.clave} testID={`cuota-escrita-${i + 1}`} style={{ gap: 12 }}>
          <CampoDinero
            etiqueta={`Cuota ${i + 1}`}
            valorCentavos={c.valor}
            onCambio={(valor) => cambiar(c.clave, { valor })}
          />
          <SelectorFecha
            etiqueta={`Qué día se paga la ${i + 1}`}
            valor={c.vence}
            hoy={hoy}
            minimo={i === 0 ? hoy : escritas[i - 1].vence}
            onCambio={(vence) => cambiar(c.clave, { vence })}
          />
          {escritas.length > MINIMO ? (
            <Enlace
              alInicio
              titulo="Quitarla"
              accessibilityLabel={`Quitar la cuota ${i + 1}`}
              onPress={() => onCambiar(escritas.filter((x) => x.clave !== c.clave))}
            />
          ) : null}
        </View>
      ))}
      {falta === null ? null : (
        <Aviso
          tono={falta === 0 ? 'exito' : 'advertencia'}
          mensaje={
            falta === 0
              ? `Suman ${centavosAPesosTexto(van)}, lo que se debe.`
              : falta > 0
                ? `Van ${centavosAPesosTexto(van)}. Faltan ${centavosAPesosTexto(falta)}.`
                : `Van ${centavosAPesosTexto(van)}. Sobran ${centavosAPesosTexto(-falta)}.`
          }
        />
      )}
      {escritas.length < MAXIMO ? (
        <Boton
          testID="otra-cuota"
          variante="secundario"
          icono="mas"
          titulo="Agregar una cuota"
          onPress={() =>
            onCambiar([
              ...escritas,
              {
                clave: Math.max(-1, ...escritas.map((c) => c.clave)) + 1,
                valor: falta !== null && falta > 0 ? falta : null,
                vence: sumarMeses(ultima?.vence || hoy, 1),
              },
            ])
          }
        />
      ) : null}
      <Enlace alInicio testID="iguales" titulo="Mejor cuotas iguales" onPress={onIguales} />
    </GrupoCampos>
  );
}
