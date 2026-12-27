// Quien vive ahí: sus partes de los recibos que se reparten y de dónde salen (v6, pantallas 166 y 167). De los demás
// solo se muestra «Otra unidad» y su peso: nunca un nombre, una unidad ni un valor.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { esCodigo } from '../../../api/errores';
import type { MedioPago } from '../../../api/pagos';
import {
  marcarParteDada,
  type MiParte,
  type MotivoReclamo,
  reclamarParte,
} from '../../../api/reparto';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useMisPartes, useMisReglas } from '../../../consultas/reparto';
import { useErrorVigente } from '../../../consultas/envioVigente';
import { useEnvio } from '../../../consultas/useEnvio';
import { mesYAnio } from '../../../panel/presentacion';
import {
  aspectoParte,
  cuentaDeParte,
  MAXIMO_RECLAMO,
  MOTIVOS_RECLAMO,
  nombreDeQuien,
  textoMetodo,
  textoPeso,
} from '../../../servicios/reparto';
import { servicioConMayuscula, textoServicio } from '../../../servicios/textos';
import type { Comprobante } from '../../../utilidades/comprobante';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { useVolver } from '../../navegacion/useVolver';
import { SelectorComprobante } from '../../pagos/SelectorComprobante';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { FacturaCortada } from '../FacturaCortada';
import { GrupoCampos } from '../Formulario';
import { AvisoV6, Dato, Fila } from '../Listas';
import { BarraOpciones, OpcionConCirculo } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { TarjetaRecibo } from '../servicios/TarjetaRecibo';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { LoQueConto } from './LoQueConto';
import { MEDIOS_PARTE } from './ParteDeAlguien';
import { rutaMiParte, rutaMisPartes } from './rutas';

/** Todas, de la más reciente a la más vieja, y cómo se reparte cada servicio. */
export function MisPartes({ arriendo }: { arriendo: Arriendo }) {
  const { contratoId, otra } = arriendo;
  const router = useRouter();
  const volver = useVolver(rutaArriendo(arriendo, 'al-dia'));
  const partes = useMisPartes(contratoId);
  const reglas = useMisReglas(contratoId);
  useRefrescarAlEnfocar(partes);
  useRefrescarAlEnfocar(reglas);
  const [refrescando, setRefrescando] = useState(false);
  const lista = Array.isArray(partes.data) ? partes.data : undefined;
  const mias = Array.isArray(reglas.data) ? reglas.data : [];

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([partes.refetch(), reglas.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <Pantalla
      testID="mis-partes"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo="Los recibos que se reparten"
          bajada="Tu parte de cada uno"
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={lista !== undefined} />
      {lista === undefined ? (
        partes.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="tus partes" error={partes.error} onReintentar={() => void partes.refetch()} />
        )
      ) : lista.length === 0 ? (
        <EstadoVacio
          dibujo="factura"
          titulo="No te toca ningún recibo"
          detalle={`Cuando ${otra} reparta uno, aquí ves tu parte.`}
        />
      ) : (
        <Grupo>
          {lista.map((p) => {
            const aspecto = p.factura.anulada_en
              ? { texto: 'Anulado', tono: 'apoyo' as const }
              : aspectoParte(p, 'mio');
            return (
              <Fila
                key={p.factura.id}
                testID={`mi-parte-${p.factura.id}`}
                dibujo={textoServicio(p.factura.servicio).dibujo}
                titulo={`${textoServicio(p.factura.servicio).nombre}, ${centavosAPesosTexto(p.valor_centavos)}`}
                detalle={`${mesYAnio(p.factura.mes)}. ${aspecto.texto}`}
                tono={aspecto.tono}
                onPress={() => router.push(rutaMiParte(contratoId, p.factura.id))}
              />
            );
          })}
        </Grupo>
      )}
      {mias.length > 0 ? (
        <Grupo testID="mis-reglas">
          <Seccion>Cómo se reparte</Seccion>
          {mias.map((r) => (
            <View key={`${r.servicio}-${r.desde}`}>
              <Cuerpo>
                {`${servicioConMayuscula(r.servicio)}, ${textoMetodo(r.metodo)}${
                  r.rige_hoy ? '' : `, desde ${mesYAnio(r.desde).toLowerCase()}`
                }`}
              </Cuerpo>
              <Apoyo>
                {r.participantes
                  .map((q) => `${nombreDeQuien(q.quien, otra)}: ${textoPeso(r.metodo, q.peso)}`)
                  .join(' · ')}
              </Apoyo>
            </View>
          ))}
        </Grupo>
      ) : null}
    </Pantalla>
  );
}

