import { type Href, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { actualizarFicha, type DatosFicha, type Ficha } from '@/api/ficha';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CampoTexto } from '@/componentes/CampoTexto';
import { SelectorFecha } from '@/componentes/contratos/SelectorFecha';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Formulario } from '@/componentes/v6/Formulario';
import { rutaUnidad } from '@/componentes/v6/inmuebles/puertas';
import { BarraOpciones, OpcionConCirculo } from '@/componentes/v6/Opciones';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { RespuestaPuesta } from '@/componentes/v6/RespuestaPuesta';
import { useFicha } from '@/consultas/ficha';
import { useEnvio } from '@/consultas/useEnvio';
import {
  aplica,
  cambiosDeFicha,
  type ErroresFicha,
  erroresFicha,
  esFicha,
  faltanAntesDeArrendar,
  seRespondeEnDatos,
  textoFaltan,
  type ValoresFicha,
  valoresDeFicha,
} from '@/ficha/reglas';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

type Administracion = NonNullable<DatosFicha['administracion']>;
type Parqueadero = NonNullable<DatosFicha['parqueadero']>;
type Respaldo = NonNullable<DatosFicha['respaldo_pedido']>;

const ADMINISTRACION: Record<Administracion, string> = {
  NO_HAY: 'No hay',
  INCLUIDA: 'Incluida',
  APARTE: 'Aparte',
};
const PARQUEADERO: Record<Parqueadero, string> = {
  NO_TIENE: 'No tiene',
  INCLUIDO: 'Incluido',
  APARTE: 'Aparte',
};
const SI_O_NO = [
  { clave: 'si', etiqueta: 'Sí' },
  { clave: 'no', etiqueta: 'No' },
] as const;
const INCLUIDOS_O_APARTE = [
  { clave: 'si', etiqueta: 'Incluidos' },
  { clave: 'no', etiqueta: 'Aparte' },
] as const;
const RESPALDO: Record<Respaldo, { titulo: string; detalle?: string }> = {
  CODEUDOR: { titulo: 'Codeudor o fiador', detalle: 'Alguien que responde si no pagan' },
  POLIZA: { titulo: 'Póliza', detalle: 'La paga una aseguradora' },
  NINGUNO: { titulo: 'Nada' },
};
const comoOpciones = <K extends string>(textos: Record<K, string>) =>
  (Object.keys(textos) as K[]).map((clave) => ({ clave, etiqueta: textos[clave] }));

const TITULO = 'Lo que preguntan antes de arrendar';

/** Lo que incluye y lo que pides: se responde una vez. Lo que falta queda abierto arriba; no se supone. */
export default function LoQuePreguntan() {
  const { id, unidadId, campo } = useLocalSearchParams<{ id: string; unidadId: string; campo?: string }>();
  const respaldo = rutaUnidad(id, unidadId, 'editar');
  const volver = useVolver(respaldo);
  const consulta = useFicha(id, unidadId);
  if (!esFicha(consulta.data)) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="los datos del lugar" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }
  // Lo que se está escribiendo no se cambia si la ficha se vuelve a pedir.
  return (
    <FormularioFicha
      ficha={consulta.data}
      primero={campo}
      respaldo={respaldo}
      guardar={(cambios) => actualizarFicha(id, unidadId, cambios)}
      alGuardar={volver}
    />
  );
}

type Campo = keyof DatosFicha;
type CampoNumero = 'metros_cuadrados' | 'numero_habitaciones' | 'numero_banos' | 'ocupantes_maximos' | 'piso';

interface Pregunta {
  campo: Campo;
  pregunta: string;
  respuesta: string | null;
  conListo?: boolean;
  abrir: (cerrar: () => void) => ReactNode;
}

