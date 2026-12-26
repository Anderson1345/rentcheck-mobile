import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useRef, useState } from 'react';
import { Controller, type Resolver, useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { ErrorApi } from '@/api/cliente';
import { detalleTecnico, mensajeDeError } from '@/api/errores';
import type { PerfilInquilino } from '@/api/inquilino';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { SeccionFoto } from '@/componentes/inmuebles/SeccionFoto';
import { useSubidaFoto } from '@/componentes/inmuebles/useSubidaFoto';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { Dato } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo } from '@/componentes/v6/Textos';
import {
  useActualizarPerfilInquilino,
  usePerfilInquilino,
  useSubirFotoCedulaInquilino,
} from '@/consultas/inquilino';
import {
  camposCambiadosPerfilInquilino,
  esquemaPerfilInquilino,
  type ValoresPerfilInquilino,
} from '@/perfil/esquemas';

const TITULO = 'Mi perfil';
const RESPALDO = '/mas';

// Mi perfil del inquilino (v6, pantalla 90): nombre y celular se editan; cédula y
// correo son filas de solo lectura. El cambio NO modifica los contratos: conservan lo que escribió el
// arrendador. «Guardar cambios» (con sus avisos) va fijo abajo.
export default function MiPerfilInquilino() {
  const { data: perfil, isPending, error, refetch } = usePerfilInquilino();
  const volver = useVolver(RESPALDO);

  if (perfil === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {isPending ? (
          <Esqueleto filas={3} />
        ) : error instanceof ErrorApi && error.status === 404 ? (
          <Grupo>
            <EstadoVacio
              dibujo="cedula"
              titulo="No encontrado"
              detalle="No pudimos encontrar tu perfil."
            />
            <Boton titulo="Reintentar" variante="secundario" onPress={() => void refetch()} />
          </Grupo>
        ) : (
          <ErrorConReintento que="tu perfil" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  return <FormularioPerfil key={perfil.id} perfil={perfil} />;
}

function FormularioPerfil({ perfil }: { perfil: PerfilInquilino }) {
  const actualizar = useActualizarPerfilInquilino();
  const [guardado, setGuardado] = useState(false);
  const [sinCambios, setSinCambios] = useState(false);
  const [errorServidor, setErrorServidor] = useState<{
    mensaje: string;
    detalle: string | null;
  } | null>(null);
  const enviando = useRef(false);
  const telefono = useRef<TextInputInstance>(null);
  const original: ValoresPerfilInquilino = {
    nombre: perfil.nombre,
    telefono: perfil.telefono ?? '',
  };

  const esquema = useMemo(() => esquemaPerfilInquilino(original.telefono), [original.telefono]);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ValoresPerfilInquilino>({
    resolver: zodResolver(esquema) as unknown as Resolver<ValoresPerfilInquilino>,
    defaultValues: original,
  });

  const alEnviar = handleSubmit(async (valores) => {
    setErrorServidor(null);
    setGuardado(false);
    setSinCambios(false);
    const cambios = camposCambiadosPerfilInquilino(original, valores);
    if (Object.keys(cambios).length === 0) {
      setSinCambios(true);
      return;
    }
    try {
      // El PATCH es idempotente: tras "sin respuesta" se puede reintentar directo.
      await actualizar.mutateAsync(cambios);
      setGuardado(true);
    } catch (falla) {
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

  return (
    <Formulario
      titulo={TITULO}
      bajada="Tus contratos conservan los datos que ya tenían"
      respaldo={RESPALDO}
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
      <GrupoCampos titulo="Tus datos">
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
              returnKeyType="done"
              onSubmitEditing={() => void enviar()}
            />
          )}
        />
      </GrupoCampos>
      <FotoCedula perfil={perfil} />
      <Grupo testID="datos-fijos">
        <Dato nombre="Cédula" valor={perfil.cedula ?? 'No registrada'} />
        <Dato nombre="Correo" valor={perfil.correo ?? 'No registrado'} />
        <Apoyo>La cédula y el correo no se cambian aquí.</Apoyo>
      </Grupo>
    </Formulario>
  );
}

/**
 * Foto de la cédula: documento SENSIBLE. La URL firmada solo vive en la caché en memoria de la
 * consulta; la imagen usa cachePolicy "memory" (no se guarda en disco) y no lleva clave de caché.
 * Ni la URL ni la foto se registran, ni salen en mensajes de error.
 */
function FotoCedula({ perfil }: { perfil: PerfilInquilino }) {
  const subirFoto = useSubirFotoCedulaInquilino();
  const subida = useSubidaFoto((foto) => subirFoto.mutateAsync(foto));
  const { refetch } = usePerfilInquilino();
  return (
    <SeccionFoto
      titulo="Foto de tu cédula"
      url={perfil.foto_cedula_url}
      cachePolicy="memory"
      dibujo="cedula"
      descripcion="Foto de tu cédula"
      nota="Es privada, solo para tus contratos."
      subida={subida}
      onElegida={(foto) => void subida.elegir(foto)}
      alFallarUrl={() => void refetch({ cancelRefetch: false })}
    />
  );
}
