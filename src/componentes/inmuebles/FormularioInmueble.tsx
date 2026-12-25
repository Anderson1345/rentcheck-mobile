import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, useRef, useState } from 'react';
import { Controller, type Resolver, useForm, useWatch } from 'react-hook-form';
import { type TextInputInstance, View } from 'react-native';

import type { ArchivoFoto, DatosActualizarInmueble, UsoPermitido } from '../../api/inmuebles';
import { mensajeDeErrorInmueble } from '../../api/errores';
import {
  camposCambiados,
  type DatosFormularioCrear,
  type DatosFormularioEditar,
  esquemaCrearInmueble,
  esquemaEditarSinMatricula,
  esquemaEditarInmueble,
} from '../../inmuebles/esquemas';
import { Aviso } from '../Aviso';
import { CampoDinero } from '../CampoDinero';
import { CampoTexto } from '../CampoTexto';
import { Enlace } from '../v6/Acciones';
import { Formulario, GrupoCampos } from '../v6/Formulario';
import { BarraOpciones } from '../v6/Opciones';
import { SeccionFoto } from './SeccionFoto';
import { SelectorEstrato } from './SelectorEstrato';

/** Las palabras de la app para el uso de una unidad: RESIDENCIAL es vivienda y COMERCIAL, comercio. */
export const OPCIONES_USO = [
  { clave: 'RESIDENCIAL', etiqueta: 'Vivienda' },
  { clave: 'COMERCIAL', etiqueta: 'Comercio' },
] as const satisfies readonly { clave: UsoPermitido; etiqueta: string }[];

type Props =
  | {
      modo: 'crear';
      /** Debe lanzar si falla: el formulario muestra el mensaje por código. */
      onCrear: (datos: DatosFormularioCrear, foto: ArchivoFoto | null) => Promise<void>;
    }
  | {
      modo: 'editar';
      valoresIniciales: DatosFormularioEditar;
      /** Recibe SOLO los campos que cambiaron. Debe lanzar si falla. */
      onGuardar: (cambios: DatosActualizarInmueble) => Promise<void>;
      /** La portada, antes de los campos. */
      foto: ReactNode;
      /** «Eliminar inmueble», al final. */
      alFinal: ReactNode;
    };

/** En editar el uso de la unidad principal no existe: este valor del formulario no se usa ni se envía. */
type Valores = DatosFormularioEditar & { uso_unidad_principal: UsoPermitido };

/**
 * Formulario de crear y de editar inmueble: dirección, ciudad y matrícula (obligatorias,
 * recortadas), estrato 1 a 6, avalúo catastral opcional y, al crear, el uso de la unidad principal y la
 * foto de portada (se sube después de crear, fuera de la creación).
 */