/** Una parte, por su recibo: el id de la parte cambia cada vez que se reparte. */
function ConMiParte({
  arriendo,
  desdeParte = false,
  children,
}: {
  arriendo: Arriendo;
  /** Se abrió desde la parte: volver va a ella. */
  desdeParte?: boolean;
  children: (parte: MiParte, volver: () => void, renovar: () => Promise<MiParte | null>) => ReactNode;
}) {
  const { facturaId } = useLocalSearchParams<{ facturaId: string }>();
  const { contratoId } = arriendo;
  const volver = useVolver(
    desdeParte ? rutaMiParte(contratoId, facturaId) : rutaMisPartes(contratoId),
  );
  const consulta = useMisPartes(contratoId);
  useRefrescarAlEnfocar(consulta);
  const buscar = (datos: MiParte[] | undefined) =>
    Array.isArray(datos) ? (datos.find((p) => p.factura.id === facturaId) ?? null) : null;
  const parte = buscar(consulta.data);
  if (parte) {
    return (
      <>{children(parte, volver, async () => buscar((await consulta.refetch()).data))}</>
    );
  }
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Tu parte" onVolver={volver} />}>
      {Array.isArray(consulta.data) ? (
        <EstadoVacio
          dibujo="factura"
          titulo="De este recibo no te toca nada"
          detalle="Puede que el reparto haya cambiado."
          accion={{ titulo: 'Volver', onPress: volver }}
        />
      ) : consulta.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento que="tu parte" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      )}
    </Pantalla>
  );
}

export function MiParteDelRecibo({ arriendo }: { arriendo: Arriendo }) {
  return (
    <ConMiParte arriendo={arriendo}>
      {(parte, volver, renovar) => (
        <Detalle arriendo={arriendo} parte={parte} onVolver={volver} renovar={renovar} />
      )}
    </ConMiParte>
  );
}

