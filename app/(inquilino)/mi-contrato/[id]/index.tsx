import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Linking, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { type ContratoInquilinoDetalle, listarDocumentosInquilino } from '@/api/inquilino';
import { AvisosContrato, SeccionDocumentos } from '@/componentes/contratos/LecturaContrato';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { AccionesInquilino } from '@/componentes/inquilino/AccionesInquilino';
import { ContratoNoEncontrado, FotosEntrega } from '@/componentes/inquilino/PortalInquilino';
import { PazYSalvoInquilino } from '@/componentes/recibos/PazYSalvo';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Cifra } from '@/componentes/v5/Cifra';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { FilaDato } from '@/componentes/v5/FilaDato';
import { FilaNavegacion } from '@/componentes/v5/FilaNavegacion';
import { estilosInquilino } from '@/componentes/v5/inquilino/estilos';
import { PantallaV5, useVolver } from '@/componentes/v5/PantallaV5';
import { Titular } from '@/componentes/v5/Titular';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useContratoInquilino, useRefrescarSiNoEncontrado } from '@/consultas/inquilino';
import { formatearPorcentaje } from '@/contratos/acciones';
import { avanceContrato, textoChipContrato, textoDiasRestantes } from '@/contratos/lectura';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { useSesion } from '@/sesion/SesionProvider';
import { v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaCorta, formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

const RESPALDO = '/mi-panel';
/** El estado de pago de la lista (minúsculas) con el nombre que usa el texto del estado. */
const ESTADO_PAGO = { al_dia: 'AL_DIA', en_mora: 'EN_MORA', pendiente: 'PENDIENTE' } as const;

// Mi contrato (v5, documento): las partes, el arriendo, la vigencia y las garantías en filas; después los
// pagos, los documentos y las fotos de entrega; al final, lo que el servidor permite hacer. «Reportar pago» es
// la acción principal con el contrato activo. pdf_contrato_url es obsoleto y fotos_devolucion no se usa. Con
// seccion=documentos (llegada desde un aviso) los documentos van primero.
export default function MiContrato() {
  const router = useRouter();
  const { id, seccion } = useLocalSearchParams<{ id: string; seccion?: string }>();
  const consulta = useContratoInquilino(id);
  const { data: contrato, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  const noEncontrado = useRefrescarSiNoEncontrado(error);
  // Dirección y unidad salen de la lista de contratos (el detalle solo trae el id de la unidad).
  const { lista } = useContratoSeleccionado();
  const resumen = lista.data?.find((c) => c.id === id) ?? null;
  const [refrescando, setRefrescando] = useState(false);
  const volver = useVolver(RESPALDO);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await refetch();
    } finally {
      setRefrescando(false);
    }
  }

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado || contrato === undefined) {
    return (
      <PantallaV5 titulo="Mi contrato" respaldo={RESPALDO}>
        {noEncontrado ? (
          <ContratoNoEncontrado textoBoton="Volver" onPress={volver} />
        ) : isPending ? (
          <EsqueletoCarga filas={4} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </PantallaV5>
    );
  }

  const pago = resumen?.estado_pago ? ESTADO_PAGO[resumen.estado_pago] : undefined;

  // La lista sale del detalle; la URL firmada no se usa de ahí: se pide la lista fresca al descargar.
  const documentos = (
    <View key="documentos" testID="seccion-documentos" style={estilos.documento}>
      <Seccion titulo="Documentos">
        <SeccionDocumentos
          contratoId={id}
          consulta={{
            data: contrato.documentos,
            isPending: false,
            isError: false,
            error: null,
            refetch,
          }}
          pedirLista={listarDocumentosInquilino}
        />
      </Seccion>
      {/* N1-A: solo lectura, el inquilino no lo emite. */}
      <PazYSalvoInquilino contratoId={id} />
    </View>
  );
  const condiciones = (
    <View key="condiciones" testID="seccion-condiciones" style={estilos.documento}>
      <Partes contrato={contrato} />
      <Arriendo contrato={contrato} />
      <Garantias contrato={contrato} />
      <Incrementos contrato={contrato} />
      <Seccion titulo="Pagos">
        <View>
          <FilaNavegacion
            titulo="Estado de cuenta"
            onPress={() =>
              router.push({ pathname: '/mi-contrato/[id]/estado-cuenta', params: { id } })
            }
          />
          <FilaNavegacion
            titulo="Mis recibos"
            detalle="Recibos de tus pagos aprobados"
            onPress={() => router.push({ pathname: '/mi-contrato/[id]/recibos', params: { id } })}
          />
        </View>
      </Seccion>
    </View>
  );

  return (
    <PantallaV5
      ceja={textoChipContrato(contrato.estado, pago)}
      titulo={resumen ? `${resumen.inmueble.direccion} · ${resumen.unidad.nombre}` : 'Mi contrato'}
      respaldo={RESPALDO}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      pie={
        contrato.estado === 'ACTIVO' ? (
          <Boton
            titulo="Reportar pago"
            variante="ambar"
            onPress={() => router.push({ pathname: '/reportar-pago', params: { contratoId: id } })}
          />
        ) : undefined
      }
    >
      <Avance contrato={contrato} />
      <AvisosContrato
        aviso={contrato.aviso_no_renovacion}
        terminacion={contrato.terminacion_anticipada}
      />
      {seccion === 'documentos' ? [documentos, condiciones] : [condiciones, documentos]}
      {contrato.fotos_entrega.length > 0 ? (
        <View testID="seccion-fotos">
          <FotosEntrega fotos={contrato.fotos_entrega} />
        </View>
      ) : null}
      <AccionesInquilino contrato={contrato} />
    </PantallaV5>
  );
}

/** Una sección del documento, bajo su título. */
function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={estilos.seccion}>
      <Titular nivel="seccion">{titulo}</Titular>
      {children}
    </View>
  );
}

