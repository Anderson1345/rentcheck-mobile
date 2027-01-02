import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, useRef, useState } from 'react';
import { Controller, type Resolver, useForm, useWatch } from 'react-hook-form';
import { type TextInputInstance, View } from 'react-native';

import type { ArchivoFoto, DatosActualizarInmueble, TipoUnidad, UsoPermitido } from '../../api/inmuebles';
import { esBogota, LOCALIDADES } from '../../anuncio/localidades';
import { mensajeDeErrorInmueble } from '../../api/errores';
import { usePortalActivo } from '../../consultas/capacidades';
import {
  camposCambiados,
  type DatosFormularioCrear,
  type DatosFormularioEditar,
  esquemaCrearInmueble,
  esquemaEditarSinMatricula,
  esquemaEditarInmueble,
} from '../../inmuebles/esquemas';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { Aviso } from '../Aviso';
import { CampoDinero } from '../CampoDinero';
import { CampoTexto } from '../CampoTexto';
import { Enlace } from '../v6/Acciones';
import { Formulario, GrupoCampos } from '../v6/Formulario';
import { Celda, Cuadricula } from '../v6/Listas';
import { Opciones } from '../v6/Opciones';
import { useEspacioJusto } from '../v6/useEspacioJusto';
import { RespuestaPuesta } from '../v6/RespuestaPuesta';
import { SeccionFoto } from './SeccionFoto';
import { SelectorEstrato } from './SelectorEstrato';

/** Qué se agrega. Dice para qué se usa y, si hace falta, el tipo de la unidad que el servidor crea con él. */
const CLASES = [
  { clave: 'edificio', titulo: 'Edificio', uso: 'RESIDENCIAL', tipo: null },
  // Quien tiene uno solo: funciona como la casa.
  { clave: 'apartamento', titulo: 'Apartamento', uso: 'RESIDENCIAL', tipo: 'APARTAMENTO' },
  { clave: 'casa', titulo: 'Casa', uso: 'RESIDENCIAL', tipo: 'CASA' },
  { clave: 'local', titulo: 'Local', uso: 'COMERCIAL', tipo: null },
  { clave: 'parqueadero', titulo: 'Parqueo', uso: 'COMERCIAL', tipo: 'PARQUEADERO' },
] as const satisfies readonly {
  clave: string;
  titulo: string;
  uso: UsoPermitido;
  tipo: TipoUnidad | null;
}[];

