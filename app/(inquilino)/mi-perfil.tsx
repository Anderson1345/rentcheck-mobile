import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { Controller, type Resolver, useForm } from 'react-hook-form';
import { type TextInputInstance, View } from 'react-native';

import { ErrorApi } from '@/api/cliente';
import { detalleTecnico, mensajeDeError } from '@/api/errores';
import type { PerfilInquilino } from '@/api/inquilino';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { SeccionFoto } from '@/componentes/inmuebles/SeccionFoto';
import { useSubidaFoto } from '@/componentes/inmuebles/useSubidaFoto';
import { Boton } from '@/componentes/v5/Boton';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { FilaDato } from '@/componentes/v5/FilaDato';
import { Ayuda } from '@/componentes/v5/formulario/Controles';
import { FormularioV5, GrupoCampos } from '@/componentes/v5/formulario/FormularioV5';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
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

// Mi perfil del inquilino (v5, como el del arrendador, sin llave Bre-B): nombre y teléfono se editan; cédula y
// correo son filas de solo lectura. El cambio NO modifica los contratos: conservan lo que escribió el
// arrendador. «Guardar cambios» (con sus avisos) va fijo abajo.
export default function MiPerfilInquilino() {
  const { data: perfil, isPending, error, refetch } = usePerfilInquilino();

  if (perfil === undefined) {
    return (
      <PantallaV5 titulo={TITULO} respaldo={RESPALDO}>
        {isPending ? (
          <EsqueletoCarga filas={3} />
        ) : error instanceof ErrorApi && error.status === 404 ? (
          <EstadoMensaje titulo="No encontrado" mensaje="No pudimos encontrar tu perfil.">
            <Boton titulo="Reintentar" variante="linea" onPress={() => void refetch()} />
          </EstadoMensaje>
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </PantallaV5>
    );
  }

  return <FormularioPerfil key={perfil.id} perfil={perfil} />;
}

const esquema = esquemaPerfilInquilino();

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
  const original: ValoresPerfilInquilino = { nombre: perfil.nombre, telefono: perfil.telefono };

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
    <FormularioV5
      titulo={TITULO}
      respaldo={RESPALDO}
      accion={{ titulo: 'Guardar cambios', onPress: () => void enviar() }}
      enviando={isSubmitting}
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
              etiqueta="Teléfono"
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
        <Ayuda>
          Tus contratos conservan los datos que tu arrendador escribió; este cambio no los modifica.
        </Ayuda>
      </GrupoCampos>
      <View>
        <DatoPerfil etiqueta="Cédula" valor={perfil.cedula ?? 'No registrada'} />
        <DatoPerfil etiqueta="Correo" valor={perfil.correo ?? 'No registrado'} />
        <Ayuda>La cédula y el correo no se pueden cambiar aquí.</Ayuda>
      </View>
      <FotoCedula perfil={perfil} />
    </FormularioV5>
  );
}

/** Un dato de solo lectura. */
function DatoPerfil(props: { etiqueta: string; valor: string }) {
  return (
    <View testID="dato-perfil">
      <FilaDato {...props} />
    </View>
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
      icono="documento"
      descripcion="Foto de tu cédula"
      nota="Es un documento privado: solo se usa para tus contratos."
      subida={subida}
      onElegida={(foto) => void subida.elegir(foto)}
      alFallarUrl={() => void refetch({ cancelRefetch: false })}
    />
  );
}
