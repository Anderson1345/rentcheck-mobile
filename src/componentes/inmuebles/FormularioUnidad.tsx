import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, type RefObject, useRef, useState } from 'react';
import { type Control, Controller, type Resolver, useForm, useWatch } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { detalleTecnico, mensajeDeErrorInmueble } from '../../api/errores';
import type {
  DatosActualizarUnidad,
  DatosCrearUnidad,
  Inmueble,
  UnidadInmueble,
} from '../../api/inmuebles';
import {
  armarCuerpoCrearUnidad,
  camposCambiadosUnidad,
  esquemaUnidad,
  tipoSugeridoUso,
  type ValoresUnidad,
  valoresDeUnidad,
  VALORES_UNIDAD_VACIOS,
} from '../../unidades/esquemas';
import { Aviso } from '../Aviso';
import { CampoDinero } from '../CampoDinero';
import { CampoTexto } from '../CampoTexto';
import { DetalleTecnico } from '../DetalleTecnico';
import { Enlace } from '../v6/Acciones';
import { DosCampos, Formulario, GrupoCampos } from '../v6/Formulario';
import { AvisoV6 } from '../v6/Listas';
import { BarraOpciones } from '../v6/Opciones';
import { OPCIONES_USO } from './FormularioInmueble';
import { SelectorTipoUnidad } from './SelectorTipoUnidad';

const OPCIONES_MASCOTAS = [
  { clave: 'si', etiqueta: 'Sí', etiquetaAccesible: 'Sí, acepta mascotas' },
  { clave: 'no', etiqueta: 'No', etiquetaAccesible: 'No acepta mascotas' },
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
      onCrear: (cuerpo: DatosCrearUnidad) => Promise<void>;
      /** Duplicar (R2-A): los campos de otra unidad, con el nombre vacío. */
      valoresIniciales?: ValoresUnidad;
      /** Enfoca el nombre al abrir (al duplicar, es lo único que falta). */
      enfocarNombre?: boolean;
    }
  | {
      modo: 'editar';
      unidad: UnidadInmueble;
      /** Recibe SOLO los campos que cambiaron. */
      onGuardar: (cambios: DatosActualizarUnidad) => Promise<void>;
      /** Quien tiene el contrato activo: cambiar el precio aquí no se lo cambia. */
      quienArrienda?: string;
    }
);

/**
 * Formulario de unidad (crear y editar), con su propia pantalla y el botón principal fijo abajo.
 * Vivienda pide área, personas, habitaciones, baños y mascotas; Comercio los oculta (y no se envían).
 * Dinero en centavos con CampoDinero.
 */
