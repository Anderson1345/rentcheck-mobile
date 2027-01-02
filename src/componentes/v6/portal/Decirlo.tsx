import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { mensajeDeErrorEnvio } from '../../../api/errores';
import { entenderBusqueda } from '../../../api/portal';
import { editarFiltros, type ParteDeBusqueda, ponerFiltros, useBusqueda } from '../../../portal/busqueda';
import { RUTA_DECIRLO, RUTA_FILTROS } from '../../../portal/rutas';
import { useAlVolverConCuenta, usePedirCuenta } from '../../../portal/seguir';
import { useSesion } from '../../../sesion/SesionProvider';
import { fuentes, v6 } from '../../../tema';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { Burbuja } from '../Burbuja';
import { CabeceraTitulo } from '../Cabeceras';
import { useAvisaEscrito } from '../escrito';
import { Icono } from '../Icono';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo } from '../Textos';
import { FraseDeBusqueda } from './FraseDeBusqueda';
import { respaldoDeAnuncio, rutaDeBuscar } from './rutas';
import { SoloQuienBusca } from './SoloQuienBusca';

/** Lo que recibe el servidor. */
const LARGO_MAXIMO = 300;

/**
 * «Dilo con tus palabras»: lo que la persona escribe se vuelve la frase de siempre, para corregirla tocándola. No busca hasta
 * «Buscar así». Se escribe sin cuenta; se pide al enviar, y después sigue con ese texto.
 */
export function Decirlo() {
  const router = useRouter();
  const { estado } = useSesion();
  const volver = useVolver(respaldoDeAnuncio(estado));
  const pedirCuenta = usePedirCuenta();
  const { dicha } = useBusqueda();
  const [texto, setTexto] = useState('');
  const [dicho, setDicho] = useState<string | null>(null);
  const enCurso = useRef(false);
  const entender = useMutation({ mutationFn: entenderBusqueda });

  const mandar = async (que: string) => {
    if (enCurso.current) return;
    enCurso.current = true;
    try {
      const { filtros } = await entender.mutateAsync(que);
      ponerFiltros('dicha', filtros);
      setDicho(que);
      setTexto('');
    } catch {
      // Lo escrito se queda en la caja; el mensaje sale de la mutación.
    } finally {
      enCurso.current = false;
    }
  };
  useAlVolverConCuenta('decir', RUTA_DECIRLO as string, (datos) => {
    const antes = (datos as { texto?: string } | undefined)?.texto;
    if (!antes) return;
    setTexto(antes);
    void mandar(antes);
  });
  const enviar = () => {
    const limpio = texto.trim();
    if (limpio === '') return;
    if (estado === 'inquilino') void mandar(limpio);
    else pedirCuenta({ para: 'decir', ruta: RUTA_DECIRLO as string, datos: { texto: limpio } });
  };
  const cambiar = (parte: ParteDeBusqueda) => {
    editarFiltros('dicha', parte);
    router.push(RUTA_FILTROS);
  };

  if (estado === 'arrendador') return <SoloQuienBusca />;
  const noEntendido = entender.data?.no_entendido ?? [];
  const hayAlgo = Object.keys(dicha).length > 0;
  return (
    <Pantalla
      testID="decirlo"
      cabecera={
        <CabeceraTitulo
          titulo="Dilo con tus palabras"
          bajada="Con eso llenamos la búsqueda. Tú la revisas"
          onVolver={volver}
        />
      }
      pie={
        <>
          {entender.isError ? <Aviso mensaje={mensajeDeErrorEnvio(entender.error)} /> : null}
          <CajaParaDecir texto={texto} onCambiar={setTexto} enviando={entender.isPending} onEnviar={enviar} />
        </>
      }
    >
      {dicho === null ? (
        <Grupo>
          <Cuerpo>Por ejemplo:</Cuerpo>
          <Burbuja>
            <Cuerpo>Necesito un apartamento en Suba, máximo dos millones con todo. Tengo un gato</Cuerpo>
          </Burbuja>
        </Grupo>
      ) : (
        <View testID="entendido" accessibilityLiveRegion="polite" style={estilos.charla}>
          <Burbuja propia>
            <Cuerpo>{dicho}</Cuerpo>
          </Burbuja>
          <Burbuja>
            <Cuerpo>{hayAlgo ? 'Entendí esto:' : 'Ahí no encontré nada para llenar la búsqueda. Dilo de otra forma o toca la frase:'}</Cuerpo>
          </Burbuja>
          <FraseDeBusqueda enTarjeta filtros={dicha} onTocar={cambiar} />
          {noEntendido.length > 0 ? (
            <Burbuja testID="no-entendido">
              <Cuerpo>{`Esto no lo pude poner en la búsqueda: ${noEntendido.map((t) => `«${t}»`).join(', ')}.`}</Cuerpo>
            </Burbuja>
          ) : null}
          {hayAlgo ? (
            <>
              <Boton
                titulo="Buscar así"
                onPress={() => {
                  ponerFiltros('principal', dicha);
                  router.dismissTo(rutaDeBuscar(estado));
                }}
              />
              <Apoyo>Toca lo que esté mal para cambiarlo.</Apoyo>
            </>
          ) : null}
        </View>
      )}
    </Pantalla>
  );
}

function CajaParaDecir({
  texto,
  onCambiar,
  enviando,
  onEnviar,
}: {
  texto: string;
  onCambiar: (texto: string) => void;
  enviando: boolean;
  onEnviar: () => void;
}) {
  const avisar = useAvisaEscrito(texto);
  const inactivo = enviando || texto.trim() === '';
  return (
    <View style={estilos.fila}>
      <TextInput
        testID="campo-decirlo"
        accessibilityLabel="Di qué buscas"
        placeholder="Escribe aquí…"
        placeholderTextColor={v6.colores.apoyo}
        cursorColor={v6.colores.tinta}
        selectionColor={v6.colores.ambar}
        value={texto}
        onChangeText={(t) => {
          avisar();
          onCambiar(t);
        }}
        editable={!enviando}
        maxLength={LARGO_MAXIMO}
        multiline
        autoCapitalize="sentences"
        textAlignVertical="top"
        style={estilos.campo}
      />
      <Pressable
        testID="enviar-decirlo"
        accessibilityRole="button"
        accessibilityLabel={enviando ? 'Leyendo…' : 'Enviar'}
        accessibilityState={{ disabled: inactivo, busy: enviando }}
        disabled={inactivo}
        onPress={onEnviar}
        style={({ pressed }) => [estilos.enviar, inactivo && estilos.inactivo, pressed && estilos.presionado]}
      >
        {enviando ? (
          <ActivityIndicator color={v6.colores.sobreTinta} />
        ) : (
          <Icono nombre="arriba" tamano={26} color={v6.colores.sobreTinta} />
        )}
      </Pressable>
    </View>
  );
}

const c = v6.colores;
// La caja y el botón del asistente (PantallaAsistente.tsx).
const estilos = StyleSheet.create({
  charla: { gap: 14 },
  fila: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  campo: {
    flex: 1,
    minHeight: 58,
    maxHeight: 150,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderWidth: 2,
    borderColor: c.bordeCampo,
    borderRadius: 28,
    backgroundColor: c.fondo,
    fontFamily: fuentes.regular,
    fontSize: 18,
    lineHeight: 26,
    color: c.tinta,
  },
  enviar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.tinta,
  },
  inactivo: { opacity: 0.45 },
  presionado: { opacity: 0.8 },
});
