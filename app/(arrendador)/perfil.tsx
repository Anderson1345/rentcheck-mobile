import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, type Resolver, useForm, useWatch } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { ErrorApi } from '@/api/cliente';
import { detalleTecnico, mensajeDeError } from '@/api/errores';
import type { PerfilArrendador } from '@/api/perfil';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { EstadoMensaje } from '@/componentes/v6/EstadoMensaje';
import { SeccionFoto } from '@/componentes/inmuebles/SeccionFoto';
import { useSubidaFoto } from '@/componentes/inmuebles/useSubidaFoto';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { Dato } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { TarjetaLlave } from '@/componentes/v6/TarjetaLlave';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { usePortalActivo } from '@/consultas/capacidades';
import { useActualizarPerfil, usePerfil, useSubirFotoCedula } from '@/consultas/perfil';
import { camposCambiadosPerfil, esquemaPerfil, type ValoresPerfil } from '@/perfil/esquemas';

const TITULO = 'Mi perfil';
const BAJADA = 'Lo que aparece en tus contratos';

// Mi perfil del arrendador (v6, pantalla 36): los mismos campos y validaciones de siempre; el correo solo se lee y
// «Guardar cambios» (con sus avisos) va fijo abajo.
export default function MiPerfil() {
  const { data: perfil, isPending, error, refetch } = usePerfil();
  const volver = useVolver('/mas-arrendador');

  if (perfil === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} bajada={BAJADA} onVolver={volver} />}>
        {isPending ? (
          <Esqueleto filas={3} />
        ) : error instanceof ErrorApi && error.status === 404 ? (
          <EstadoMensaje titulo="No encontrado" mensaje="No pudimos encontrar tu perfil.">
            <Boton titulo="Reintentar" variante="secundario" onPress={() => void refetch()} />
          </EstadoMensaje>
        ) : (
          <ErrorConReintento que="tu perfil" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  return <FormularioPerfil key={perfil.id} perfil={perfil} />;
}

function FormularioPerfil({ perfil }: { perfil: PerfilArrendador }) {
  const volver = useVolver('/mas-arrendador');
  const portal = usePortalActivo();
  // Desde lo que falta para publicar se viene solo por la matrícula: va de primera y, al guardarla, se vuelve.
  const [porMatricula, setPorMatricula] = useState(false);
  const actualizar = useActualizarPerfil();
  const [guardado, setGuardado] = useState(false);
  const [sinCambios, setSinCambios] = useState(false);
  const [errorServidor, setErrorServidor] = useState<{
    mensaje: string;
    detalle: string | null;
  } | null>(null);
  const enviando = useRef(false);
  const telefono = useRef<TextInputInstance>(null);
  const cedula = useRef<TextInputInstance>(null);
  const llave = useRef<TextInputInstance>(null);
  const original: ValoresPerfil = {
    nombre: perfil.nombre,
    telefono: perfil.telefono,
    cedula: perfil.cedula ?? '',
    llave_breb: perfil.llave_breb ?? '',
    matricula_arrendador: perfil.matricula_arrendador ?? '',
  };
  const esquema = useMemo(() => esquemaPerfil(original.cedula), [original.cedula]);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ValoresPerfil>({
    resolver: zodResolver(esquema) as unknown as Resolver<ValoresPerfil>,
    defaultValues: original,
  });

  const llaveEscrita = useWatch({ control, name: 'llave_breb' });

  const alEnviar = handleSubmit(async (valores) => {
    setErrorServidor(null);
    setGuardado(false);
    setSinCambios(false);
    const cambios = camposCambiadosPerfil(original, valores);
    if (Object.keys(cambios).length === 0) {
      setSinCambios(true);
      return;
    }
    try {
      await actualizar.mutateAsync(cambios);
      setGuardado(true);
      if (porMatricula) volver();
    } catch (falla) {
      // La llave inválida se explica en su campo (una sola vez); lo demás, sobre el botón.
      if (falla instanceof ErrorApi && falla.codigo === 'LLAVE_BREB_INVALIDA') {
        setError('llave_breb', { message: mensajeDeError(falla) });
        return;
      }
      setErrorServidor({ mensaje: mensajeDeError(falla), detalle: detalleTecnico(falla) });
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

  const matricula = portal ? (
    <GrupoCampos titulo="Tu matrícula de arrendador">
      <Controller
        control={control}
        name="matricula_arrendador"
        render={({ field }) => (
          <CampoTexto
            etiqueta="Número de la matrícula"
            valor={field.value ?? ''}
            onCambio={field.onChange}
            onBlur={field.onBlur}
            error={errors.matricula_arrendador?.message}
            ayuda="La ley la pide a quien pasa de cinco contratos de vivienda (Ley 820 de 2003, art. 28). Consúltalo en la alcaldía."
            keyboardType="default"
            autoCapitalize="characters"
            maxLength={40}
            returnKeyType="done"
          />
        )}
      />
    </GrupoCampos>
  ) : null;

  return (
    <Formulario
      titulo={TITULO}
      bajada={BAJADA}
      respaldo="/mas-arrendador"
      accion={{ titulo: 'Guardar cambios', onPress: () => void enviar() }}
      enviando={isSubmitting}
      guardado={guardado}
      error={errorServidor?.mensaje}
      sobreElBoton={
        <>
          <DetalleTecnico detalle={errorServidor?.detalle ?? null} />
          {guardado ? <Aviso mensaje="Cambios guardados." tono="exito" /> : null}
          {sinCambios ? <Aviso mensaje="No hiciste ningún cambio." tono="informacion" /> : null}
        </>
      }
    >
      {portal ? <VinoPorLaMatricula alSaber={setPorMatricula} /> : null}
      {porMatricula ? matricula : null}
      <GrupoCampos>
        <Controller
          control={control}
          name="nombre"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Nombre completo"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.nombre?.message}
              keyboardType="default"
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => telefono.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="telefono"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Celular"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.telefono?.message}
              inputRef={telefono}
              keyboardType="phone-pad"
              returnKeyType="next"
              onSubmitEditing={() => cedula.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="cedula"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Cédula o NIT"
              valor={field.value}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.cedula?.message}
              ayuda="Se necesita para hacer contratos."
              inputRef={cedula}
              keyboardType="number-pad"
              maxLength={16}
              returnKeyType="next"
              onSubmitEditing={() => llave.current?.focus()}
            />
          )}
        />
      </GrupoCampos>

      <FotoCedula perfil={perfil} />
      <GrupoCampos
        titulo="Aquí te pagan"
        explicacion="Tu inquilino la copia para pagarte."
      >
        {perfil.llave_breb ? (
          <TarjetaLlave llave={perfil.llave_breb} titular={perfil.nombre} />
        ) : null}
        <Controller
          control={control}
          name="llave_breb"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Tu llave Bre-B (opcional)"
              valor={field.value ?? ''}
              onCambio={field.onChange}
              onBlur={field.onBlur}
              error={errors.llave_breb?.message}
              ayuda="Celular, correo, documento o llave alfanumérica; sin espacios."
              inputRef={llave}
              keyboardType="default"
              autoCapitalize="none"
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={() => void enviar()}
            />
          )}
        />
        {(llaveEscrita ?? '').trim() === '' ? (
          <Aviso
            tono="informacion"
            mensaje="Si no registras tu llave, tu inquilino solo verá los datos de recaudo."
          />
        ) : null}
      </GrupoCampos>
      {porMatricula ? null : matricula}
      <Dato testID="dato-perfil" nombre="Correo, no se puede cambiar" valor={perfil.correo} />
    </Formulario>
  );
}

