// Quien vive ahí mira la entrega foto por foto y la acepta, con notas o sin ellas. Lo que escribe se guarda solo. No
// responder no cuenta como aceptar, y una foto sin nota queda «Sin comentarios».
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  aceptarActa,
  type ActaEntrega,
  agregarFotoPropia,
  type FotoDeActa,
} from '../../../api/entrega';
import { esCodigo } from '../../../api/errores';
import type { ArchivoFoto } from '../../../api/inmuebles';
import { useActas } from '../../../consultas/entrega';
import { useEnvio } from '../../../consultas/useEnvio';
import {
  borrarNotas,
  conAlgo,
  deQuienSonLasNotas,
  GENERAL,
  MAXIMO_NOTA_ENTREGA,
  notasHuerfanas,
  notasParaEnviar,
  useNotas,
} from '../../../entrega/notas';
import { cualActa, ultimaEnviada } from '../../../entrega/textos';
import { useSesion } from '../../../sesion/SesionProvider';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import { useFotoLista } from '../../../utilidades/useFotoLista';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { OpcionesFoto } from '../../inmuebles/OpcionesFoto';
import { PortadaInmueble } from '../../inmuebles/PortadaInmueble';
import { Enlace, Pildora } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { FotosPorZona } from '../contratos/FotosPorZona';
import { PieDecision } from '../contratos/PieDecision';
import { Esqueleto } from '../Esqueleto';
import { HojaInferior } from '../HojaInferior';
import { AvisoV6 } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { LoDemas } from './VerActa';

const SIN_ZONA = 'Otro';

