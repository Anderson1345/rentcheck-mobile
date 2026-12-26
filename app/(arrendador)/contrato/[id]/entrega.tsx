import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { pudoLlegar } from '@/api/cliente';
import { enviarActa, guardarActa, listarActas, type ResumenActa } from '@/api/entrega';
import type { Momento } from '@/api/inventario';
import { CampoTexto } from '@/componentes/CampoTexto';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contador } from '@/componentes/v6/Contador';
import { textoFotos } from '@/componentes/v6/contratos/FotosPorZona';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { LoQueAnoto, pantallaDeFotos } from '@/componentes/v6/entrega/VerActa';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { Fila } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { type Arriendo, ConArriendo, rutaArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { useActa, useActas } from '@/consultas/entrega';
import { useFotosInventario } from '@/consultas/inventario';
import { useEnvio } from '@/consultas/useEnvio';
import { esMomento, laMasNueva, nombreDeActa, ultimaEnviada, yaRespondio } from '@/entrega/textos';

// Llaves, contadores y lo que haya que decir, antes de enviar la entrega o la devolución (`entrega-armar`). Las fotos se
// ponen en «Fotos de entrega».
export default function ArmarEntrega() {
  const { id, momento: pedido } = useLocalSearchParams<{ id: string; momento?: string }>();
  const momento: Momento = esMomento(pedido) ? pedido : 'ENTREGA';
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo={nombreDeActa(momento)}>
      {(arriendo) => <Cargar key={momento} arriendo={arriendo} momento={momento} />}
    </ConArriendo>
  );
}

function Cargar({ arriendo, momento }: { arriendo: Arriendo; momento: Momento }) {
  const consulta = useActas('arrendador', arriendo.contratoId);
  const volver = useVolver(pantallaDeFotos(arriendo));
  if (consulta.data === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={nombreDeActa(momento)} onVolver={volver} />}>
        {consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="la entrega"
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
      momento={momento}
      previa={laMasNueva(consulta.data, momento)}
      enviada={ultimaEnviada(consulta.data, momento)}
    />
  );
}

const JUEGOS_MAXIMO = 50;