function FormularioFicha({
  ficha: ultima,
  primero,
  respaldo,
  guardar,
  alGuardar,
}: {
  ficha: Ficha;
  /** El dato que se vino a responder (desde lo que falta para publicar): va de primero. */
  primero?: string;
  respaldo: Href;
  guardar: (cambios: ReturnType<typeof cambiosDeFicha>) => Promise<Ficha>;
  alGuardar: () => void;
}) {
  const [ficha] = useState(ultima);
  const [v, setV] = useState<ValoresFicha>(() => valoresDeFicha(ficha.datos));
  const [errores, setErrores] = useState<ErroresFicha>({});
  const envio = useEnvio('arrendador');
  const poner = <K extends keyof ValoresFicha>(campo: K, valor: ValoresFicha[K]) => {
    setV((actual) => ({ ...actual, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  function enviar() {
    const revisados = erroresFicha(v);
    setErrores(revisados);
    if (Object.values(revisados).some(Boolean)) {
      envio.setError('Revisa los datos marcados.');
      return;
    }
    const cambios = cambiosDeFicha(ficha.datos, v);
    if (Object.keys(cambios).length === 0) {
      alGuardar();
      return;
    }
    void envio.enviar(() => guardar(cambios), { alExito: alGuardar });
  }

  const numero = (campo: CampoNumero, pregunta: string): Pregunta => ({
    campo,
    pregunta,
    respuesta: v[campo].trim() ? `${v[campo].trim()}${campo === 'metros_cuadrados' ? ' m²' : ''}` : null,
    conListo: true,
    abrir: () => (
      <CampoTexto
        etiqueta={pregunta}
        valor={v[campo]}
        onCambio={(texto) => poner(campo, texto)}
        error={errores[campo]}
        ayuda={campo === 'metros_cuadrados' ? 'En metros cuadrados' : undefined}
        // Un sótano va en negativo.
        keyboardType={
          campo === 'metros_cuadrados'
            ? 'decimal-pad'
            : campo === 'piso'
              ? 'numbers-and-punctuation'
              : 'number-pad'
        }
      />
    ),
  });
  const barra = <C extends string>(
    pregunta: string,
    testID: string,
    opciones: readonly { clave: C; etiqueta: string }[],
    activa: C | null,
    onCambiar: (clave: C) => void,
  ) => (
    <BarraOpciones
      rol="radio"
      testID={testID}
      accessibilityLabel={pregunta}
      opciones={opciones}
      activa={activa}
      onCambiar={onCambiar}
    />
  );
  const siNo = (campo: 'acepta_mascotas' | 'amoblado' | 'ascensor', pregunta: string): Pregunta => ({
    campo,
    pregunta,
    respuesta: v[campo] == null ? null : v[campo] ? 'Sí' : 'No',
    abrir: (cerrar) =>
      barra(pregunta, campo, SI_O_NO, claveDe(v[campo] ?? null), (valor) => {
        poner(campo, valor === 'si');
        cerrar();
      }),
  });

  const { administracion: adm, administracion_centavos: admValor } = v;
  const { servicios_incluidos: incluidos, servicios_estimado_centavos: estimado } = v;
  const preguntas: Pregunta[] = [
    numero('metros_cuadrados', 'Área'),
    numero('ocupantes_maximos', 'Para cuántas personas'),
    numero('numero_habitaciones', 'Habitaciones'),
    numero('numero_banos', 'Baños'),
    numero('piso', 'Piso'),
    siNo('ascensor', '¿Hay ascensor?'),
    {
      campo: 'administracion',
      pregunta: 'Administración',
      respuesta:
        adm === null
          ? null
          : adm !== 'APARTE'
            ? ADMINISTRACION[adm]
            : admValor === null
              ? null
              : `Aparte, ${centavosAPesosTexto(admValor)}`,
      conListo: adm === 'APARTE',
      abrir: (cerrar) => (
        <>
          {barra('Administración', 'administracion', comoOpciones(ADMINISTRACION), adm, (valor) => {
            poner('administracion', valor);
            if (valor !== 'APARTE') cerrar();
          })}
          {adm === 'APARTE' ? (
            <CampoDinero
              etiqueta="¿Cuánto es al mes?"
              valorCentavos={admValor}
              onCambio={(valor) => poner('administracion_centavos', valor)}
            />
          ) : null}
        </>
      ),
    },
    {
      campo: 'servicios_incluidos',
      pregunta: 'Agua, luz, gas e internet',
      respuesta:
        incluidos === null
          ? null
          : incluidos
            ? 'Incluidos'
            : estimado === null
              ? null
              : `Aparte, más o menos ${centavosAPesosTexto(estimado)}`,
      conListo: incluidos === false,
      abrir: (cerrar) => (
        <>
          {barra('Agua, luz, gas e internet', 'servicios', INCLUIDOS_O_APARTE, claveDe(incluidos), (valor) => {
            poner('servicios_incluidos', valor === 'si');
            if (valor === 'si') cerrar();
          })}
          {incluidos === false ? (
            <CampoDinero
              etiqueta="¿Cuánto llega al mes, más o menos?"
              valorCentavos={estimado}
              onCambio={(valor) => poner('servicios_estimado_centavos', valor)}
              ayuda="Es un estimado."
            />
          ) : null}
        </>
      ),
    },
    siNo('acepta_mascotas', '¿Acepta mascotas?'),
    siNo('amoblado', '¿Va amoblado?'),
    {
      campo: 'parqueadero',
      pregunta: 'Parqueadero',
      respuesta: v.parqueadero && PARQUEADERO[v.parqueadero],
      abrir: (cerrar) =>
        barra('Parqueadero', 'parqueadero', comoOpciones(PARQUEADERO), v.parqueadero, (valor) => {
          poner('parqueadero', valor);
          cerrar();
        }),
    },
    {
      campo: 'respaldo_pedido',
      pregunta: '¿Qué respaldo pides?',
      respuesta: v.respaldo_pedido && RESPALDO[v.respaldo_pedido].titulo,
      abrir: (cerrar) => (
        <View accessibilityRole="radiogroup" accessibilityLabel="¿Qué respaldo pides?">
          {(Object.keys(RESPALDO) as Respaldo[]).map((clave) => (
            <OpcionConCirculo
              key={clave}
              testID={`respaldo-${clave}`}
              {...RESPALDO[clave]}
              elegida={v.respaldo_pedido === clave}
              onElegir={() => {
                poner('respaldo_pedido', clave);
                cerrar();
              }}
            />
          ))}
        </View>
      ),
    },
    {
      campo: 'disponible_desde',
      pregunta: 'Está libre desde',
      respuesta: v.disponible_desde && formatearFechaLarga(v.disponible_desde),
      abrir: (cerrar) => (
        <>
          <SelectorFecha
            etiqueta="Está libre desde"
            valor={v.disponible_desde ?? ''}
            hoy={hoyBogota()}
            onCambio={(fecha) => {
              poner('disponible_desde', fecha);
              cerrar();
            }}
          />
          {v.disponible_desde !== null ? (
            <Enlace alInicio titulo="Quitar la fecha" onPress={() => poner('disponible_desde', null)} />
          ) : null}
        </>
      ),
    },
  ];
  // El orden es el de cuando se abrió: responder una no la cambia de puesto.
  const [faltaban] = useState(() => new Set<string>(ficha.faltan));
  const falta = ({ campo }: Pregunta) =>
    faltaban.has(campo) ||
    (campo === 'administracion' && faltaban.has('administracion_centavos')) ||
    (campo === 'servicios_incluidos' && faltaban.has('servicios_estimado_centavos'));
  const suyas = preguntas.filter((p) => aplica(ficha, p.campo) && !(p.campo !== 'ascensor' && seRespondeEnDatos(ficha, p.campo)));
  const buscado = ({ campo }: Pregunta) =>
    campo === primero ||
    (campo === 'administracion' && primero === 'administracion_centavos') ||
    (campo === 'servicios_incluidos' && primero === 'servicios_estimado_centavos');
  const puesto = (p: Pregunta) => (buscado(p) ? 0 : falta(p) ? 1 : 2);
  const enOrden = [0, 1, 2].flatMap((n) => suyas.filter((p) => puesto(p) === n));
  const cuantas = faltanAntesDeArrendar(ficha).length;

  return (
    <Formulario
      titulo={TITULO}
      bajada={cuantas > 0 ? `${ficha.nombre}. ${textoFaltan(cuantas)}` : ficha.nombre}
      respaldo={respaldo}
      accion={{ titulo: 'Guardar', onPress: enviar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <View>
        {enOrden.map((p) => (
          <RespuestaPuesta
            key={p.campo}
            testID={`respuesta-${p.campo}`}
            pregunta={p.pregunta}
            respuesta={p.respuesta}
            conListo={p.conListo}
            abierta={errores[p.campo as CampoNumero] !== undefined}
          >
            {p.abrir}
          </RespuestaPuesta>
        ))}
      </View>
    </Formulario>
  );
}

const claveDe = (valor: boolean | null) => (valor === null ? null : valor ? 'si' : 'no');