/** Lo que reemplaza a "N días restantes" cuando el contrato no está activo. */
function textoSinDias(c: ContratoInquilinoDetalle): string {
  switch (c.estado) {
    case 'PROGRAMADO':
      return `Empieza el ${formatearFechaCorta(c.fecha_inicio)}`;
    case 'VENCIDO':
      return `Finalizó el ${formatearFechaCorta(c.fecha_fin)}`;
    case 'TERMINADO_ANTICIPADAMENTE':
      return 'Terminado anticipadamente';
    default:
      return '';
  }
}

/** Cuánto va del contrato, entre su inicio y su fin. */
function Avance({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  const avance = avanceContrato(c.fecha_inicio, c.fecha_fin, hoyBogota());
  const porcentaje = Math.round(avance.fraccion * 100);
  const texto = c.estado === 'ACTIVO' ? textoDiasRestantes(avance.diasRestantes) : textoSinDias(c);
  return (
    <View style={estilos.avance}>
      {texto ? <Text style={estilosInquilino.fuerte}>{texto}</Text> : null}
      <View
        style={estilos.pista}
        accessibilityRole="progressbar"
        accessibilityLabel="Avance del contrato"
        accessibilityValue={{ min: 0, max: 100, now: porcentaje }}
      >
        <View style={[estilos.relleno, { width: `${porcentaje}%` }]} />
      </View>
      <View style={estilos.fechas}>
        <Cifra tamano={13}>{formatearFechaCorta(c.fecha_inicio)}</Cifra>
        <Cifra tamano={13}>{formatearFechaCorta(c.fecha_fin)}</Cifra>
      </View>
    </View>
  );
}

/** El teléfono tal como lo marcaría el celular: sin espacios, guiones ni paréntesis; conserva el +. */
function numeroParaLlamar(telefono: string): string {
  const digitos = [...telefono].filter((c) => c >= '0' && c <= '9').join('');
  return telefono.trim().startsWith('+') ? '+' + digitos : digitos;
}

/**
 * Quién arrienda (B-89) y quién vive: el nombre del arrendador y, si dejó teléfono, "Llamar" (abre el marcador
 * con tel:). Es lo que manda el servidor; sin teléfono no hay botón.
 */
function Partes({ contrato: { arrendador } }: { contrato: ContratoInquilinoDetalle }) {
  const { usuario } = useSesion();
  const numero = numeroParaLlamar(arrendador?.telefono ?? '');
  if (!arrendador && !usuario?.nombre) return null;
  return (
    <Seccion titulo="Partes">
      <View>
        {arrendador ? (
          <FilaDato etiqueta="Tu arrendador" valor={arrendador.nombre}>
            {numero ? (
              <BotonTexto
                titulo="Llamar"
                accessibilityLabel="Llamar a tu arrendador"
                onPress={() => void Linking.openURL(`tel:${numero}`)}
              />
            ) : null}
          </FilaDato>
        ) : null}
        {usuario?.nombre ? <FilaDato etiqueta="Inquilino" valor={usuario.nombre} /> : null}
      </View>
    </Seccion>
  );
}

function Arriendo({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  return (
    <Seccion titulo="Arriendo">
      <View>
        <Condicion etiqueta="Canon" valor={centavosAPesosTexto(c.canon_centavos)} cifra />
        <Condicion etiqueta="Día de pago" valor={`Día ${c.dia_pago} de cada mes`} />
        <Condicion etiqueta="Forma de pago" valor={c.forma_pago} />
        <Condicion etiqueta="Inicio" valor={formatearFechaLarga(c.fecha_inicio)} />
        <Condicion etiqueta="Fin" valor={formatearFechaLarga(c.fecha_fin)} />
        {c.datos_recaudo ? <Recaudo datos={c.datos_recaudo} /> : null}
      </View>
    </Seccion>
  );
}

function Condicion(props: { etiqueta: string; valor: string; cifra?: boolean }) {
  return (
    <View testID="celda-condicion">
      <FilaDato {...props} />
    </View>
  );
}

/** Los datos de recaudo del arrendador (texto libre) con "Copiar". No se guardan ni se registran. */
function Recaudo({ datos }: { datos: string }) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);
  async function copiar() {
    try {
      await Clipboard.setStringAsync(datos);
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }
  return (
    <FilaDato etiqueta="Datos de recaudo" valor={datos}>
      <BotonTexto
        titulo="Copiar"
        icono="copiar"
        accessibilityLabel="Copiar datos de recaudo"
        onPress={() => void copiar()}
      />
      {copia ? (
        <Text accessibilityLiveRegion="polite" style={estilosInquilino.nota}>
          {copia === 'copiado' ? 'Copiado' : 'No pudimos copiar los datos.'}
        </Text>
      ) : null}
    </FilaDato>
  );
}

/** El portal solo trae el depósito: sin él, no hay sección. */
function Garantias({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  if (!c.deposito_centavos) return null;
  return (
    <Seccion titulo="Garantías">
      <Condicion etiqueta="Depósito" valor={centavosAPesosTexto(c.deposito_centavos)} cifra />
    </Seccion>
  );
}

function Incrementos({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  if (c.incrementos_ipc.length === 0) return null;
  return (
    <Seccion titulo="Incrementos de IPC">
      <View>
        {c.incrementos_ipc.map((i) => (
          <FilaDato
            key={i.id}
            etiqueta={`${formatearFechaCorta(i.fecha_aplicacion)} · IPC ${formatearPorcentaje(i.porcentaje_ipc_aplicado) ?? i.porcentaje_ipc_aplicado}%`}
            valor={`${centavosAPesosTexto(i.canon_anterior_centavos)} → ${centavosAPesosTexto(i.canon_nuevo_centavos)}`}
            cifra
          />
        ))}
      </View>
    </Seccion>
  );
}

const estilos = StyleSheet.create({
  documento: { gap: 24 },
  seccion: { gap: 8 },
  avance: { gap: 8 },
  pista: {
    height: 10,
    borderRadius: 5,
    backgroundColor: v5.colores.divisor,
    overflow: 'hidden',
  },
  relleno: { height: 10, borderRadius: 5, backgroundColor: v5.colores.tinta },
  fechas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
});