export function FormularioUnidad(props: Props) {
  const crear = props.modo === 'crear';
  const unidad = props.modo === 'editar' ? props.unidad : null;
  const [errorServidor, setErrorServidor] = useState<{
    mensaje: string;
    detalle: string | null;
  } | null>(null);
  const [sinCambios, setSinCambios] = useState(false);
  const enviando = useRef(false);
  const habitaciones = useRef<TextInputInstance>(null);
  const banos = useRef<TextInputInstance>(null);
  const ocupantes = useRef<TextInputInstance>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ValoresUnidad>({
    resolver: zodResolver(esquemaUnidad) as unknown as Resolver<ValoresUnidad>,
    defaultValues: unidad
      ? valoresDeUnidad(unidad)
      : props.modo === 'crear' && props.valoresIniciales
        ? props.valoresIniciales
        : VALORES_UNIDAD_VACIOS,
  });
  const uso = useWatch({ control, name: 'uso' });
  const residencial = uso === 'RESIDENCIAL';
  // Sin estrato no se puede tener una unidad residencial nueva (regla 6): se avisa antes de enviar.
  const avisarEstrato =
    residencial &&
    props.inmueble.estrato === null &&
    (crear || unidad?.uso_permitido !== 'RESIDENCIAL');

  const alEnviar = handleSubmit(async (valores) => {
    setErrorServidor(null);
    setSinCambios(false);
    try {
      if (props.modo === 'crear') {
        await props.onCrear(armarCuerpoCrearUnidad(valores));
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
  });

  async function enviar() {
    if (enviando.current) return;
    enviando.current = true;
    try {
      await alEnviar();
    } finally {
      enviando.current = false;
    }
  }

  return (
    <Formulario
      titulo={unidad ? unidad.nombre : 'Agrega una unidad'}
      bajada={unidad ? 'Cambia lo que necesites' : props.inmueble.direccion}
      respaldo={{ pathname: '/inmueble/[id]', params: { id: props.inmueble.id } }}
      accion={{
        titulo: crear ? 'Guardar' : 'Guardar cambios',
        onPress: () => void enviar(),
      }}
      enviando={isSubmitting}
      error={errorServidor?.mensaje}
      sobreElBoton={
        <>
          <DetalleTecnico detalle={errorServidor?.detalle} />
          {sinCambios ? <Aviso mensaje="No hiciste ningún cambio." tono="informacion" /> : null}
        </>
      }
    >
      {props.encabezado}
      <Controller
        control={control}
        name="tipo"
        render={({ field }) => (
          <SelectorTipoUnidad
            valor={field.value}
            onCambio={(tipo) => {
              field.onChange(tipo);
              const sugerido = tipoSugeridoUso(tipo);
              if (sugerido) setValue('uso', sugerido);
            }}
          />
        )}
      />
      <GrupoCampos titulo="¿Para qué se usa?">
        <Controller
          control={control}
          name="uso"
          render={({ field }) => (
            <BarraOpciones
              rol="radio"
              accessibilityLabel="Uso"
              opciones={OPCIONES_USO}
              activa={field.value}
              onCambiar={field.onChange}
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
      </GrupoCampos>

      <GrupoCampos>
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
              ayuda={unidad ? undefined : 'Como tú la conoces. Puede ser número o nombre.'}
              keyboardType="default"
              autoCapitalize="words"
              returnKeyType="done"
              autoFocus={props.modo === 'crear' && props.enfocarNombre === true}
            />
          )}
        />
        <Controller
          control={control}
          name="canonCentavos"
          render={({ field }) => (
            <CampoDinero
              etiqueta="Arriendo que pides"
              valorCentavos={field.value}
              onCambio={field.onChange}
              ayuda={
                props.modo === 'editar' && props.quienArrienda
                  ? `No cambia el contrato de ${props.quienArrienda}.`
                  : undefined
              }
              error={errors.canonCentavos?.message}
            />
          )}
        />
        {residencial ? (
          <>
            <DosCampos>
              <Numero control={control} nombre="area" etiqueta="Área en m²" siguiente={ocupantes} decimal />
              <Numero control={control} nombre="ocupantes" etiqueta="Personas" propio={ocupantes} siguiente={habitaciones} />
            </DosCampos>
            <DosCampos>
              <Numero control={control} nombre="habitaciones" etiqueta="Habitaciones" propio={habitaciones} siguiente={banos} />
              <Numero control={control} nombre="banos" etiqueta="Baños" propio={banos} />
            </DosCampos>
          </>
        ) : null}
      </GrupoCampos>
      {residencial ? (
        <GrupoCampos titulo="¿Acepta mascotas?">
          <Controller
            control={control}
            name="mascotas"
            render={({ field }) => (
              <BarraOpciones
                rol="radio"
                accessibilityLabel="¿Acepta mascotas?"
                opciones={OPCIONES_MASCOTAS}
                activa={field.value ? 'si' : 'no'}
                onCambiar={(valor) => field.onChange(valor === 'si')}
              />
            )}
          />
        </GrupoCampos>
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
  decimal = false,
}: {
  control: Control<ValoresUnidad>;
  nombre: 'area' | 'ocupantes' | 'habitaciones' | 'banos';
  etiqueta: string;
  propio?: RefObject<TextInputInstance | null>;
  siguiente?: RefObject<TextInputInstance | null>;
  decimal?: boolean;
}) {
  return (
    <Controller
      control={control}
      name={nombre}
      render={({ field, fieldState }) => (
        <CampoTexto
          etiqueta={etiqueta}
          valor={field.value}
          onCambio={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          inputRef={propio}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
          returnKeyType={siguiente ? 'next' : 'done'}
          onSubmitEditing={() => siguiente?.current?.focus()}
        />
      )}
    />
  );
}
