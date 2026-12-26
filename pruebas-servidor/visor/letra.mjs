// En la copia del visor: la letra grande del teléfono (react-native-web siempre dice 1). Se escoge con localStorage.letra.
import fs from 'node:fs';
const raiz = process.argv[2];
const cambiar = (archivo, pares) => {
  let s = fs.readFileSync(`${raiz}/${archivo}`, 'utf8');
  for (const [a, b] of pares) {
    if (!s.includes(a)) throw new Error(`${archivo} cambió: no está «${a}»`);
    s = s.replaceAll(a, b);
  }
  fs.writeFileSync(`${raiz}/${archivo}`, s);
};
const LETRA = 'Number(globalThis.localStorage?.getItem("letra") || 1)';
cambiar('Dimensions/index.js', [['fontScale: 1,', `fontScale: ${LETRA},`]]);
cambiar('Text/index.js', [
  ['props.style,\n\t\tselectable', 'conLetra(props),\n\t\tselectable'],
  [
    'const textStyle = {',
    `const conLetra = (props) => {
	const estilo = stylesheet.flatten(props.style) || {};
	const letra = props.allowFontScaling === false ? 1 : Math.min(${LETRA}, props.maxFontSizeMultiplier || 99);
	if (letra === 1) return props.style;
	const cambio = {};
	if (typeof estilo.fontSize === "number") cambio.fontSize = estilo.fontSize * letra;
	if (typeof estilo.lineHeight === "number") cambio.lineHeight = estilo.lineHeight * letra;
	return [props.style, cambio];
};
const textStyle = {`,
  ],
]);
