import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, type RefObject, useRef, useState } from 'react';
import { type Control, Controller, type Resolver, useForm, useWatch } from 'react-hook-form';
import { type TextInputInstance, View } from 'react-native';

import { detalleTecnico, mensajeDeErrorInmueble } from '../../api/errores';
import type {
  DatosActualizarUnidad,
  DatosCrearUnidad,
  Inmueble,
  UnidadInmueble,
} from '../../api/inmuebles';
import { ETIQUETA_TIPO_UNIDAD } from '../../inmuebles/etiquetas';
import {
  armarCuerpoCrearUnidad,
  camposCambiadosUnidad,
  esquemaEditarUnidad,
  esquemaUnidad,
  tipoSugeridoUso,
  type ValoresUnidad,
  valoresDeUnidad,
  VALORES_UNIDAD_VACIOS,
} from '../../unidades/esquemas';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { Aviso } from '../Aviso';
import { CampoDinero } from '../CampoDinero';
import { CampoTexto } from '../CampoTexto';
import { DetalleTecnico } from '../DetalleTecnico';
import { Enlace } from '../v6/Acciones';
import { DosCampos, Formulario, GrupoCampos } from '../v6/Formulario';
import { rutaUnidad } from '../v6/inmuebles/puertas';
import { AvisoV6 } from '../v6/Listas';
import { BarraOpciones } from '../v6/Opciones';
import { RespuestaPuesta } from '../v6/RespuestaPuesta';
import { Apoyo } from '../v6/Textos';
import { SelectorTipoUnidad } from './SelectorTipoUnidad';

const SI_O_NO = [
  { clave: 'si', etiqueta: 'Sí', etiquetaAccesible: 'Sí, acepta mascotas' },
  { clave: 'no', etiqueta: 'No', etiquetaAccesible: 'No acepta mascotas' },
] as const;

/** Las palabras de la app para el uso de una unidad: RESIDENCIAL es vivienda y COMERCIAL, comercio. */
const USOS = [
  { clave: 'RESIDENCIAL', etiqueta: 'Vivienda' },
  { clave: 'COMERCIAL', etiqueta: 'Comercio' },
] as const;

type Props = {
  inmueble: Inmueble;
  onEditarInmueble: () => void;
  /** Antes de los campos (avisos de la pantalla). */
  encabezado?: ReactNode;
  /** Después de los campos (copiar, eliminar). */
  pie?: ReactNode;
} & (
  | {
      modo: 'crear';
      /** `conFotos`: al guardar se siguen poniendo las fotos. */
      onCrear: (cuerpo: DatosCrearUnidad, conFotos: boolean) => Promise<void>;
      /** Duplicar (R2-A): los campos de otra unidad, con el nombre vacío. */
      valoresIniciales?: ValoresUnidad;
    }
  | {
      modo: 'editar';
      unidad: UnidadInmueble;
      bajada: string;
      /** Recibe SOLO los campos que cambiaron. */
      onGuardar: (cambios: DatosActualizarUnidad) => Promise<void>;
      /** Con contrato no se cambian aquí el arriendo, el tipo ni el uso. */
      contrato?: {
        quien: string;
        canonCentavos: number;
        /** Para el anuncio de quien llegue después: el arriendo que se pide sí se cambia. */
        conPrecio?: boolean;
      };
    }
);

type CampoNumero = 'area' | 'ocupantes' | 'habitaciones' | 'banos';
const NUMEROS: readonly { nombre: CampoNumero; pregunta: string; corta: string }[] = [
  { nombre: 'area', pregunta: 'Área', corta: 'Área en m²' },
  { nombre: 'ocupantes', pregunta: 'Para cuántas personas', corta: 'Personas' },
  { nombre: 'habitaciones', pregunta: 'Habitaciones', corta: 'Habitaciones' },
  { nombre: 'banos', pregunta: 'Baños', corta: 'Baños' },
];

/**
 * Los datos de una unidad. Al agregarla se pregunta qué es, cómo se llama y cuánto pides, más lo que el servidor exige
 * si es una vivienda. Al editarla, o al copiar otra, cada dato ya está puesto y se toca para cambiarlo.
 */