export function FormularioInmueble(props: Props) {
  const crear = props.modo === 'crear';
  const valoresIniciales = props.modo === 'editar' ? props.valoresIniciales : null;
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [avisoSinCambios, setAvisoSinCambios] = useState(false);
  const [foto, setFoto] = useState<ArchivoFoto | null>(null);
  const ciudad = useRef<TextInputInstance>(null);
  const matricula = useRef<TextInputInstance>(null);
  // handleSubmit no impide un segundo envío mientras el primero espera al servidor.
  const enviando = useRef(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    // En editar el esquema no tiene el uso de la unidad principal: el resto de campos es idéntico.
    resolver: zodResolver(
      crear
        ? esquemaCrearInmueble
        : valoresIniciales?.matricula_inmobiliaria === ''
          ? esquemaEditarSinMatricula
          : esquemaEditarInmueble,
    ) as unknown as Resolver<Valores>,
    defaultValues: {
      direccion: valoresIniciales?.direccion ?? '',
      ciudad: valoresIniciales?.ciudad ?? '',
      matricula_inmobiliaria: valoresIniciales?.matricula_inmobiliaria ?? '',
      estrato: valoresIniciales?.estrato ?? null,
      uso_unidad_principal: 'RESIDENCIAL',
      avaluoCentavos: valoresIniciales?.avaluoCentavos ?? null,
      avaluoAnio: valoresIniciales?.avaluoAnio ?? '',
    },
  });
  const uso = useWatch({ control, name: 'uso_unidad_principal' });
  const verEstrato = !crear || uso === 'RESIDENCIAL';

  const alEnviar = handleSubmit(async (datos) => {
    setErrorServidor(null);
    setAvisoSinCambios(false);
    try {
      if (props.modo === 'crear') {
        await props.onCrear(datos, foto);
        return;
      }
      const cambios = camposCambiados(props.valoresIniciales, datos);
      if (Object.keys(cambios).length === 0) {
        setAvisoSinCambios(true);
        return;
      }
      await props.onGuardar(cambios);
    } catch (error) {
      setErrorServidor(mensajeDeErrorInmueble(error));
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
      titulo={crear ? 'Agrega un inmueble' : 'Datos del inmueble'}
      bajada={valoresIniciales?.direccion ?? 'La foto puedes ponerla ahora o después'}
      respaldo="/inmuebles"
      accion={{
        titulo: crear ? 'Guardar inmueble' : 'Guardar cambios',
        tituloCargando: 'Guardando…',
        onPress: () => void enviar(),
      }}
      enviando={isSubmitting}
      error={errorServidor}
      sobreElBoton={
        avisoSinCambios ? <Aviso mensaje="No hiciste ningún cambio." tono="informacion" /> : null
      }
    >
      {props.modo === 'editar' ? props.foto : null}
      <GrupoCampos>
        <Controller
          control={control}
          name="direccion"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Dirección"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.direccion?.message}
              placeholder="Carrera 15 # 85-32"
              keyboardType="default"
              autoCapitalize="words"
              autoComplete="street-address"
              returnKeyType="next"
              onSubmitEditing={() => ciudad.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="ciudad"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Ciudad"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.ciudad?.message}
              inputRef={ciudad}
              keyboardType="default"
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => matricula.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="matricula_inmobiliaria"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Matrícula inmobiliaria"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.matricula_inmobiliaria?.message}
              ayuda="Está en el certificado de tradición."
              inputRef={matricula}
              keyboardType="default"
              autoCapitalize="characters"
              returnKeyType="done"
              onSubmitEditing={() => void enviar()}
            />
          )}
        />
      </GrupoCampos>

      {crear ? (
        <GrupoCampos titulo="¿Para qué se usa?">
          <Controller
            control={control}
            name="uso_unidad_principal"
            render={({ field }) => (
              <BarraOpciones
                rol="radio"
                accessibilityLabel="Uso de la unidad principal"
                opciones={OPCIONES_USO}
                activa={field.value}
                onCambiar={field.onChange}
              />
            )}
          />
        </GrupoCampos>
      ) : null}
      {verEstrato ? (
        <Controller
          control={control}
          name="estrato"
          render={({ field }) => (
            <View>
              <SelectorEstrato
                valor={field.value}
                onCambio={field.onChange}
                error={errors.estrato?.message}
              />
              {!crear && field.value !== null ? (
                <Enlace alInicio titulo="Quitar estrato" onPress={() => field.onChange(null)} />
              ) : null}
            </View>
          )}
        />
      ) : null}

      <GrupoCampos
        titulo="Avalúo catastral (opcional)"
        explicacion="Está en el recibo predial. Sirve para avisarte si pasas el tope legal."
      >
        <Controller
          control={control}
          name="avaluoCentavos"
          render={({ field }) => (
            <CampoDinero
              etiqueta="Avalúo catastral"
              valorCentavos={field.value}
              onCambio={field.onChange}
              error={errors.avaluoCentavos?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="avaluoAnio"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Año del avalúo"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.avaluoAnio?.message}
              keyboardType="number-pad"
              maxLength={4}
              returnKeyType="done"
            />
          )}
        />
      </GrupoCampos>

      {props.modo === 'crear' ? (
        <SeccionFoto
          titulo="Foto de portada (opcional)"
          url={foto?.uri ?? null}
          descripcion="Vista previa de la foto de portada"
          onElegida={setFoto}
          onQuitar={foto ? () => setFoto(null) : undefined}
          elegirSinFoto
          deshabilitado={isSubmitting}
        />
      ) : (
        props.alFinal
      )}
    </Formulario>
  );
}