type Props =
  | {
      modo: 'crear';
      /** Los de otro inmueble de la persona, si lo hay: salen puestos y se ven antes de guardar. */
      deOtro?: { ciudad: string; estrato: number | null };
      /** Debe lanzar si falla: el formulario muestra el mensaje por código. */
      onCrear: (
        datos: DatosFormularioCrear,
        foto: ArchivoFoto | null,
        tipo: TipoUnidad | null,
      ) => Promise<void>;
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
 * Agregar y editar un inmueble. Al agregarlo se pregunta qué es, dónde queda y la matrícula, que el servidor exige; el
 * avalúo y la foto se ponen ahí mismo si se quiere. Al editarlo, cada dato ya está puesto y se toca para cambiarlo.
 */
export function FormularioInmueble(props: Props) {
  const crear = props.modo === 'crear';
  const iniciales = props.modo === 'editar' ? props.valoresIniciales : null;
  const deOtro = props.modo === 'crear' ? props.deOtro : undefined;
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [avisoSinCambios, setAvisoSinCambios] = useState(false);
  const [clase, setClase] = useState<(typeof CLASES)[number]>(CLASES[0]);
  const [verAvaluo, setVerAvaluo] = useState(false);
  const [verFoto, setVerFoto] = useState(false);
  const [foto, setFoto] = useState<ArchivoFoto | null>(null);
  const justo = useEspacioJusto();
  const portal = usePortalActivo();
  const matricula = useRef<TextInputInstance>(null);
  // handleSubmit no impide un segundo envío mientras el primero espera al servidor.
  const enviando = useRef(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    // En editar el esquema no tiene el uso de la unidad principal: el resto de campos es idéntico.
    resolver: zodResolver(
      crear
        ? esquemaCrearInmueble
        : iniciales?.matricula_inmobiliaria === ''
          ? esquemaEditarSinMatricula
          : esquemaEditarInmueble,
    ) as unknown as Resolver<Valores>,
    defaultValues: {
      direccion: iniciales?.direccion ?? '',
      ciudad: iniciales?.ciudad ?? deOtro?.ciudad ?? '',
      matricula_inmobiliaria: iniciales?.matricula_inmobiliaria ?? '',
      barrio: iniciales?.barrio ?? '',
      localidad: iniciales?.localidad ?? '',
      estrato: iniciales ? iniciales.estrato : (deOtro?.estrato ?? null),
      uso_unidad_principal: 'RESIDENCIAL',
      avaluoCentavos: iniciales?.avaluoCentavos ?? null,
      avaluoAnio: iniciales?.avaluoAnio ?? '',
    },
  });
  const v = useWatch({ control }) as Valores;
  const verEstrato = !crear || v.uso_unidad_principal === 'RESIDENCIAL';

  const alEnviar = handleSubmit(async (datos) => {
    setErrorServidor(null);
    setAvisoSinCambios(false);
    try {
      if (props.modo === 'crear') {
        await props.onCrear(datos, foto, clase.tipo);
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

  const campoDireccion = (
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
          returnKeyType={crear ? 'next' : 'done'}
          onSubmitEditing={crear ? () => matricula.current?.focus() : undefined}
        />
      )}
    />
  );
  const campoMatricula = (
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
        />
      )}
    />
  );
  const camposAvaluo = (
    <>
      <Controller
        control={control}
        name="avaluoCentavos"
        render={({ field }) => (
          <CampoDinero
            etiqueta="Avalúo catastral"
            valorCentavos={field.value}
            onCambio={field.onChange}
            ayuda="Está en el recibo predial. Sirve para avisarte si pasas el tope legal."
            // El tope de los demás valores no es el de un avalúo: con '' el campo no lo dice.
            error={errors.avaluoCentavos?.message ?? ''}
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
    </>
  );
  const ciudad = (
    <RespuestaPuesta
      testID="respuesta-ciudad"
      pregunta="Ciudad"
      respuesta={v.ciudad.trim() || null}
      abierta={errors.ciudad !== undefined}
      conListo
    >
      {() => (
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
              keyboardType="default"
              autoCapitalize="words"
              returnKeyType="done"
            />
          )}
        />
      )}
    </RespuestaPuesta>
  );
  // Salen en el anuncio: «Niza, Suba, Bogotá».
  const zona = portal ? (
    <>
      <RespuestaPuesta
        testID="respuesta-barrio"
        pregunta="Barrio"
        respuesta={v.barrio?.trim() || 'Sin poner'}
        abierta={errors.barrio !== undefined}
        conListo
      >
        {() => (
          <Controller
            control={control}
            name="barrio"
            render={({ field }) => (
              <CampoTexto
                etiqueta="Barrio"
                valor={field.value ?? ''}
                onCambio={field.onChange}
                onBlur={field.onBlur}
                error={errors.barrio?.message}
                ayuda="Opcional. Sale en el anuncio; la dirección no."
                keyboardType="default"
                autoCapitalize="words"
                maxLength={100}
                returnKeyType="done"
              />
            )}
          />
        )}
      </RespuestaPuesta>
      {esBogota(v.ciudad) ? (
        <RespuestaPuesta
          testID="respuesta-localidad"
          pregunta="Localidad"
          respuesta={v.localidad?.trim() || 'Sin poner'}
        >
          {(cerrar) => (
            <Controller
              control={control}
              name="localidad"
              render={({ field }) => (
                <View style={{ gap: 8 }}>
                  <Opciones
                    testID="localidad"
                    accessibilityLabel="Localidad"
                    opciones={LOCALIDADES.map((clave) => ({ clave, etiqueta: clave }))}
                    elegida={LOCALIDADES.find((l) => l === field.value) ?? null}
                    onElegir={(localidad) => {
                      field.onChange(localidad);
                      cerrar();
                    }}
                  />
                  {field.value ? (
                    <Enlace
                      alInicio
                      titulo="Quitar la localidad"
                      onPress={() => {
                        field.onChange('');
                        cerrar();
                      }}
                    />
                  ) : null}
                </View>
              )}
            />
          )}
        </RespuestaPuesta>
      ) : null}
    </>
  ) : null;
  const estrato = verEstrato ? (
    <RespuestaPuesta
      testID="respuesta-estrato"
      pregunta="Estrato"
      respuesta={v.estrato === null ? (crear ? null : 'Sin poner') : String(v.estrato)}
      abierta={errors.estrato !== undefined}
    >
      {(cerrar) => (
        <Controller
          control={control}
          name="estrato"
          render={({ field }) => (
            <View>
              <SelectorEstrato
                valor={field.value}
                onCambio={(valor) => {
                  field.onChange(valor);
                  cerrar();
                }}
                error={errors.estrato?.message}
              />
              {!crear && field.value !== null ? (
                <Enlace
                  alInicio
                  titulo="Quitar estrato"
                  onPress={() => {
                    field.onChange(null);
                    cerrar();
                  }}
                />
              ) : null}
            </View>
          )}
        />
      )}
    </RespuestaPuesta>
  ) : null;

  return (
    <Formulario
      titulo={crear ? '¿Qué vas a agregar?' : 'Datos del inmueble'}
      respaldo="/inmuebles"
      accion={{ titulo: 'Guardar', onPress: () => void enviar() }}
      enviando={isSubmitting}
      error={errorServidor}
      sobreElBoton={
        avisoSinCambios ? <Aviso mensaje="No hiciste ningún cambio." tono="informacion" /> : null
      }
    >
      {props.modo === 'crear' ? (
        <>
          <View accessibilityRole="radiogroup" accessibilityLabel="¿Qué vas a agregar?">
            <Cuadricula>
              {CLASES.map((c) => (
                <Celda
                  key={c.clave}
                  testID={`clase-${c.clave}`}
                  // Con letra grande «Apartamento» no cabe en media pantalla y una palabra no se parte.
                  titulo={justo && c.clave === 'apartamento' ? 'Apto' : c.titulo}
                  accessibilityLabel={c.titulo}
                  dibujo={c.clave === 'apartamento' ? 'puerta' : c.clave}
                  elegida={c.clave === clase.clave}
                  onPress={() => {
                    setClase(c);
                    setValue('uso_unidad_principal', c.uso);
                  }}
                />
              ))}
            </Cuadricula>
          </View>
          <GrupoCampos>
            {campoDireccion}
            {campoMatricula}
          </GrupoCampos>
          <View>
            {ciudad}
            {zona}
            {estrato}
          </View>
          {verAvaluo ? (
            <GrupoCampos>{camposAvaluo}</GrupoCampos>
          ) : null}
          {verFoto ? (
            <SeccionFoto
              titulo="Foto"
              url={foto?.uri ?? null}
              descripcion="Vista previa de la foto de portada"
              onElegida={setFoto}
              onQuitar={foto ? () => setFoto(null) : undefined}
              elegirSinFoto
              deshabilitado={isSubmitting}
            />
          ) : null}
          {verAvaluo && verFoto ? null : (
            <View style={{ gap: 8 }}>
              {verAvaluo ? null : (
                <Enlace titulo="Poner el avalúo" onPress={() => setVerAvaluo(true)} />
              )}
              {verFoto ? null : <Enlace titulo="Poner una foto" onPress={() => setVerFoto(true)} />}
            </View>
          )}
        </>
      ) : (
        <>
          {props.foto}
          <View>
            <RespuestaPuesta
              testID="respuesta-direccion"
              pregunta="Dirección"
              respuesta={v.direccion.trim() || null}
              abierta={errors.direccion !== undefined}
              conListo
            >
              {() => campoDireccion}
            </RespuestaPuesta>
            {ciudad}
            {zona}
            {estrato}
            <RespuestaPuesta
              testID="respuesta-matricula"
              pregunta="Matrícula inmobiliaria"
              respuesta={v.matricula_inmobiliaria.trim() || 'Sin poner'}
              abierta={errors.matricula_inmobiliaria !== undefined}
              conListo
            >
              {() => campoMatricula}
            </RespuestaPuesta>
            <RespuestaPuesta
              testID="respuesta-avaluo"
              pregunta="Avalúo catastral"
              respuesta={
                v.avaluoCentavos === null
                  ? 'Sin poner'
                  : `${centavosAPesosTexto(v.avaluoCentavos)}${v.avaluoAnio ? `, de ${v.avaluoAnio}` : ''}`
              }
              abierta={errors.avaluoCentavos !== undefined || errors.avaluoAnio !== undefined}
              conListo
            >
              {() => camposAvaluo}
            </RespuestaPuesta>
          </View>
          {props.alFinal}
        </>
      )}
    </Formulario>
  );
}
