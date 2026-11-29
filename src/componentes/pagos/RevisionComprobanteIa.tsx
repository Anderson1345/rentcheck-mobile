import { StyleSheet, View } from 'react-native';

import type { RespuestaLecturaComprobante } from '../../api/lectorComprobante';
import {
  filasDeLectura,
  type FilaLectura,
  NOTA_PRIVACIDAD_IA,
  NOTA_SOLO_LEE,
  PRESENTACION_SEMAFORO,
  TEXTO_SIN_LECTURA,
} from '../../pagos/lecturaComprobante';
import { colores, coloresEstado, conAlfa, espaciado, radios } from '../../tema';
import { Aviso } from '../Aviso';
import { Boton } from '../Boton';
import { Icono } from '../iconos/Icono';
import { Texto } from '../Texto';

interface Props {
  revisando: boolean;
  resultado: RespuestaLecturaComprobante | null;
  error: string | null;
  deshabilitado?: boolean;
  onRevisar: () => void;
  /** Solo si hay campos vacíos que la lectura puede llenar. */
  puedeUsarDatos: boolean;
  onUsarDatos: () => void;
}

/**
 * "Revisar con IA" (RP20-B): botón, aviso de privacidad, error (nunca bloquea el reporte) y tarjeta con
 * el semáforo del servidor. Solo se muestra con una foto JPEG/PNG elegida (lo decide la pantalla).
 */
export function RevisionComprobanteIa({
  revisando,
  resultado,
  error,
  deshabilitado = false,
  onRevisar,
  puedeUsarDatos,
  onUsarDatos,
}: Props) {
  return (
    <View style={estilos.grupo}>
      <Boton
        titulo="Revisar con IA"
        tituloCargando="Revisando con IA…"
        variante="secundario"
        icono="buscar"
        ancho="completo"
        cargando={revisando}
        deshabilitado={deshabilitado}
        onPress={onRevisar}
      />
      <Texto variante="secundario" color={colores.textoSecundario}>
        {NOTA_PRIVACIDAD_IA}
      </Texto>
      {error ? <Aviso tono="advertencia" mensaje={error} /> : null}
      {resultado ? (
        <TarjetaLectura
          resultado={resultado}
          puedeUsarDatos={puedeUsarDatos}
          onUsarDatos={onUsarDatos}
        />
      ) : null}
    </View>
  );
}

const ICONO_FILA: Record<FilaLectura['estado'], { nombre: 'aprobar' | 'rechazar' | 'alerta'; tono: 'exito' | 'peligro' | 'advertencia' }> = {
  IGUAL: { nombre: 'aprobar', tono: 'exito' },
  DIFIERE: { nombre: 'rechazar', tono: 'peligro' },
  SIN_DATO: { nombre: 'alerta', tono: 'advertencia' },
};

function TarjetaLectura({
  resultado,
  puedeUsarDatos,
  onUsarDatos,
}: {
  resultado: RespuestaLecturaComprobante;
  puedeUsarDatos: boolean;
  onUsarDatos: () => void;
}) {
  const presentacion = PRESENTACION_SEMAFORO[resultado.semaforo];
  const color = coloresEstado[presentacion.tono];
  const filas = filasDeLectura(resultado);
  return (
    <View
      testID="tarjeta-lectura-ia"
      accessibilityLiveRegion="polite"
      style={[
        estilos.tarjeta,
        { backgroundColor: conAlfa(color.senal, 0.08), borderColor: conAlfa(color.senal, 0.35) },
      ]}
    >
      <View style={estilos.encabezado}>
        <View style={[estilos.insignia, { backgroundColor: conAlfa(color.senal, 0.18) }]}>
          <Icono nombre={presentacion.icono} tamano={20} grosor={2} color={color.texto} />
        </View>
        <Texto variante="cuerpoFuerte" color={color.texto} accessibilityRole="header" style={estilos.flex}>
          {presentacion.titulo}
        </Texto>
      </View>
      {resultado.semaforo === 'SIN_LECTURA' ? (
        <Texto variante="secundario">{TEXTO_SIN_LECTURA}</Texto>
      ) : (
        <View style={estilos.filas}>
          {filas.map((fila) => {
            const icono = ICONO_FILA[fila.estado];
            return (
              <View key={fila.campo} style={estilos.fila}>
                <Icono
                  nombre={icono.nombre}
                  tamano={16}
                  grosor={2}
                  color={coloresEstado[icono.tono].texto}
                />
                <Texto variante="secundario" style={estilos.flex}>
                  {fila.texto}
                </Texto>
              </View>
            );
          })}
        </View>
      )}
      {puedeUsarDatos ? (
        <Boton titulo="Usar datos leídos" variante="secundario" ancho="completo" onPress={onUsarDatos} />
      ) : null}
      <Texto variante="secundario" color={colores.textoSecundario}>
        {NOTA_SOLO_LEE}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 10 },
  tarjeta: {
    gap: espaciado.sm,
    padding: espaciado.md,
    borderRadius: radios.medio,
    borderWidth: 1,
  },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm },
  insignia: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filas: { gap: espaciado.xs },
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: espaciado.xs },
  flex: { flex: 1, minWidth: 0 },
});
