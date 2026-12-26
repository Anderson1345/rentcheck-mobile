import { type Href, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { actualizarFicha, type DatosFicha, type Ficha } from '@/api/ficha';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CampoTexto } from '@/componentes/CampoTexto';
import { SelectorFecha } from '@/componentes/contratos/SelectorFecha';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { DosCampos, Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { BarraOpciones, OpcionConCirculo } from '@/componentes/v6/Opciones';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo } from '@/componentes/v6/Textos';
import { useFicha } from '@/consultas/ficha';
import { useEnvio } from '@/consultas/useEnvio';
import {
  aplica,
  cambiosDeFicha,
  type ErroresFicha,
  erroresFicha,
  esFicha,
  respuestasQueFaltan,
  textoFaltan,
  type ValoresFicha,
  valoresDeFicha,
} from '@/ficha/reglas';
import { v6 } from '@/tema';
import { hoyBogota } from '@/utilidades/fechas';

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
const RESPALDO: Record<Respaldo, { titulo: string; detalle?: string }> = {
  CODEUDOR: { titulo: 'Codeudor o fiador', detalle: 'Alguien que responde si no pagan' },
  POLIZA: { titulo: 'Póliza', detalle: 'La paga una aseguradora' },
  NINGUNO: { titulo: 'Nada' },
};
const comoOpciones = <K extends string>(textos: Record<K, string>) =>
  (Object.keys(textos) as K[]).map((clave) => ({ clave, etiqueta: textos[clave] }));

/** Datos y lo que incluye (v6, pantalla 95): se responde una vez. Lo que falta se dice, no se supone. */
export default function DatosDeLaFicha() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const respaldo = {
    pathname: '/inmueble/[id]/unidad/[unidadId]',
    params: { id, unidadId },
  } as unknown as Href;
  const volver = useVolver(respaldo);
  const consulta = useFicha(id, unidadId);
  if (!esFicha(consulta.data)) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Datos y lo que incluye" onVolver={volver} />}>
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
      respaldo={respaldo}
      guardar={(cambios) => actualizarFicha(id, unidadId, cambios)}
      alGuardar={volver}
    />
  );
}

