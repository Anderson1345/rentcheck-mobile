import { type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Boton as BotonOriginal } from '@/componentes/Boton';
import type { Superficie as SuperficieOriginal } from '@/componentes/Superficie';
import type { Texto as TextoOriginal } from '@/componentes/Texto';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { Flecha } from '@/componentes/v2/Flecha';
import { TextoV2, type VarianteTextoV2 } from '@/componentes/v2/TextoV2';
import { v2 } from '@/tema';

export function PantallaInquilino({ children, accionFija, refreshControl, hoja = false }: {
  children: ReactNode;
  accionFija?: ReactNode;
  refreshControl?: ScrollViewProps['refreshControl'];
  hoja?: boolean;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={estilos.pantalla}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
        contentContainerStyle={[estilos.contenido, !accionFija && { paddingBottom: bottom + 24 }]}
      >
        {hoja ? <View style={estilos.asa} /> : null}
        {children}
      </ScrollView>
      {accionFija ? (
        <View testID="accion-fija" style={[estilos.pie, { paddingBottom: Math.max(bottom, 14) }]}>
          {accionFija}
        </View>
      ) : null}
    </View>
  );
}

export function SeccionInquilino({ children, style }: ComponentProps<typeof SuperficieOriginal>) {
  return <View style={style}>{children}</View>;
}

export function BotonInquilino({
  titulo, onPress, variante, deshabilitado, cargando, tituloCargando, style,
}: ComponentProps<typeof BotonOriginal>) {
  if (variante === 'secundario' && !deshabilitado && !cargando) {
    return <Pressable accessibilityRole="button" onPress={onPress} style={[estilos.accionSecundaria, style]}>
      <TextoV2 variante="enlace">{titulo}</TextoV2><Flecha color={v2.colores.tinta} tamano={18} />
    </Pressable>;
  }
  return (
    <View style={style}>
      <AccionPrincipal
        titulo={titulo}
        onPress={onPress}
        deshabilitado={deshabilitado}
        cargando={cargando}
        tituloCargando={tituloCargando}
      />
    </View>
  );
}

const variantes: Partial<Record<NonNullable<ComponentProps<typeof TextoOriginal>['variante']>, VarianteTextoV2>> = {
  titulo: 'tituloPantalla',
  tituloSeccion: 'tituloFila',
  cifraProtagonista: 'cifra',
  cifraMedia: 'tituloGrande',
  filaTitulo: 'filaTitulo',
  cuerpoFuerte: 'filaTitulo',
  etiqueta: 'accionFila',
  secundario: 'filaSubtitulo',
  valor: 'filaTitulo',
};

export function TextoInquilino({ variante, ...props }: ComponentProps<typeof TextoOriginal>) {
  return <TextoV2 {...props} variante={variante ? variantes[variante] ?? 'cuerpo' : 'cuerpo'} />;
}

const estilos = StyleSheet.create({
  accionSecundaria: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" },
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { flexGrow: 1, gap: 16, padding: 22 },
  pie: {
    gap: 12,
    paddingHorizontal: 22,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: v2.colores.lineaFuerte,
  },
  asa: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: v2.colores.lineaFuerte },
});
