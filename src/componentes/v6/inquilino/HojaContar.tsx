// Decir que algo no fue así: contar qué pasó es opcional y queda como la primera versión de quien lo dice.
import { useState } from 'react';
import { View } from 'react-native';

import { tipografiaV6 } from '../../../tema';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { Boton } from '../Boton';
import { HojaInferior } from '../HojaInferior';
import { MAXIMO_VERSION } from '../pagos/Aclarar';
import { Cuerpo, Seccion } from '../Textos';

interface Props {
  visible: boolean;
  titulo: string;
  explicacion: string;
  boton: string;
  enviando: boolean;
  error: string | null;
  onEnviar: (texto: string) => void;
  onCerrar: () => void;
}

export function HojaContar({
  visible,
  titulo,
  explicacion,
  boton,
  enviando,
  error,
  onEnviar,
  onCerrar,
}: Props) {
  const [texto, setTexto] = useState('');
  return (
    <HojaInferior
      visible={visible}
      onCerrar={() => {
        if (!enviando) onCerrar();
      }}
      accessibilityLabel={titulo}
      testID="hoja-contar"
    >
      <View style={{ gap: 14 }}>
        <Seccion style={tipografiaV6.titulo}>{titulo}</Seccion>
        <Cuerpo>{explicacion}</Cuerpo>
        <CampoTexto
          etiqueta="Cuenta qué pasó (opcional)"
          valor={texto}
          onCambio={setTexto}
          ayuda={`${texto.length} de ${MAXIMO_VERSION} letras`}
          keyboardType="default"
          autoCapitalize="sentences"
          maxLength={MAXIMO_VERSION}
          multiline
        />
        {error ? <Aviso mensaje={error} /> : null}
        <Boton
          testID="confirmar-contar"
          titulo={boton}
          cargando={enviando}
          tituloCargando="Enviando…"
          onPress={() => onEnviar(texto)}
        />
        <Boton
          variante="secundario"
          titulo="Cancelar"
          icono="cerrar"
          deshabilitado={enviando}
          onPress={onCerrar}
        />
      </View>
    </HojaInferior>
  );
}
