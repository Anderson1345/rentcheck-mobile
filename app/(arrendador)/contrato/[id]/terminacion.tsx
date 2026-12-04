import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { solicitarTerminacion } from '@/api/contratos';
import { Aviso } from '@/componentes/Aviso';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { AccionLegalMantener } from '@/componentes/contratos/AccionLegalMantener';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  CargaContrato,
  MensajeAccion,
  NoEncontradoContrato,
  ResumenCambio,
} from '@/componentes/contratos/AccionesContrato';
import { SelectorFecha } from '@/componentes/contratos/PasoFechas';
import { PantallaPila } from '@/componentes/PantallaPila';
import { Texto } from '@/componentes/Texto';
import {
  ADVERTENCIA_TERMINACION,
  puedeSolicitarTerminacion,
  textoResumenSolicitud,
} from '@/contratos/acciones';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { colores, espaciado } from '@/tema';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

const MAXIMO_MOTIVO = 1000;

// Terminación anticipada (rediseño R4-E): arriba el resumen (fecha de fin actual → fecha efectiva elegida;
// la otra parte debe confirmarla), la advertencia obligatoria completa, el motivo y la fecha con su
// etiqueta y "Solicitar terminación" en la barra fija. Solo con el contrato ACTIVO y sin solicitud, como en
// el detalle (puedeSolicitarTerminacion).
export default function TerminacionAnticipada() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const accion = useAccionContrato(id, 'solicitarTerminacion');
  const hoy = useMemo(() => hoyBogota(), []);
  // El motivo es dato del contrato: solo vive aquí, nunca se registra.
  const [motivo, setMotivo] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  // Sube cuando falta el motivo: devuelve el botón de mantener al inicio.
  const [intentosSinMotivo, setIntentosSinMotivo] = useState(0);

  return (
    <CargaContrato id={id} sinMarco noEncontrado={() => <NoEncontradoContrato />}>
      {(contrato) => {
        if (accion.fase === 'exito') {
          return (
            <PantallaPila
              accionFija={<AccionPrincipal titulo="Listo" onPress={() => router.back()} />}
            >
              <Aviso tono="exito" mensaje="Solicitud enviada. La otra parte debe confirmarla." />
            </PantallaPila>
          );
        }

        // Antes de actuar, la pantalla solo se ofrece cuando el detalle la ofrecería.
        if (accion.fase === 'inactivo' && !puedeSolicitarTerminacion(contrato)) {
          return <AccionNoDisponible />;
        }

        function solicitar() {
          const texto = motivo.trim();
          if (texto === '') {
            setErrorMotivo('Escribe el motivo de la terminación.');
            setIntentosSinMotivo((n) => n + 1);
            return;
          }
          setErrorMotivo(null);
          void accion.iniciar(() => solicitarTerminacion(id, texto, fecha));
        }

        return (
          <PantallaPila
            accionFija={
              accion.fase === 'incierto' ? undefined : (
                <AccionLegalMantener
                  titulo="Mantén para solicitar la terminación"
                  accessibilityLabel="Mantén presionado para solicitar la terminación anticipada"
                  fase={accion.fase}
                  reinicioExterno={intentosSinMotivo}
                  onConfirmar={solicitar}
                  testID="mantener-solicitar-terminacion"
                />
              )
            }
          >
            <ResumenCambio
              filas={[
                { etiqueta: 'Fecha de fin actual', valor: formatearFechaLarga(contrato.fecha_fin) },
                { etiqueta: 'Fecha efectiva', valor: formatearFechaLarga(fecha) },
                { etiqueta: 'Después', valor: 'la otra parte debe confirmarla' },
              ]}
            />
            <Aviso tono="advertencia" mensaje={ADVERTENCIA_TERMINACION} />
            <Texto variante="cuerpo" color={colores.textoSecundario} testID="resumen-solicitud">
              {textoResumenSolicitud(fecha, motivo.trim() || '…')}
            </Texto>
            <View style={estilos.grupo}>
              <CampoTexto
                etiqueta="Motivo"
                valor={motivo}
                onCambio={setMotivo}
                error={errorMotivo ?? undefined}
                keyboardType="default"
                autoCapitalize="sentences"
                maxLength={MAXIMO_MOTIVO}
                returnKeyType="done"
              />
              <Texto variante="secundario" color={colores.textoSecundario}>
                {`${motivo.length} / ${MAXIMO_MOTIVO}`}
              </Texto>
            </View>
            <SelectorFecha etiqueta="Fecha efectiva" valor={fecha} hoy={hoy} onCambio={setFecha} />
            <MensajeAccion
              fase={accion.fase}
              error={accion.error}
              onVerificar={() => void accion.verificar()}
              recargable={accion.recargable}
              onRecargar={() => void accion.recargar()}
            />
          </PantallaPila>
        );
      }}
    </CargaContrato>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espaciado.xs },
});
