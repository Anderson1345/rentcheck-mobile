// El anuncio tal como lo ve quien busca, con lo que haya hoy en la ficha. Lo que nadie respondió no sale.
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { AnuncioPublico, RenglonAlMes } from '../../../api/portal';
import { textoArea } from '../../../anuncio/faltan';
import { sumaTodo, textoLibre, zonaEnTexto } from '../../../anuncio/textos';
import { textoConcepto, textoOrigen } from '../../../portal/textos';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { AvisoV6, Etiqueta, Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Grupo } from '../Pantalla';
import { Puertas } from '../Puertas';
import { Apoyo, Cuerpo, Monto, Seccion } from '../Textos';
import { type ConVisto, ListaConVistos } from './ListaConVistos';

const RESPALDO: Record<NonNullable<AnuncioPublico['respaldo_pedido']>, string> = {
  CODEUDOR: 'pide codeudor o fiador.',
  POLIZA: 'pide una póliza.',
  NINGUNO: 'no pide.',
};
const PARQUEADERO: Record<NonNullable<AnuncioPublico['parqueadero']>, ConVisto> = {
  NO_TIENE: { texto: 'Sin parqueadero', si: false },
  INCLUIDO: { texto: 'Parqueadero incluido' },
  APARTE: { texto: 'Parqueadero aparte' },
};

/** Lo que el servidor pone cuando el nombre no se puede mostrar. */
const SIN_NOMBRE = 'Quien arrienda';

const valorDe = ({ valor_centavos, incluido }: RenglonAlMes) =>
  incluido ? 'Va incluido' : valor_centavos === 0 ? 'No se paga' : centavosAPesosTexto(valor_centavos);

function loQueTiene(a: AnuncioPublico): ConVisto[] {
  const siNo = (valor: boolean | null, si: string, no: string): ConVisto | null =>
    valor === null ? null : { texto: valor ? si : no, si: valor };
  const piso = a.piso === null ? null : a.piso < 0 ? `sótano ${-a.piso}` : `piso ${a.piso}`;
  const conPiso = (texto: string) => (piso ? `${texto}, ${piso}` : texto);
  return [
    siNo(a.acepta_mascotas, 'Acepta mascotas', 'No acepta mascotas'),
    siNo(a.amoblado, 'Amoblado', 'Sin amoblar'),
    a.parqueadero ? (PARQUEADERO[a.parqueadero] ?? null) : null,
    siNo(a.ascensor, conPiso('Ascensor'), conPiso('Sin ascensor')) ??
      (piso ? { texto: piso.charAt(0).toUpperCase() + piso.slice(1) } : null),
  ].filter((x): x is ConVisto => x !== null);
}

export function AsiSeVe({ anuncio: a, renovar }: { anuncio: AnuncioPublico; renovar: () => void }) {
  const quien = a.arrienda === SIN_NOMBRE ? 'quien arrienda' : a.arrienda;
  const tiene = loQueTiene(a);
  const respaldo = a.respaldo_pedido ? RESPALDO[a.respaldo_pedido] : null;
  return (
    <>
      {a.fotos.length > 0 ? (
        <ScrollView
          testID="fotos-del-anuncio"
          horizontal
          showsHorizontalScrollIndicator={false}
          style={estilos.fotos}
          contentContainerStyle={estilos.tira}
        >
          {a.fotos.map((foto, i) => (
            <View
              key={i}
              accessible
              accessibilityRole="image"
              accessibilityLabel={foto.espacio ? `Foto de ${foto.espacio}` : `Foto ${i + 1} de ${a.fotos.length}`}
              style={estilos.foto}
            >
              <Lugar
                tamano="tarjeta"
                uri={foto.miniatura_url ?? foto.url}
                dibujo={dibujoDeUnidad(a.tipo)}
                renovar={renovar}
              >
                {foto.espacio ? <Etiqueta texto={foto.espacio} /> : null}
              </Lugar>
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={estilos.cabeza}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          {a.titulo}
        </Text>
        <Cuerpo>{`${zonaEnTexto(a)}. ${textoLibre(a.libre_desde)}`}</Cuerpo>
      </View>
      {a.descripcion ? <Cuerpo>{a.descripcion}</Cuerpo> : null}
      <View>
        <Apoyo>{sumaTodo(a) ? 'Pagarías al mes, con todo' : 'Pagarías al mes'}</Apoyo>
        <Monto testID="total-al-mes">{centavosAPesosTexto(a.al_mes.total_centavos)}</Monto>
        {a.al_mes.renglones.map((r) => (
          <Fila
            key={r.concepto}
            titulo={textoConcepto(r.concepto)}
            valor={valorDe(r)}
            detalle={r.incluido ? `Lo dice ${quien}` : textoOrigen(r.origen, quien)}
          />
        ))}
      </View>
      {a.sin_deposito ? (
        <AvisoV6
          dibujo="balanza"
          titulo="Aquí no te pueden pedir depósito"
          texto="En vivienda la ley no lo permite (Ley 820 de 2003, art. 16)."
        />
      ) : null}
      <Grupo>
        <Seccion>El lugar</Seccion>
        <Puertas
          porFila={3}
          testID="medidas"
          puertas={[
            a.metros_cuadrados !== null && {
              clave: 'area',
              titulo: textoArea(a.metros_cuadrados),
              dibujo: 'regla',
              dato: 'Área',
            },
            a.numero_habitaciones !== null && {
              clave: 'habitaciones',
              titulo: String(a.numero_habitaciones),
              dibujo: 'cama',
              dato: a.numero_habitaciones === 1 ? 'Habitación' : 'Habitaciones',
            },
            a.numero_banos !== null && {
              clave: 'banos',
              titulo: String(a.numero_banos),
              dibujo: 'tina',
              dato: a.numero_banos === 1 ? 'Baño' : 'Baños',
            },
          ]}
        />
        <ListaConVistos deADos datos={tiene} />
        {respaldo ? (
          <Cuerpo>
            <Text style={estilos.fuerte}>Respaldo: </Text>
            {respaldo}
          </Cuerpo>
        ) : null}
      </Grupo>
      <Grupo>
        <Seccion>Dónde queda</Seccion>
        <AvisoV6 dibujo="pin" titulo={zonaEnTexto(a)} texto="La dirección llega al confirmar la visita." />
      </Grupo>
      {a.arrienda === SIN_NOMBRE ? null : <Seccion>{`Lo arrienda ${a.arrienda}`}</Seccion>}
    </>
  );
}

const estilos = StyleSheet.create({
  fotos: { marginHorizontal: -v6.medidas.margen, flexGrow: 0 },
  tira: { gap: 10, paddingHorizontal: v6.medidas.margen },
  foto: { width: 270 },
  cabeza: { gap: 5 },
  titulo: { ...tipografiaV6.lugar, color: v6.colores.tinta },
  fuerte: { fontFamily: tipografiaV6.fila.fontFamily },
});