function Armar({
  arriendo,
  momento,
  previa,
  enviada,
}: {
  arriendo: Arriendo;
  momento: Momento;
  previa: ResumenActa | null;
  enviada: ResumenActa | null;
}) {
  const router = useRouter();
  const { contratoId, otra, lugar } = arriendo;
  const envio = useEnvio('arrendador');
  const fotos = useFotosInventario(contratoId, momento);
  const entrega = momento === 'ENTREGA';
  const [juegos, setJuegos] = useState(previa?.juegos_de_llaves ?? 1);
  const [agua, setAgua] = useState(previa?.lectura_agua ?? '');
  const [luz, setLuz] = useState(previa?.lectura_luz ?? '');
  const [gas, setGas] = useState(previa?.lectura_gas ?? '');
  const [observacion, setObservacion] = useState(previa?.observacion ?? '');
  const [lista, setLista] = useState<{ id: string } | null>(null);
  /** La última enviada al abrir: si después de un envío sin respuesta hay otra, es esa. */
  const [antes] = useState(enviada?.id ?? null);
  const sinRespuesta = useRef(false);
  const cuantas = fotos.data?.length;

  if (lista) {
    return (
      <ResultadoAccion
        dibujo="camara"
        titulo={entrega ? 'La entrega quedó enviada' : 'La devolución quedó enviada'}
        acciones={
          <Boton
            titulo="Ver cómo quedó"
            onPress={() => router.replace(rutaArriendo(arriendo, 'acta', { actaId: lista.id }))}
          />
        }
      >
        <LineaResultado>{`${otra} mira las fotos y dice si está así. Si no responde, no cuenta como aceptada.`}</LineaResultado>
      </ResultadoAccion>
    );
  }

  const o = (texto: string) => texto.trim() || null;
  const guardar = () =>
    guardarActa(contratoId, momento, {
      juegos_de_llaves: juegos,
      lectura_agua: o(agua),
      lectura_luz: o(luz),
      lectura_gas: o(gas),
      observacion: o(observacion),
    });

  return (
    <Formulario
      titulo={`${nombreDeActa(momento)} de ${lugar}`}
      bajada={
        entrega
          ? `${otra} mira todo y dice si lo recibió así`
          : `${otra} mira todo y dice si quedó así`
      }
      respaldo={pantallaDeFotos(arriendo)}
      accion={{
        titulo: `Enviar a ${otra}`,
        detalle: 'Después no se puede cambiar, pero sí enviar otra',
        tituloCargando: 'Enviando…',
        deshabilitada: cuantas === 0,
        onPress: () =>
          void envio.enviar<{ id: string }>(
            async () => {
              // Guardar después de haberla enviado empezaría otra versión: primero se mira si ya llegó.
              if (sinRespuesta.current) {
                const ya = ultimaEnviada(await listarActas('arrendador', contratoId), momento);
                if (ya && ya.id !== antes) return ya;
              }
              await guardar();
              return enviarActa(contratoId, momento);
            },
            {
              alExito: setLista,
              atender: (falla) => {
                sinRespuesta.current ||= pudoLlegar(falla);
                return false;
              },
            },
          ),
      }}
      enviando={envio.enviando}
      error={envio.error}
      bajoElBoton={
        <Enlace
          testID="guardar-sin-enviar"
          titulo="Guardar y enviar después"
          deshabilitado={envio.enviando}
          onPress={() => void envio.enviar(guardar, { alExito: () => router.back() })}
        />
      }
    >
      {enviada && yaRespondio(enviada) ? (
        <LoQueYaRespondio arriendo={arriendo} actaId={enviada.id} />
      ) : null}
      <Fila
        testID="fotos-de-la-entrega"
        dibujo="camara"
        titulo={
          cuantas === undefined
            ? 'Las fotos'
            : cuantas === 0
              ? 'Faltan las fotos'
              : textoFotos(cuantas)
        }
        tono={cuantas === 0 ? 'rojo' : 'apoyo'}
        detalle={cuantas === 0 ? 'Sin fotos no se puede enviar' : 'Mirarlas o agregar más'}
        onPress={() =>
          router.push(rutaArriendo(arriendo, 'inventario', { momento, desde: 'entrega' }))
        }
      />
      <Contador
        testID="juegos-de-llaves"
        nombre={entrega ? 'Juegos de llaves que entregas' : 'Juegos de llaves que recibes'}
        unidad="juegos"
        valor={juegos}
        maximo={JUEGOS_MAXIMO}
        onCambiar={setJuegos}
      />
      <GrupoCampos titulo="Lo que marcan los contadores (opcional)">
        <CampoTexto
          etiqueta="Agua"
          valor={agua}
          onCambio={setAgua}
          keyboardType="number-pad"
          maxLength={40}
        />
        <CampoTexto
          etiqueta="Luz"
          valor={luz}
          onCambio={setLuz}
          keyboardType="number-pad"
          maxLength={40}
        />
        <CampoTexto
          etiqueta="Gas"
          valor={gas}
          onCambio={setGas}
          keyboardType="number-pad"
          maxLength={40}
        />
      </GrupoCampos>
      <CampoTexto
        etiqueta="¿Algo más? (opcional)"
        valor={observacion}
        onCambio={setObservacion}
        placeholder="Por ejemplo: la persiana de la sala no sube del todo."
        multiline
        maxLength={1000}
      />
    </Formulario>
  );
}

/** Al enviar otra versión, lo que ya contestó sigue a la vista. */
function LoQueYaRespondio({ arriendo, actaId }: { arriendo: Arriendo; actaId: string }) {
  const { data, refetch } = useActa('arrendador', arriendo.contratoId, actaId);
  return data ? (
    <LoQueAnoto
      acta={data}
      rol="arrendador"
      renovar={() => void refetch({ cancelRefetch: false })}
    />
  ) : null;
}
