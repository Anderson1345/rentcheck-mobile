// La cabecera de «Cuenta» de los dos roles: las iniciales, quién es y sus datos de contacto.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { v5 } from '@/tema';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { Titular } from '../Titular';

interface Props {
  rol: string;
  nombre?: string;
  correo?: string | null;
  telefono?: string | null;
  /** «Editar perfil». */
  children?: ReactNode;
}

export function Identidad({ rol, nombre: completo, correo, telefono, children }: Props) {
  const nombre = completo?.trim();
  const iniciales = nombre
    ?.split(/\s+/)
    .slice(0, 2)
    .map((palabra) => Array.from(palabra)[0])
    .join('')
    .toLocaleUpperCase('es-CO');
  return (
    <View style={estilos.perfil}>
      {iniciales ? (
        <View
          style={estilos.avatar}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Cifra tamano={24} fuerte color={v5.colores.ambar}>
            {iniciales}
          </Cifra>
        </View>
      ) : null}
      <View style={estilos.identidad}>
        <Ceja>{rol}</Ceja>
        <Titular>{nombre || 'Cuenta'}</Titular>
        {correo ? <Cifra tamano={13}>{correo}</Cifra> : null}
        {telefono ? <Cifra tamano={13}>{telefono}</Cifra> : null}
        {children}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  perfil: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  identidad: { flex: 1, minWidth: 0, gap: 4 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: v5.colores.tinta,
  },
});