function FormularioFicha({
  ficha: ultima,
  respaldo,
  guardar,
  alGuardar,
}: {
  ficha: Ficha;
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
  const hay = (campo: keyof DatosFicha) => aplica(ficha, campo);
  const vacio = (valor: unknown) => valor === null || valor === '';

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

  const numero = (
    campo: 'metros_cuadrados' | 'numero_habitaciones' | 'numero_banos' | 'ocupantes_maximos' | 'piso',
    etiqueta: string,
  ): ReactNode =>
    hay(campo) ? (
      <CampoTexto
        key={campo}
        etiqueta={etiqueta}
        valor={v[campo]}
        onCambio={(texto) => poner(campo, texto)}
        error={errores[campo]}
        ayuda={vacio(v[campo]) ? 'Sin responder' : undefined}
        // Un sótano va en negativo.
        keyboardType={
          campo === 'metros_cuadrados'
            ? 'decimal-pad'
            : campo === 'piso'
              ? 'numbers-and-punctuation'
              : 'number-pad'
        }
      />
    ) : null;
  const pares = [
    [numero('metros_cuadrados', 'Área en m²'), numero('ocupantes_maximos', 'Personas')],
    [numero('numero_habitaciones', 'Habitaciones'), numero('numero_banos', 'Baños')],
  ];

  const siNo = (campo: 'acepta_mascotas' | 'amoblado', titulo: string) =>
    hay(campo) ? (
      <GrupoCampos titulo={titulo}>
        <BarraOpciones
          rol="radio"
          testID={campo}
          accessibilityLabel={titulo}
          opciones={[
            { clave: 'si', etiqueta: 'Sí' },
            { clave: 'no', etiqueta: 'No' },
          ]}
          activa={v[campo] === null ? null : v[campo] ? 'si' : 'no'}
          onCambiar={(valor) => poner(campo, valor === 'si')}
        />
        <SinResponder si={v[campo] === null} />
      </GrupoCampos>
    ) : null;

  return (
    <Formulario
      titulo="Datos y lo que incluye"
      bajada={`${ficha.nombre}. ${textoFaltan(respuestasQueFaltan(ficha.faltan))}`}
      respaldo={respaldo}
      accion={{ titulo: 'Guardar', onPress: enviar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <GrupoCampos>
        {pares.map(([uno, otro], i) =>
          uno && otro ? (
            <DosCampos key={i}>
              {uno}
              {otro}
            </DosCampos>
          ) : (
            (uno ?? otro)
          ),
        )}
        {numero('piso', 'Piso')}
      </GrupoCampos>
      {hay('administracion') ? (
        <GrupoCampos titulo="Administración">
          <BarraOpciones
            rol="radio"
            testID="administracion"
            accessibilityLabel="Administración"
            opciones={comoOpciones(ADMINISTRACION)}
            activa={v.administracion}
            onCambiar={(valor) => poner('administracion', valor)}
          />
          <SinResponder si={v.administracion === null} />
          {v.administracion === 'APARTE' ? (
            <CampoDinero
              etiqueta="¿Cuánto es al mes?"
              valorCentavos={v.administracion_centavos}
              onCambio={(valor) => poner('administracion_centavos', valor)}
            />
          ) : null}
        </GrupoCampos>
      ) : null}
      {hay('servicios_incluidos') ? (
        <GrupoCampos titulo="Agua, luz, gas e internet">
          <BarraOpciones
            rol="radio"
            testID="servicios"
            accessibilityLabel="Agua, luz, gas e internet"
            opciones={[
              { clave: 'si', etiqueta: 'Incluidos' },
              { clave: 'no', etiqueta: 'Aparte' },
            ]}
            activa={v.servicios_incluidos === null ? null : v.servicios_incluidos ? 'si' : 'no'}
            onCambiar={(valor) => poner('servicios_incluidos', valor === 'si')}
          />
          <SinResponder si={v.servicios_incluidos === null} />
          {v.servicios_incluidos === false ? (
            <CampoDinero
              etiqueta="¿Cuánto llega al mes, más o menos?"
              valorCentavos={v.servicios_estimado_centavos}
              onCambio={(valor) => poner('servicios_estimado_centavos', valor)}
              ayuda="Es un estimado."
            />
          ) : null}
        </GrupoCampos>
      ) : null}
      {siNo('acepta_mascotas', '¿Acepta mascotas?')}
      {siNo('amoblado', '¿Va amoblado?')}
      {hay('parqueadero') ? (
        <GrupoCampos titulo="Parqueadero">
          <BarraOpciones
            rol="radio"
            testID="parqueadero"
            accessibilityLabel="Parqueadero"
            opciones={comoOpciones(PARQUEADERO)}
            activa={v.parqueadero}
            onCambiar={(valor) => poner('parqueadero', valor)}
          />
          <SinResponder si={v.parqueadero === null} />
        </GrupoCampos>
      ) : null}
      {hay('respaldo_pedido') ? (
        <GrupoCampos titulo="¿Qué respaldo pides?">
          {(Object.keys(RESPALDO) as Respaldo[]).map((clave) => (
            <OpcionConCirculo
              key={clave}
              testID={`respaldo-${clave}`}
              {...RESPALDO[clave]}
              elegida={v.respaldo_pedido === clave}
              onElegir={() => poner('respaldo_pedido', clave)}
            />
          ))}
          <SinResponder si={v.respaldo_pedido === null} />
        </GrupoCampos>
      ) : null}
      {hay('disponible_desde') ? (
        <GrupoCampos>
          <SelectorFecha
            etiqueta="¿Desde cuándo está libre?"
            valor={v.disponible_desde ?? ''}
            hoy={hoyBogota()}
            onCambio={(fecha) => poner('disponible_desde', fecha)}
          />
          <SinResponder si={v.disponible_desde === null} />
          {v.disponible_desde !== null ? (
            <Enlace alInicio titulo="Quitar la fecha" onPress={() => poner('disponible_desde', null)} />
          ) : null}
        </GrupoCampos>
      ) : null}
    </Formulario>
  );
}

function SinResponder({ si }: { si: boolean }) {
  return si ? <Apoyo style={{ color: v6.colores.azul }}>Sin responder</Apoyo> : null;
}