export function FormularioUnidad(props: Props) {
  const crear = props.modo === 'crear';
  const unidad = props.modo === 'editar' ? props.unidad : null;
  const copia = props.modo === 'crear' ? props.valoresIniciales : undefined;
  const contrato = props.modo === 'editar' ? props.contrato : undefined;
  const [errorServidor, setErrorServidor] = useState<{
    mensaje: string;
    detalle: string | null;
  } | null>(null);
  const [sinCambios, setSinCambios] = useState(false);
  const enviando = useRef(false);
  const refs: Record<CampoNumero, RefObject<TextInputInstance | null>> = {
    area: useRef(null),
    ocupantes: useRef(null),
    habitaciones: useRef(null),
    banos: useRef(null),
  };

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ValoresUnidad>({
    resolver: zodResolver(
      unidad ? esquemaEditarUnidad(unidad) : esquemaUnidad,
    ) as unknown as Resolver<ValoresUnidad>,
    defaultValues: unidad ? valoresDeUnidad(unidad) : (copia ?? VALORES_UNIDAD_VACIOS),
  });
  const v = useWatch({ control }) as ValoresUnidad;
  const residencial = v.uso === 'RESIDENCIAL';
  // Sin estrato no se puede tener una unidad residencial nueva (regla 6): se avisa antes de enviar.
  const avisarEstrato =
    residencial &&
    props.inmueble.estrato === null &&
    (crear || unidad?.uso_permitido !== 'RESIDENCIAL');

  async function enviar(conFotos = false) {
    if (enviando.current) return;
    enviando.current = true;
    try {
      await handleSubmit(async (valores) => {
        setErrorServidor(null);
        setSinCambios(false);
        try {
          if (props.modo === 'crear') {
            await props.onCrear(armarCuerpoCrearUnidad(valores), conFotos);
            return;
          }
          const cambios = camposCambiadosUnidad(props.unidad, valores);
          if (Object.keys(cambios).length === 0) {
            setSinCambios(true);
            return;
          }
          await props.onGuardar(cambios);
        } catch (error) {
          setErrorServidor({ mensaje: mensajeDeErrorInmueble(error), detalle: detalleTecnico(error) });
        }
      })();
    } finally {
      enviando.current = false;
    }
  }

  const tipo = (alElegir?: () => void) => (
    <Controller
      control={control}
      name="tipo"
      render={({ field }) => (
        <SelectorTipoUnidad
          valor={field.value}
          onCambio={(nuevo) => {
            field.onChange(nuevo);
            setValue('uso', tipoSugeridoUso(nuevo) ?? 'RESIDENCIAL');
            alElegir?.();
          }}
        />
      )}
    />
  );
  const nombre = (
    <Controller
      control={control}
      name="nombre"
      render={({ field }) => (
        <CampoTexto
          etiqueta={unidad ? 'Nombre' : '¿Cómo la llamas?'}
          valor={field.value}
          onCambio={field.onChange}
          onBlur={field.onBlur}
          error={errors.nombre?.message}
          placeholder="Apto 302, Local de la esquina…"
          keyboardType="default"
          autoCapitalize="words"
          returnKeyType="done"
          autoFocus={copia !== undefined}
        />
      )}
    />
  );
  const canon = (
    <Controller
      control={control}
      name="canonCentavos"
      render={({ field }) => (
        <CampoDinero
          etiqueta="Arriendo que pides"
          valorCentavos={field.value}
          onCambio={field.onChange}
          error={errors.canonCentavos?.message}
        />
      )}
    />
  );
  const numero = (cual: CampoNumero, etiqueta: string, siguiente?: CampoNumero) => (
    <Numero
      control={control}
      nombre={cual}
      etiqueta={etiqueta}
      propio={refs[cual]}
      siguiente={siguiente && refs[siguiente]}
    />
  );

  const usoPuesto = (
    <RespuestaPuesta
      testID="respuesta-uso"
      pregunta="¿Para qué se usa?"
      respuesta={residencial ? 'Vivienda' : 'Comercio'}
      abierta={avisarEstrato}
    >
      {(cerrar) => (
        <>
          <Controller
            control={control}
            name="uso"
            render={({ field }) => (
              <BarraOpciones
                rol="radio"
                accessibilityLabel="Uso"
                opciones={USOS}
                activa={field.value}
                onCambiar={(uso) => {
                  field.onChange(uso);
                  cerrar();
                }}
              />
            )}
          />
          {avisarEstrato ? (
            <AvisoV6
              tono="ambar"
              dibujo="edificio"
              titulo="Este inmueble no tiene estrato"
              texto="Ponle el estrato para agregar aquí una vivienda."
            >
              <Enlace alInicio titulo="Editar inmueble" onPress={props.onEditarInmueble} />
            </AvisoV6>
          ) : null}
        </>
      )}
    </RespuestaPuesta>
  );
  const mascotasPuesta = residencial ? (
    <RespuestaPuesta
      testID="respuesta-mascotas"
      pregunta="¿Acepta mascotas?"
      respuesta={v.mascotas ? 'Sí' : 'No'}
    >
      {(cerrar) => (
        <Controller
          control={control}
          name="mascotas"
          render={({ field }) => (
            <BarraOpciones
              rol="radio"
              accessibilityLabel="¿Acepta mascotas?"
              opciones={SI_O_NO}
              activa={field.value ? 'si' : 'no'}
              onCambiar={(valor) => {
                field.onChange(valor === 'si');
                cerrar();
              }}
            />
          )}
        />
      )}
    </RespuestaPuesta>
  ) : null;
  const canonPuesto = (
    <RespuestaPuesta
      testID="respuesta-canon"
      pregunta="Arriendo que pides"
      respuesta={v.canonCentavos ? centavosAPesosTexto(v.canonCentavos) : null}
      abierta={errors.canonCentavos !== undefined}
      conListo
    >
      {() => canon}
    </RespuestaPuesta>
  );
  const numerosPuestos = residencial
    ? NUMEROS.map(({ nombre: cual, pregunta }) => (
        <RespuestaPuesta
          key={cual}
          testID={`respuesta-${cual}`}
          pregunta={pregunta}
          respuesta={v[cual].trim() ? `${v[cual].trim()}${cual === 'area' ? ' m²' : ''}` : null}
          abierta={errors[cual] !== undefined}
          conListo
        >
          {() => numero(cual, pregunta)}
        </RespuestaPuesta>
      ))
    : null;

  return (
    <Formulario
      titulo={crear ? 'Agrega una unidad' : 'Datos'}
      bajada={props.modo === 'editar' ? props.bajada : props.inmueble.direccion}
      respaldo={
        unidad
          ? rutaUnidad(props.inmueble.id, unidad.id)
          : { pathname: '/inmueble/[id]', params: { id: props.inmueble.id } }
      }
      accion={{ titulo: 'Guardar', onPress: () => void enviar() }}
      enviando={isSubmitting}
      error={errorServidor?.mensaje}
      sobreElBoton={
        <>
          <DetalleTecnico detalle={errorServidor?.detalle} />
          {sinCambios ? <Aviso mensaje="No hiciste ningún cambio." tono="informacion" /> : null}
        </>
      }
      bajoElBoton={
        crear ? (
          <Enlace
            titulo="Poner las fotos ahora"
            deshabilitado={isSubmitting}
            onPress={() => void enviar(true)}
          />
        ) : null
      }
    >
      {props.encabezado}
      {unidad ? (
        <View>
          <RespuestaPuesta
            testID="respuesta-nombre"
            pregunta="Nombre"
            respuesta={v.nombre.trim() || null}
            abierta={errors.nombre !== undefined}
            conListo
          >
            {() => nombre}
          </RespuestaPuesta>
          {contrato && !contrato.conPrecio ? null : canonPuesto}
          {numerosPuestos}
          {contrato ? null : (
            <>
              <RespuestaPuesta
                testID="respuesta-tipo"
                pregunta="¿Qué es?"
                respuesta={ETIQUETA_TIPO_UNIDAD[v.tipo]}
              >
                {tipo}
              </RespuestaPuesta>
              {usoPuesto}
            </>
          )}
        </View>
      ) : copia ? (
        <>
          {nombre}
          <View>
            <RespuestaPuesta
              testID="respuesta-tipo"
              pregunta="¿Qué es?"
              respuesta={ETIQUETA_TIPO_UNIDAD[v.tipo]}
            >
              {tipo}
            </RespuestaPuesta>
            {usoPuesto}
            {canonPuesto}
            {numerosPuestos}
            {mascotasPuesta}
          </View>
        </>
      ) : (
        <>
          {tipo()}
          <GrupoCampos>
            {nombre}
            {canon}
            {residencial ? (
              <>
                <DosCampos>
                  {numero('area', 'Área en m²', 'ocupantes')}
                  {numero('ocupantes', 'Personas', 'habitaciones')}
                </DosCampos>
                <DosCampos>
                  {numero('habitaciones', 'Habitaciones', 'banos')}
                  {numero('banos', 'Baños')}
                </DosCampos>
              </>
            ) : null}
          </GrupoCampos>
          <View>
            {usoPuesto}
            {mascotasPuesta}
          </View>
        </>
      )}
      {contrato ? (
        <Apoyo>
          {`El arriendo de ${contrato.quien} es ${centavosAPesosTexto(contrato.canonCentavos)}. Se cambia desde su contrato.`}
        </Apoyo>
      ) : null}
      {props.pie}
    </Formulario>
  );
}

/** Un número corto. Se escribe completo: el servidor guarda el valor exacto. */
function Numero({
  control,
  nombre,
  etiqueta,
  propio,
  siguiente,
}: {
  control: Control<ValoresUnidad>;
  nombre: CampoNumero;
  etiqueta: string;
  propio: RefObject<TextInputInstance | null>;
  siguiente?: RefObject<TextInputInstance | null>;
}) {
  return (
    <Controller
      control={control}
      name={nombre}
      render={({ field, fieldState }) => (
        <CampoTexto
          etiqueta={etiqueta}
          etiquetaAccesible={NUMEROS.find((n) => n.nombre === nombre)?.corta}
          valor={field.value}
          onCambio={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          ayuda={etiqueta === 'Área' ? 'En metros cuadrados' : undefined}
          inputRef={propio}
          keyboardType={nombre === 'area' ? 'decimal-pad' : 'number-pad'}
          returnKeyType={siguiente ? 'next' : 'done'}
          onSubmitEditing={() => siguiente?.current?.focus()}
        />
      )}
    />
  );
}