/** Lo que trae la dirección solo importa con el portal activo. */
function VinoPorLaMatricula({ alSaber }: { alSaber: (vino: boolean) => void }) {
  const { campo } = useLocalSearchParams<{ campo?: string }>();
  useEffect(() => alSaber(campo === 'matricula'), [alSaber, campo]);
  return null;
}

/**
 * Foto de la cédula/NIT: documento SENSIBLE. La URL firmada solo vive en la caché en memoria de
 * la consulta; la imagen usa cachePolicy "memory" (no se guarda en disco) y no lleva clave de
 * caché. Ni la URL ni la foto se registran, ni salen en mensajes de error.
 */
function FotoCedula({ perfil }: { perfil: PerfilArrendador }) {
  const subirFoto = useSubirFotoCedula();
  const subida = useSubidaFoto((foto) => subirFoto.mutateAsync(foto));
  const { refetch } = usePerfil();
  return (
    <SeccionFoto
      titulo="Foto de tu cédula o NIT"
      url={perfil.foto_cedula_nit_url}
      cachePolicy="memory"
      dibujo="cedula"
      descripcion="Foto de tu cédula o NIT"
      nota="Es privada: solo se usa para tus contratos."
      subida={subida}
      onElegida={(foto) => void subida.elegir(foto)}
      alFallarUrl={() => void refetch({ cancelRefetch: false })}
    />
  );
}
