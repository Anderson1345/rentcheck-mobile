import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { ErrorApi } from '@/api/cliente';
import { type ContratoDetalle, corregirContrato, type RespuestaCorreccion } from '@/api/contratos';
import { Aviso } from '@/componentes/Aviso';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  CargaContrato,
  MensajeAccion,
} from '@/componentes/contratos/AccionesContrato';
import { SelectorFecha } from '@/componentes/contratos/SelectorFecha';
import { ResultadoCorreccion } from '@/componentes/contratos/TerminacionYCorreccion';
import { Boton } from '@/componentes/v5/Boton';
import { FormularioV5, GrupoCampos } from '@/componentes/v5/formulario/FormularioV5';
import { HojaTope } from '@/componentes/v5/nuevo-contrato/Hojas';
import { primerNombre } from '@/componentes/v5/nuevo-contrato/textos';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { puedeCorregir } from '@/contratos/acciones';
import {
  camposCambiadosContrato,
  type CuerpoCorregirContrato,
  erroresCorreccion,
  type ErroresCorreccion,
  valoresDeContrato,
  type ValoresCorreccion,
} from '@/contratos/correccion';
import { numeroDe } from '@/contratos/detallesError';
import { esPlantillaVivienda } from '@/contratos/plantilla';
import { useEnvioReintentable } from '@/contratos/useAccionContrato';
import { hoyBogota } from '@/utilidades/fechas';

const TITULO = 'Corregir el contrato';

// Corregir datos del contrato (v5): grupos Pago, Fechas y Garantía y condiciones; solo se envía lo que
// cambió y, sin cambios, no se llama al servidor; el depósito solo fuera de vivienda. Solo sin vincular y
// PROGRAMADO o ACTIVO, como en el detalle (puedeCorregir). Si el arriendo nuevo supera el tope legal, se
// advierte y se pide confirmación (D-23), igual que al crear.
export default function CorregirContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo={TITULO}>
      {(contrato) => <Formulario contrato={contrato} />}
    </CargaContrato>
  );
}

