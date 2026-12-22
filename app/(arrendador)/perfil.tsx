import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useRef, useState } from 'react';
import { Controller, type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, Text, type TextInputInstance, View } from 'react-native';

import { ErrorApi } from '@/api/cliente';
import { detalleTecnico, mensajeDeError } from '@/api/errores';
import type { PerfilArrendador } from '@/api/perfil';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { SeccionFoto } from '@/componentes/inmuebles/SeccionFoto';
import { useSubidaFoto } from '@/componentes/inmuebles/useSubidaFoto';
import { Boton } from '@/componentes/v5/Boton';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { Ayuda } from '@/componentes/v5/formulario/Controles';
import { FormularioV5, GrupoCampos } from '@/componentes/v5/formulario/FormularioV5';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { TarjetaLlave } from '@/componentes/v5/TarjetaLlave';
import { useActualizarPerfil, usePerfil, useSubirFotoCedula } from '@/consultas/perfil';
import { camposCambiadosPerfil, esquemaPerfil, type ValoresPerfil } from '@/perfil/esquemas';
import { fuentes, v5 } from '@/tema';

const TITULO = 'Mi perfil';

// Mi perfil del arrendador (v5): el correo es una fila de solo lectura; nombre, teléfono y cédula se editan
// con sus validaciones de siempre; «Dónde te pagan» muestra la llave guardada como la tarjeta que ve el
// inquilino, con su campo debajo; «Guardar cambios» (con sus avisos) va fijo abajo.
export default function MiPerfil() {
  const { data: perfil, isPending, error, refetch } = usePerfil();

  if (perfil === undefined) {
    return (
      <PantallaV5 titulo={TITULO} respaldo="/mas-arrendador">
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

function FormularioPerfil({ perfil }: { perfil: PerfilArrendador }) {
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

  return (
    <FormularioV5
      titulo={TITULO}
      respaldo="/mas-arrendador"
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
              ayuda="La cédula es obligatoria para confirmar un contrato."
              inputRef={cedula}
              keyboardType="number-pad"
              maxLength={16}
              returnKeyType="next"
              onSubmitEditing={() => llave.current?.focus()}
            />
          )}
        />
        <View>
          <View testID="dato-perfil" style={estilos.dato}>
            <Text style={estilos.etiqueta}>Correo</Text>
            <Text style={estilos.valor}>{perfil.correo}</Text>
          </View>
          <Ayuda>No se puede cambiar.</Ayuda>
        </View>
      </GrupoCampos>

      <GrupoCampos
        titulo="Dónde te pagan"
        explicacion="Tu inquilino copia esta llave para pagarte el arriendo."
      >
        {perfil.llave_breb ? (
          <TarjetaLlave llave={perfil.llave_breb} titular={perfil.nombre} />
        ) : null}
        <Controller
          control={control}
          name="llave_breb"
          render={({ field }) => (
            <CampoTexto
              etiqueta="Llave Bre-B (opcional)"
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
      <FotoCedula perfil={perfil} />
    </FormularioV5>
  );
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
      titulo="Foto de la cédula o NIT"
      url={perfil.foto_cedula_nit_url}
      cachePolicy="memory"
      icono="documento"
      descripcion="Foto de tu cédula o NIT"
      nota="Es un documento privado: solo se usa para tus contratos."
      subida={subida}
      onElegida={(foto) => void subida.elegir(foto)}
      alFallarUrl={() => void refetch({ cancelRefetch: false })}
    />
  );
}

const estilos = StyleSheet.create({
  dato: { gap: 3, paddingBottom: 6 },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.tinta },
  valor: { fontFamily: fuentes.media, fontSize: 17, lineHeight: 24, color: v5.colores.tinta },
});
