// La entrega puede partir de la ficha (v6, pantalla 41): las fotos que ya hay del lugar, «Sigue igual» o «Repetir». El
// servidor las copia: cambiar después la ficha no cambia la entrega. Cada una conserva el día en que se tomó.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { EstadoContratoApi } from '../../../api/contratos';
import { crearEntregaDesdeFicha, type FotoFicha } from '../../../api/ficha';
import type { ArchivoFoto } from '../../../api/inmuebles';
import type { FotoInventario } from '../../../api/inventario';
import { useFicha } from '../../../consultas/ficha';
import { useEnvio } from '../../../consultas/useEnvio';
import { esFicha } from '../../../ficha/reglas';
import { tipografiaV6, v6 } from '../../../tema';
import { formatearFechaCorta } from '../../../utilidades/fechas';
import { elegirFoto, mensajeDeResultadoFoto } from '../../../utilidades/foto';
import { Aviso } from '../../Aviso';
import { PortadaInmueble } from '../../inmuebles/PortadaInmueble';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { textoFotos } from '../contratos/FotosPorZona';
import { Cuadricula } from '../Listas';
import { Casilla } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';

interface Props {
  contratoId: string;
  inmuebleId: string;
  unidadId: string;
  estado: EstadoContratoApi;
  yaEntregadas: readonly FotoInventario[];
  /** La nueva va a la cola de siempre, con el mismo lugar. */
  onRepetir: (foto: ArchivoFoto, espacio: string) => void;
  alEntregar: () => Promise<unknown>;
}

export function DesdeLaFicha({
  contratoId,
  inmuebleId,
  unidadId,
  estado,
  yaEntregadas,
  onRepetir,
  alEntregar,
}: Props) {
  // El servidor solo la admite en un arriendo en curso o por empezar.
  const admite = estado === 'ACTIVO' || estado === 'PROGRAMADO';
  const consulta = useFicha(admite ? inmuebleId : '', unidadId);
  const envio = useEnvio('arrendador');
  /** Lo que la persona cambió; las demás siguen igual, menos las ocultas. */
  const [elegidas, setElegidas] = useState<Record<string, boolean>>({});
  const [abiertaAMano, setAbiertaAMano] = useState(false);
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'advertencia'; texto: string } | null>(null);

  const entregadas = new Set(yaEntregadas.map((f) => f.foto_unidad_id).filter(Boolean));
  const fotos = esFicha(consulta.data)
    ? consulta.data.fotos.filter((f) => !entregadas.has(f.id))
    : [];
  if (!admite || fotos.length === 0) {
    return aviso ? <Aviso tono={aviso.tono} mensaje={aviso.texto} /> : null;
  }
  // Si la entrega ya tiene fotos, no se ofrece de primera.
  if (yaEntregadas.length > 0 && !abiertaAMano) {
    return (
      <Grupo>
        {aviso ? <Aviso tono={aviso.tono} mensaje={aviso.texto} /> : null}
        <Enlace
          alInicio
          titulo="Usar fotos de la ficha del lugar"
          onPress={() => setAbiertaAMano(true)}
        />
      </Grupo>
    );
  }

  const sigue = (f: FotoFicha) => elegidas[f.id] ?? f.visible;
  const ids = fotos.filter(sigue).map((f) => f.id);

  async function repetir(foto: FotoFicha) {
    const resultado = await elegirFoto('camara');
    if (resultado.tipo !== 'elegida') {
      const texto = mensajeDeResultadoFoto(resultado);
      setAviso(texto ? { tono: 'advertencia', texto } : null);
      return;
    }
    setAviso(null);
    setElegidas((e) => ({ ...e, [foto.id]: false }));
    onRepetir(resultado.archivo, foto.espacio);
  }

  return (
    <Grupo testID="desde-la-ficha">
      <Seccion>{`Ya tienes ${textoFotos(fotos.length)} de este lugar`}</Seccion>
      <Cuerpo color={v6.colores.apoyo}>
        Si algo cambió, repítela. Cada una conserva el día en que se tomó.
      </Cuerpo>
      <Cuadricula>
        {fotos.map((f) => (
          <View key={f.id} style={estilos.celda}>
            <PortadaInmueble
              url={f.foto_url}
              variante="cuadro"
              inmuebleId={`ficha:${f.id}`}
              descripcion={`Foto de la ficha: ${f.espacio}`}
              alFallarUrl={() => void consulta.refetch({ cancelRefetch: false })}
              ampliable
            />
            <Text style={estilos.espacio}>{f.espacio}</Text>
            <Text style={estilos.fecha}>
              {[`Del ${formatearFechaCorta(f.tomada_en)}`, f.visible ? null : 'oculta']
                .filter(Boolean)
                .join(', ')}
            </Text>
            <Casilla
              testID={`sigue-${f.id}`}
              titulo="Sigue igual"
              accessibilityLabel={`${f.espacio}: sigue igual`}
              valor={sigue(f)}
              deshabilitado={envio.enviando}
              onCambiar={(valor) => setElegidas((e) => ({ ...e, [f.id]: valor }))}
            />
            <Enlace
              alInicio
              titulo="Repetir"
              accessibilityLabel={`Repetir la foto de ${f.espacio}`}
              deshabilitado={envio.enviando}
              onPress={() => void repetir(f)}
            />
          </View>
        ))}
      </Cuadricula>
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {aviso ? <Aviso tono={aviso.tono} mensaje={aviso.texto} /> : null}
      <Boton
        testID="entregar-desde-ficha"
        variante="secundario"
        icono="visto"
        titulo={ids.length === 1 ? 'Confirmar 1 foto' : `Confirmar ${ids.length} fotos`}
        detalle="Quedan en la entrega y no se pueden quitar"
        tituloCargando="Un momento…"
        cargando={envio.enviando}
        deshabilitado={ids.length === 0}
        onPress={() =>
          void envio.enviar(
            async () => {
              // Repetirlo no las copia dos veces.
              const hechas = await crearEntregaDesdeFicha(contratoId, ids);
              await alEntregar();
              return hechas;
            },
            {
              alExito: (hechas) => {
                setElegidas({});
                setAbiertaAMano(false);
                setAviso({
                  tono: 'exito',
                  texto: `${textoFotos(hechas.length)} en la entrega.`,
                });
              },
            },
          )
        }
      />
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  celda: { gap: 6, marginBottom: 18 },
  espacio: { ...tipografiaV6.fila, color: v6.colores.tinta },
  fecha: { ...tipografiaV6.chica, color: v6.colores.apoyo },
});
