import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { type ContratoDetalle, corregirInquilino, type RespuestaCorreccion } from '@/api/contratos';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  CargaContrato,
  confirmarAccion,
  MensajeAccion,
} from '@/componentes/contratos/AccionesContrato';
import { CodigoAcceso, EnviarCodigo } from '@/componentes/contratos/CodigoAcceso';
import { ResultadoCorreccion } from '@/componentes/contratos/TerminacionYCorreccion';
import { Boton } from '@/componentes/v6/Boton';
import { ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { AvisoV6 } from '@/componentes/v6/Listas';
import { puedeCorregir } from '@/contratos/acciones';
import {
  camposCambiadosInquilino,
  erroresInquilino,
  type ValoresInquilino,
} from '@/contratos/correccion';
import { yaExistia } from '@/existente/reglas';
import { useEnvioReintentable } from '@/contratos/useAccionContrato';
import { primerNombre } from '@/pagos/presentacion';

const TITULO = 'Corregir los datos de la persona';

// Corregir los datos de la persona (v6, pantalla 47): solo lo que cambió y, sin cambios, ninguna llamada. Cambiar la cédula
// invalida el código anterior: se avisa junto al campo y se confirma antes de enviar. Solo sin vincular y
// PROGRAMADO o ACTIVO, como en el detalle (puedeCorregir).
export default function CorregirInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo={TITULO}>
      {(contrato) => <DatosPorCorregir contrato={contrato} />}
    </CargaContrato>
  );
}

function DatosPorCorregir({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const original: ValoresInquilino = {
    nombre: contrato.inquilino.nombre,
    telefono: contrato.inquilino.telefono ?? '',
    cedula: contrato.inquilino.cedula ?? '',
  };
  const existia = yaExistia(contrato);
  const [valores, setValores] = useState<ValoresInquilino>(original);
  const [errores, setErrores] = useState<Partial<Record<keyof ValoresInquilino, string>>>({});
  const [sinCambios, setSinCambios] = useState(false);
  const envio = useEnvioReintentable<RespuestaCorreccion>(contrato.id);
  const poner = (parcial: Partial<ValoresInquilino>) => setValores((v) => ({ ...v, ...parcial }));

  if (envio.fase === 'exito' && envio.resultado) {
    const nuevo = envio.resultado.codigo_acceso;
    const nombre = valores.nombre.trim() || original.nombre;
    return (
      <ResultadoAccion
        dibujo="contrato"
        titulo="Datos corregidos"
        acciones={
          nuevo ? (
            <>
              <EnviarCodigo acceso={nuevo} nombreInquilino={nombre} />
              <Boton titulo="Volver al contrato" variante="secundario" onPress={() => router.back()} />
            </>
          ) : undefined
        }
      >
        <ResultadoCorreccion
          contratoId={contrato.id}
          respuesta={envio.resultado}
          sinDocumento={existia}
        />
        {nuevo ? (
          // Solo el código nuevo: el anterior ya no sirve y no se vuelve a mostrar.
          <CodigoAcceso acceso={nuevo} nombreInquilino={nombre} />
        ) : null}
      </ResultadoAccion>
    );
  }

  // Antes de enviar, la pantalla solo se ofrece cuando el detalle la ofrecería.
  if (envio.fase === 'inactivo' && !puedeCorregir(contrato)) return <AccionNoDisponible />;

  function guardar() {
    setSinCambios(false);
    const encontrados = erroresInquilino(valores, { sinCedula: original.cedula === '' });
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;
    const cambios = camposCambiadosInquilino(original, valores);
    if (Object.keys(cambios).length === 0) {
      setSinCambios(true);
      return;
    }
    const enviar = () => void envio.enviar(() => corregirInquilino(contrato.id, cambios));
    if (cambios.cedula !== undefined) {
      confirmarAccion(
        original.cedula ? 'Cambiar la cédula' : 'Agregar la cédula',
        'El código de acceso anterior dejará de servir y se genera uno nuevo.',
        'Guardar',
        enviar,
      );
    } else {
      enviar();
    }
  }

  return (
    <Formulario
      bajada={contrato.unidad.nombre}
      titulo={TITULO}
      respaldo="/contratos-arrendador"
      accion={{ titulo: 'Guardar', detalle: existia ? undefined : 'Se hace una versión nueva', onPress: guardar }}
      enviando={envio.fase === 'enviando'}
      sobreElBoton={
        <>
          {sinCambios ? <Aviso tono="informacion" mensaje="No hiciste ningún cambio." /> : null}
          <MensajeAccion
            fase="inactivo"
            error={envio.error}
            onVerificar={() => undefined}
            recargable={envio.recargable}
            onRecargar={() => void envio.recargar()}
          />
        </>
      }
    >
      <AvisoV6
        dibujo="candado"
        titulo="Todavía puedes corregir"
        texto={`Cuando ${primerNombre(original.nombre)} entre con su código, estos datos quedan fijos.`}
      />
      <GrupoCampos titulo="La persona">
        <CampoTexto
          etiqueta="Nombre completo"
          valor={valores.nombre}
          onCambio={(nombre) => poner({ nombre })}
          error={errores.nombre}
          keyboardType="default"
          autoCapitalize="words"
          returnKeyType="next"
        />
        <CampoTexto
          etiqueta="Cédula"
          valor={valores.cedula}
          onCambio={(cedula) => poner({ cedula })}
          ayuda={
            original.cedula
              ? 'Si la cambias, se crea un código nuevo y el anterior deja de servir.'
              : 'Hace falta si después le haces un contrato. Al agregarla se crea un código nuevo y el anterior deja de servir.'
          }
          error={errores.cedula}
          keyboardType="default"
          autoCapitalize="characters"
          returnKeyType="next"
        />
        <CampoTexto
          etiqueta="Celular"
          valor={valores.telefono}
          onCambio={(telefono) => poner({ telefono })}
          error={errores.telefono}
          keyboardType="phone-pad"
          returnKeyType="done"
        />
      </GrupoCampos>
    </Formulario>
  );
}