function Detalle({
  arriendo,
  parte: p,
  onVolver,
  renovar,
}: {
  arriendo: Arriendo;
  parte: MiParte;
  onVolver: () => void;
  renovar: () => Promise<MiParte | null>;
}) {
  const { contratoId, otra } = arriendo;
  const router = useRouter();
  const envio = useEnvio('inquilino');
  const error = useErrorVigente(envio, p.estado);
  const [refrescando, setRefrescando] = useState(false);
  const [medio, setMedio] = useState<MedioPago | null>(null);
  const { factura } = p;
  const { de } = textoServicio(factura.servicio);
  const viva = factura.anulada_en === null;
  const aspecto = aspectoParte(p, 'mio');
  const cuenta = cuentaDeParte(p);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await renovar();
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <Pantalla
      testID="mi-parte"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraCifra
          onVolver={onVolver}
          frase={`Te toca ${de}, ${mesYAnio(factura.mes).toLowerCase()}`}
          cifra={centavosAPesosTexto(p.valor_centavos)}
          explicacion={
            viva
              ? [
                  aspecto.texto,
                  p.estado === 'POR_DAR' && factura.vence
                    ? `El recibo se paga hasta el ${formatearFechaLarga(factura.vence)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join('. ')
              : 'El recibo está anulado: tu parte ya no cuenta'
          }
        />
      }
      pie={
        !viva ? undefined : (
          <>
            {error ? <Aviso mensaje={error} /> : null}
            {p.estado === 'POR_DAR' ? (
              <Boton
                testID="ya-di-mi-parte"
                titulo="Ya di mi parte"
                detalle={
                  p.diferencia_centavos === p.valor_centavos
                    ? `${otra} confirma que la recibió`
                    : `Lo que faltaba: ${centavosAPesosTexto(p.diferencia_centavos)}`
                }
                cargando={envio.enviando}
                tituloCargando="Guardando…"
                onPress={() =>
                  void envio.enviar(() => marcarParteDada(contratoId, p.id, medio ?? undefined))
                }
              />
            ) : null}
            {p.estado === 'EN_RECLAMO' ? null : (
              <Boton
                testID="algo-no-cuadra"
                variante="secundario"
                titulo="Algo no me cuadra"
                deshabilitado={envio.enviando}
                onPress={() =>
                  router.push(
                    rutaArriendo(arriendo, 'reclamar', { facturaId: factura.id }),
                  )
                }
              />
            )}
          </>
        )
      }
    >
      <AvisoSinConexion hayDatos />
      {p.valor_anterior_centavos !== null && p.valor_anterior_centavos !== p.valor_centavos ? (
        <AvisoV6
          testID="parte-cambio"
          dibujo="factura"
          titulo="Tu parte cambió"
          texto={`Antes eran ${centavosAPesosTexto(p.valor_anterior_centavos)} y ahora son ${centavosAPesosTexto(p.valor_centavos)}.`}
        />
      ) : null}
      <Grupo>
        <Seccion>De dónde sale</Seccion>
        <FacturaCortada
          titulo={servicioConMayuscula(factura.servicio)}
          detalle={mesYAnio(factura.mes)}
          total={centavosAPesosTexto(factura.valor_centavos)}
          tiras={p.participantes.map((q, i) => ({
            clave: `${q.quien}-${i}`,
            nombre: nombreDeQuien(q.quien, otra),
            peso: textoPeso(p.metodo, q.peso),
            valor: q.quien === 'TU' ? centavosAPesosTexto(p.valor_centavos) : undefined,
            propia: q.quien === 'TU',
          }))}
        />
        <Cuerpo>{p.calculo}</Cuerpo>
        <Apoyo>Los nombres y los lugares de los demás no aparecen.</Apoyo>
      </Grupo>
      {cuenta || p.recibida_en || p.dicha_en ? (
        <Grupo>
          {cuenta ? <Dato nombre="Lo que has dado" valor={cuenta} /> : null}
          {p.dicha_en ? <Dato nombre="Dijiste que la diste" valor={formatearFechaLarga(p.dicha_en)} /> : null}
          {p.recibida_en ? (
            <Dato nombre={`${otra} la recibió`} valor={formatearFechaLarga(p.recibida_en)} />
          ) : null}
        </Grupo>
      ) : null}
      {viva && p.estado === 'POR_DAR' ? (
        <GrupoCampos titulo="¿Cómo la diste?" explicacion="Escógelo si ya la diste. Es opcional.">
          <BarraOpciones
            testID="medio-parte"
            rol="radio"
            accessibilityLabel="Cómo diste tu parte"
            opciones={MEDIOS_PARTE}
            activa={medio}
            onCambiar={setMedio}
          />
        </GrupoCampos>
      ) : null}
      {[...p.reclamos].reverse().map((r) => (
        <LoQueConto
          key={r.id}
          reclamo={r}
          titulo="Lo que contaste"
          quienResponde={otra}
          renovar={async () => (await renovar())?.reclamos.find((x) => x.id === r.id) ?? null}
        />
      ))}
      <TarjetaRecibo
        factura={factura}
        rol="inquilino"
        otra={otra}
        renovar={async () => (await renovar())?.factura ?? null}
      />
    </Pantalla>
  );
}

/** ¿Qué no te cuadra? (v6, pantalla 167). La parte queda en espera hasta que respondan. */
export function ReclamarMiParte({ arriendo }: { arriendo: Arriendo }) {
  return (
    <ConMiParte arriendo={arriendo} desdeParte>
      {(parte, volver) => <Reclamar arriendo={arriendo} parte={parte} onVolver={volver} />}
    </ConMiParte>
  );
}

function Reclamar({
  arriendo: { contratoId, otra },
  parte,
  onVolver,
}: {
  arriendo: Arriendo;
  parte: MiParte;
  onVolver: () => void;
}) {
  const envio = useEnvio('inquilino');
  const [motivo, setMotivo] = useState<MotivoReclamo | null>(null);
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState<Comprobante | null>(null);

  function enviar() {
    if (motivo === null) {
      envio.setError('Escoge qué no te cuadra.');
      return;
    }
    if (motivo === 'OTRO' && texto.trim() === '') {
      envio.setError('Cuenta qué pasa.');
      return;
    }
    void envio.enviar(() => reclamarParte(contratoId, parte.id, motivo, texto, foto), {
      alExito: onVolver,
      atender: (falla) => {
        // Ya lo había enviado y la respuesta se perdió: su parte dice que falta que le respondan.
        if (!esCodigo(falla, 'PARTE_EN_RECLAMO')) return false;
        onVolver();
        return true;
      },
    });
  }

  return (
    <Pantalla
      testID="reclamar"
      cabecera={
        <CabeceraTitulo
          titulo="¿Qué no te cuadra?"
          bajada={`Le llega a ${otra}, con la fecha de hoy`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="enviar-reclamo"
            titulo={`Enviar a ${otra}`}
            detalle="Tu parte queda en espera"
            cargando={envio.enviando}
            tituloCargando="Enviando…"
            onPress={enviar}
          />
        </>
      }
    >
      <View accessibilityRole="radiogroup">
        {MOTIVOS_RECLAMO.map((m) => (
          <OpcionConCirculo
            key={m.valor}
            testID={`motivo-${m.valor}`}
            titulo={m.etiqueta}
            detalle={m.detalle}
            elegida={m.valor === motivo}
            onElegir={() => {
              setMotivo(m.valor);
              envio.setError(null);
            }}
          />
        ))}
      </View>
      <CampoTexto
        etiqueta="Cuéntale"
        valor={texto}
        onCambio={(t) => {
          setTexto(t);
          envio.setError(null);
        }}
        ayuda={
          motivo === 'OTRO' ? 'Con «Otra cosa» es obligatorio.' : 'Por ejemplo: desde octubre somos dos.'
        }
        keyboardType="default"
        autoCapitalize="sentences"
        maxLength={MAXIMO_RECLAMO}
        multiline
      />
      <GrupoCampos titulo="Una foto (opcional)">
        <SelectorComprobante
          soloFoto
          que="reclamo"
          valor={foto}
          deshabilitado={envio.enviando}
          onCambio={(f) => {
            setFoto(f);
            envio.setError(null);
          }}
        />
      </GrupoCampos>
    </Pantalla>
  );
}
