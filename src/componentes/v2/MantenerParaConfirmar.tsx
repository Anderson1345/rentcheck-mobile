import { useEffect, useRef, useState } from 'react';
import { type AccessibilityActionEvent, Pressable, StyleSheet, View } from 'react-native';

import { v2 } from '../../tema';
import { TextoV2 } from './TextoV2';

const PASO_MS = 50;

interface Props {
  /** Texto en reposo: «Mantén para avisar que no renuevas». */
  titulo: string;
  /** Texto mientras se mantiene presionado; por defecto «Sigue presionando…». */
  tituloMientras?: string;
  /** Lo que dice el lector de pantalla: «Mantén presionado para avisar que no renuevas». */
  accessibilityLabel: string;
  /** Se llama UNA vez, al completar el tiempo (o al activar con el lector de pantalla). */
  onConfirmar: () => void;
  /** Tiempo que hay que mantener, en milisegundos (1,5 s por defecto). */
  duracionMs?: number;
  deshabilitado?: boolean;
  /** Cambiar este número devuelve el botón al inicio. */
  reinicio?: number;
  testID?: string;
}

/**
 * «Mantener presionado»: gesto deliberado para una acción con efecto legal (p. ej. el aviso de no
 * renovación). Borde y relleno de ladrillo: el relleno avanza mientras se mantiene presionado el tiempo
 * indicado y, si se suelta antes, se reinicia. Con lector de pantalla, la acción «activar» confirma sin
 * mantener.
 */
export function MantenerParaConfirmar({
  titulo,
  tituloMientras = 'Sigue presionando…',
  accessibilityLabel,
  onConfirmar,
  duracionMs = v2.medidas.duracionMantener,
  deshabilitado = false,
  reinicio = 0,
  testID = 'mantener-para-confirmar',
}: Props) {
  // El estado va ligado al número de reinicio: al cambiar, vuelve solo al inicio sin efectos.
  const [avance, setAvance] = useState({ reinicio, progreso: 0, hecho: false });
  const vigente = avance.reinicio === reinicio;
  const progreso = vigente ? avance.progreso : 0;
  const hecho = vigente && avance.hecho;
  const setProgreso = (valor: number) => setAvance({ reinicio, progreso: valor, hecho: false });
  const temporizador = useRef<ReturnType<typeof setInterval> | null>(null);
  const confirmado = useRef(false);

  function detener() {
    if (temporizador.current !== null) clearInterval(temporizador.current);
    temporizador.current = null;
  }

  function confirmar() {
    if (confirmado.current || deshabilitado) return;
    confirmado.current = true;
    detener();
    setAvance({ reinicio, progreso: 100, hecho: true });
    onConfirmar();
  }

  function empezar() {
    if (confirmado.current || deshabilitado) return;
    detener();
    const t0 = Date.now();
    temporizador.current = setInterval(() => {
      const porcentaje = Math.min(100, ((Date.now() - t0) / duracionMs) * 100);
      if (porcentaje >= 100) confirmar();
      else setProgreso(porcentaje);
    }, PASO_MS);
  }

  function soltar() {
    if (confirmado.current) return;
    detener();
    setProgreso(0);
  }

  useEffect(() => {
    detener();
    confirmado.current = false;
  }, [reinicio]);
  useEffect(() => detener, []);

  const textoClaro = progreso > 55;
  const color = textoClaro ? '#FFFFFF' : v2.colores.ladrilloTexto;
  const segundos = `${(duracionMs / 1000).toString().replace('.', ',')} s`;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Mantén presionado el botón hasta que se llene, o actívalo con el lector de pantalla."
      accessibilityState={{ disabled: deshabilitado || hecho }}
      accessibilityActions={[{ name: 'activate', label: accessibilityLabel }]}
      onAccessibilityAction={(e: AccessibilityActionEvent) => {
        if (e.nativeEvent.actionName === 'activate') confirmar();
      }}
      disabled={deshabilitado || hecho}
      onPressIn={empezar}
      onPressOut={soltar}
      style={[estilos.boton, deshabilitado && estilos.apagado]}
    >
      <View
        testID={`${testID}-relleno`}
        style={[estilos.relleno, { width: `${progreso}%` }]}
      />
      <View style={estilos.contenido}>
        <TextoV2 variante="accion" color={color} style={estilos.titulo}>
          {progreso > 0 ? tituloMientras : titulo}
        </TextoV2>
        <TextoV2 variante="etiquetaGrupo" color={color}>
          {segundos}
        </TextoV2>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: {
    height: v2.medidas.accionPrincipal,
    borderRadius: v2.medidas.radioAccion,
    borderWidth: 2,
    borderColor: v2.colores.ladrilloTexto,
    backgroundColor: v2.colores.yeso,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  apagado: { opacity: 0.6 },
  relleno: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: v2.colores.ladrilloTexto,
  },
  contenido: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  titulo: { fontSize: 16, flexShrink: 1 },
});