function Formulario({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const hoy = useMemo(() => hoyBogota(), []);
  const [valores, setValores] = useState<ValoresCorreccion>(() => valoresDeContrato(contrato));
  const [errores, setErrores] = useState<ErroresCorreccion>({});
  const [sinCambios, setSinCambios] = useState(false);
  const envio = useEnvioReintentable<RespuestaCorreccion>(contrato.id);
  const [tope, setTope] = useState<{
    canonCentavos: number;
    topeCentavos: number | null;
    cambios: CuerpoCorregirContrato;
  } | null>(null);
  const vivienda = esPlantillaVivienda(contrato.tipo_plantilla);
  const poner = (parcial: Partial<ValoresCorreccion>) => setValores((v) => ({ ...v, ...parcial }));

  if (envio.fase === 'exito' && envio.resultado) {
    return (
      <PantallaV5
        ceja={contrato.unidad.nombre}
        titulo="Datos corregidos"
        respaldo="/contratos-arrendador"
        pie={<Boton titulo="Listo" onPress={() => router.back()} />}
      >
        <ResultadoCorreccion contratoId={contrato.id} respuesta={envio.resultado} />
      </PantallaV5>
    );
  }

  // Antes de enviar, la pantalla solo se ofrece cuando el detalle la ofrecería.
  if (envio.fase === 'inactivo' && !puedeCorregir(contrato)) return <AccionNoDisponible />;

  function guardar() {
    setSinCambios(false);
    const encontrados = erroresCorreccion(contrato, valores, hoy);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;
    const cambios = camposCambiadosContrato(contrato, valores);
    if (Object.keys(cambios).length === 0) {
      setSinCambios(true);
      return;
    }
    enviar(cambios);
  }

  function enviar(cambios: CuerpoCorregirContrato) {
    void envio.enviar(
      () => corregirContrato(contrato.id, cambios),
      (falla) => {
        if (!(falla instanceof ErrorApi) || falla.codigo !== 'CANON_SUPERA_TOPE_LEGAL')
          return false;
        setTope({
          canonCentavos: numeroDe(falla.detalles, 'canon_centavos') ?? cambios.canon_centavos ?? 0,
          topeCentavos: numeroDe(falla.detalles, 'tope_centavos'),
          cambios,
        });
        return true;
      },
    );
  }

  return (
    <FormularioV5
      ceja={`${contrato.unidad.nombre} · ${contrato.inquilino.nombre}`}
      titulo={TITULO}
      respaldo="/contratos-arrendador"
      accion={{ titulo: 'Guardar correcciones', onPress: guardar }}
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
      <GrupoCampos
        explicacion={`Puedes corregirlo porque ${primerNombre(contrato.inquilino.nombre)} todavía no ha vinculado el contrato con su código. Después de eso, un cambio se hace con un otrosí. Cada corrección genera una versión nueva del contrato.`}
      />

      <GrupoCampos titulo="Pago">
        <CampoDinero
          etiqueta="Canon mensual"
          valorCentavos={valores.canonCentavos}
          onCambio={(canonCentavos) => poner({ canonCentavos })}
          error={errores.canonCentavos}
        />
        <CampoTexto
          etiqueta="Día de pago (1 a 31)"
          valor={valores.diaPago}
          onCambio={(diaPago) => poner({ diaPago })}
          error={errores.diaPago}
          keyboardType="number-pad"
          maxLength={2}
          returnKeyType="next"
        />
        <CampoTexto
          etiqueta="Forma de pago"
          valor={valores.formaPago}
          onCambio={(formaPago) => poner({ formaPago })}
          error={errores.formaPago}
          keyboardType="default"
          autoCapitalize="sentences"
          returnKeyType="next"
        />
        <CampoTexto
          etiqueta="Datos de recaudo"
          valor={valores.datosRecaudo}
          onCambio={(datosRecaudo) => poner({ datosRecaudo })}
          error={errores.datosRecaudo}
          keyboardType="default"
          autoCapitalize="sentences"
          returnKeyType="next"
        />
        {vivienda ? null : (
          <CampoDinero
            etiqueta="Depósito (opcional)"
            valorCentavos={valores.depositoCentavos}
            onCambio={(depositoCentavos) => poner({ depositoCentavos })}
            error={errores.depositoCentavos}
          />
        )}
      </GrupoCampos>

      <GrupoCampos titulo="Fechas">
        <SelectorFecha
          etiqueta="Fecha de inicio"
          valor={valores.fechaInicio}
          hoy={hoy}
          error={errores.fechaInicio}
          onCambio={(fechaInicio) => poner({ fechaInicio })}
        />
        <SelectorFecha
          etiqueta="Fecha de fin"
          valor={valores.fechaFin}
          hoy={hoy}
          error={errores.fechaFin}
          onCambio={(fechaFin) => poner({ fechaFin })}
        />
      </GrupoCampos>

      <GrupoCampos titulo="Garantía y condiciones">
        <CampoTexto
          etiqueta="Fiador, codeudor o póliza"
          valor={valores.datosFiador}
          onCambio={(datosFiador) => poner({ datosFiador })}
          keyboardType="default"
          autoCapitalize="sentences"
          returnKeyType="next"
        />
        <CampoTexto
          etiqueta="Condiciones particulares"
          valor={valores.condiciones}
          onCambio={(condiciones) => poner({ condiciones })}
          keyboardType="default"
          autoCapitalize="sentences"
          multiline
        />
      </GrupoCampos>

      {tope ? (
        <HojaTope
          titulo="¿Guardar con este arriendo?"
          confirmar="Guardar con este canon"
          canonCentavos={tope.canonCentavos}
          topeCentavos={tope.topeCentavos}
          onConfirmar={() => {
            setTope(null);
            enviar({ ...tope.cambios, confirmar_supera_tope: true });
          }}
          onCambiar={() => setTope(null)}
          onCerrar={() => setTope(null)}
        />
      ) : null}
    </FormularioV5>
  );
}