export function ResponderActa({
  arriendo,
  acta,
  cambio,
  renovar,
  onVolver,
}: {
  arriendo: Arriendo;
  acta: ActaEntrega;
  cambio: boolean;
  renovar: () => void;
  onVolver: () => void;
}) {
  const router = useRouter();
  const { contratoId, otra } = arriendo;
  const { usuario } = useSesion();
  const { notas, cambiar } = useNotas(usuario?.id ?? '', contratoId, acta.momento);
  const actas = useActas('inquilino', contratoId);
  const envio = useEnvio('inquilino');
  const [entiendo, setEntiendo] = useState(false);
  /** La foto que se está anotando. */
  const [anotando, setAnotando] = useState<FotoDeActa | typeof GENERAL | null>(null);
  const entrega = acta.momento === 'ENTREGA';

  /** Llegó una versión más nueva: se abre esa. Las notas siguen en las fotos que siguen. */
  function alCambiar(falla: unknown): boolean {
    if (!esCodigo(falla, 'ENTREGA_CAMBIO', 'FOTO_DE_OTRA_ENTREGA')) return false;
    void (async () => {
      const nueva = ultimaEnviada((await actas.refetch()).data, acta.momento);
      if (nueva && nueva.id !== acta.id) {
        router.replace(rutaArriendo(arriendo, 'acta', { actaId: nueva.id, cambio: '1' }));
      } else renovar();
    })();
    return true;
  }

  function aceptar() {
    if (!notas) return;
    void envio.enviar(() => aceptarActa(contratoId, acta.id, notasParaEnviar(notas, acta)), {
      alExito: () => {
        void borrarNotas(deQuienSonLasNotas(usuario?.id ?? '', contratoId, acta.momento));
        renovar();
      },
      atender: alCambiar,
    });
  }

  const cuantas = notas ? notasParaEnviar(notas, acta).length : 0;
  const perdidas = notas ? notasHuerfanas(notas, acta.fotos) : [];
  return (
    <Pantalla
      conBorrador
      testID="responder-acta"
      cabecera={
        <CabeceraTitulo
          titulo={entrega ? '¿Así recibiste el lugar?' : '¿Así quedó el lugar?'}
          bajada={`${cualActa(acta)}. Míralas con calma: después no se pueden cambiar`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <PieDecision
            marcada={entiendo}
            onMarcar={setEntiendo}
            titulo={entrega ? 'Aceptar la entrega' : 'Aceptar la devolución'}
            detalle={
              cuantas === 0 ? 'Sin notas' : `Con ${cuantas} ${cuantas === 1 ? 'nota' : 'notas'}`
            }
            bloqueado={notas === null}
            enviando={envio.enviando}
            onConfirmar={aceptar}
          />
        </>
      }
    >
      <AvisoSinConexion hayDatos />
      {cambio ? (
        <AvisoV6
          testID="entrega-cambio"
          tono="ambar"
          dibujo="camara"
          titulo={`${otra} envió una versión más nueva`}
          texto="Mírala otra vez. Tus notas siguen en las fotos que no cambiaron."
        />
      ) : null}
      {perdidas.length > 0 ? (
        <Grupo testID="notas-sin-foto">
          <Cuerpo>
            {perdidas.length === 1
              ? 'Esta nota era de una foto que ya no está. Si todavía sirve, escríbela otra vez:'
              : 'Estas notas eran de fotos que ya no están. Si todavía sirven, escríbelas otra vez:'}
          </Cuerpo>
          {perdidas.map((t) => (
            <Apoyo key={t}>{`«${t}»`}</Apoyo>
          ))}
        </Grupo>
      ) : null}
      {notas === null ? (
        <Esqueleto filas={3} />
      ) : (
        <Fotos
          fotos={acta.fotos}
          textoDe={(id) => {
            const nota = notas[id];
            if (!conAlgo(nota)) return null;
            const texto = nota.texto.trim();
            // Una foto propia es de la versión donde se puso: en otra hay que ponerla de nuevo.
            const sigue = acta.fotos_del_inquilino.some((f) => f.id === nota.fotoPropiaId);
            if (nota.fotoPropiaId === null || sigue) return texto || 'Con una foto tuya';
            return [texto, 'Vuelve a poner tu foto'].filter(Boolean).join('. ');
          }}
          onAnotar={setAnotando}
          renovar={renovar}
        />
      )}
      <LoDemas acta={acta} />
      {acta.fotos_del_inquilino.length > 0 ? (
        <Grupo>
          <Seccion>Tus fotos</Seccion>
          <FotosPorZona fotos={acta.fotos_del_inquilino} onRenovar={renovar} />
        </Grupo>
      ) : null}
      {notas && conAlgo(notas[GENERAL]) ? (
        <Cuerpo>{`«${notas[GENERAL].texto.trim()}»`}</Cuerpo>
      ) : null}
      <Boton
        testID="anotar-general"
        variante="secundario"
        icono="mas"
        titulo="Anotar algo más o poner una foto"
        onPress={() => setAnotando(GENERAL)}
      />
      <Apoyo>
        Si algo no está como dice, anótalo. Lo que no lleve nota queda «Sin comentarios».
      </Apoyo>
      <HojaInferior
        conBorrador
        visible={anotando !== null}
        onCerrar={() => setAnotando(null)}
        accessibilityLabel="Anotar algo"
        testID="hoja-nota"
      >
        {anotando !== null && notas !== null ? (
          <Nota
            key={anotando === GENERAL ? GENERAL : anotando.id}
            contratoId={contratoId}
            acta={acta}
            zona={anotando === GENERAL ? null : anotando.zona}
            texto={notas[anotando === GENERAL ? GENERAL : anotando.id]?.texto ?? ''}
            conFoto={acta.fotos_del_inquilino.some(
              (f) => f.id === notas[anotando === GENERAL ? GENERAL : anotando.id]?.fotoPropiaId,
            )}
            onCambiar={(parcial) => cambiar(anotando === GENERAL ? GENERAL : anotando.id, parcial)}
            onListo={() => setAnotando(null)}
            atender={(falla) => {
              const cambio = alCambiar(falla);
              if (cambio) setAnotando(null);
              return cambio;
            }}
            renovar={renovar}
          />
        ) : null}
      </HojaInferior>
    </Pantalla>
  );
}

function Fotos({
  fotos,
  textoDe,
  onAnotar,
  renovar,
}: {
  fotos: readonly FotoDeActa[];
  textoDe: (id: string) => string | null;
  onAnotar: (foto: FotoDeActa) => void;
  renovar: () => void;
}) {
  // Con letra grande «Cambiar la nota» no cabe en media pantalla.
  const deAUna = useWindowDimensions().fontScale > 1.25;
  return (
    <View testID="foto-por-foto" style={estilos.cuadricula}>
      {fotos.map((f, i) => {
        const nota = textoDe(f.id);
        return (
          <View key={f.id} style={deAUna ? estilos.entera : estilos.media}>
            <PortadaInmueble
              url={f.foto_url}
              variante="cuadro"
              inmuebleId={`inventario:${f.id}`}
              descripcion={`Foto de ${f.zona}`}
              alFallarUrl={renovar}
              ampliable
            />
            <Seccion>{f.zona}</Seccion>
            {nota ? <Apoyo>{`«${nota}»`}</Apoyo> : null}
            <Pildora
              testID={`anotar-${f.id}`}
              icono={nota ? 'editar' : 'mas'}
              titulo={nota ? 'Cambiar' : 'Anotar algo'}
              accessibilityLabel={`${nota ? 'Cambiar la nota' : 'Anotar algo'} de ${f.zona}, foto ${i + 1} de ${fotos.length}`}
              onPress={() => onAnotar(f)}
              style={estilos.pildora}
            />
          </View>
        );
      })}
    </View>
  );
}

function Nota({
  contratoId,
  acta,
  zona,
  texto,
  conFoto,
  onCambiar,
  onListo,
  atender,
  renovar,
}: {
  contratoId: string;
  acta: ActaEntrega;
  zona: string | null;
  texto: string;
  conFoto: boolean;
  onCambiar: (parcial: { texto?: string; fotoPropiaId?: string | null }) => void;
  onListo: () => void;
  atender: (falla: unknown) => boolean;
  renovar: () => void;
}) {
  const envio = useEnvio('inquilino');
  const [borrador] = useState(() => new BorradorIdempotente());
  const fotoLista = useFotoLista();
  /** La que falta por guardar: se puede repetir sin volver a tomarla. */
  const [ultima, setUltima] = useState<ArchivoFoto | null>(null);

  function subir(archivo: ArchivoFoto) {
    setUltima(archivo);
    const antes = new Set(acta.fotos_del_inquilino.map((f) => f.id));
    void envio.enviar(
      async () => {
        const foto = await fotoLista(archivo);
        const clave = borrador.claveParaEnvio([acta.id, zona], archivo.uri);
        return agregarFotoPropia(contratoId, acta.id, zona ?? SIN_ZONA, foto, clave);
      },
      {
        alExito: (nueva) => {
          borrador.reiniciar();
          setUltima(null);
          const suya = nueva.fotos_del_inquilino.find((f) => !antes.has(f.id));
          onCambiar({ fotoPropiaId: suya?.id ?? null });
          renovar();
        },
        atender,
      },
    );
  }

  return (
    <View style={estilos.hoja}>
      <Seccion>{zona ? `¿Qué ves en ${zona}?` : '¿Algo más?'}</Seccion>
      <CampoTexto
        etiqueta="Tu nota"
        valor={texto}
        onCambio={(t) => onCambiar({ texto: t })}
        multiline
        maxLength={MAXIMO_NOTA_ENTREGA}
      />
      {conFoto ? <Aviso tono="exito" mensaje="Tu foto ya quedó guardada." /> : null}
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {envio.error && ultima ? (
        <Enlace alInicio titulo="Probar otra vez" onPress={() => subir(ultima)} />
      ) : null}
      {envio.enviando ? (
        <Aviso tono="informacion" mensaje="Guardando la foto…" />
      ) : (
        <OpcionesFoto onElegida={subir} />
      )}
      <Boton testID="nota-lista" titulo="Listo" deshabilitado={envio.enviando} onPress={onListo} />
    </View>
  );
}

const estilos = StyleSheet.create({
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 20 },
  media: { width: '48%', gap: 6 },
  entera: { width: '100%', gap: 6 },
  pildora: { alignSelf: 'flex-start' },
  hoja: { gap: 14 },
});
