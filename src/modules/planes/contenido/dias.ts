// Los días de cada plan de la casa, por su número.
//
// Con `require` dentro de una función, y no con `import`: son más de quinientos días en dos
// idiomas, y así solo se lee del disco el plan que se abre.
import type { DiaEscrito } from './escrito';

type Dias = readonly DiaEscrito[];

export const DIAS_DE: ReadonlyMap<number, () => Dias> = new Map([
  [1, () => require('./dias/01-ansiedad.json') as Dias],
  [2, () => require('./dias/02-perdonar.json') as Dias],
  [3, () => require('./dias/03-matrimonio.json') as Dias],
  [4, () => require('./dias/04-familias.json') as Dias],
  [5, () => require('./dias/05-servir.json') as Dias],
  [6, () => require('./dias/06-evangelismo.json') as Dias],
  [7, () => require('./dias/07-liderazgo.json') as Dias],
  [8, () => require('./dias/08-jovenes.json') as Dias],
  [9, () => require('./dias/09-sabiduria.json') as Dias],
  [10, () => require('./dias/10-fe-con-preguntas.json') as Dias],
  [11, () => require('./dias/11-esperanza.json') as Dias],
  [12, () => require('./dias/12-empezar-la-biblia.json') as Dias],
  [13, () => require('./dias/13-marcos.json') as Dias],
  [14, () => require('./dias/14-un-salmo-al-dia.json') as Dias],
  [15, () => require('./dias/15-proverbios.json') as Dias],
  [16, () => require('./dias/16-pascua.json') as Dias],
  [17, () => require('./dias/17-navidad.json') as Dias],
  [18, () => require('./dias/18-servir-a-quienes-diriges.json') as Dias],
  [19, () => require('./dias/19-vida-de-oracion.json') as Dias],
  [20, () => require('./dias/20-primeros-pasos.json') as Dias],
  [21, () => require('./dias/21-quien-es-jesus.json') as Dias],
  [22, () => require('./dias/22-corazon-agradecido.json') as Dias],
  [23, () => require('./dias/23-lo-que-digo.json') as Dias],
  [24, () => require('./dias/24-volver-a-empezar.json') as Dias],
  [25, () => require('./dias/25-aprender-a-descansar.json') as Dias],
  [26, () => require('./dias/26-dinero-en-paz.json') as Dias],
  [27, () => require('./dias/27-primeros-anos-de-adulto.json') as Dias],
  [28, () => require('./dias/28-vivir-bien-la-solteria.json') as Dias],
  [29, () => require('./dias/29-a-mitad-del-camino.json') as Dias],
  [30, () => require('./dias/30-los-anos-maduros.json') as Dias],
  [31, () => require('./dias/31-cuando-alguien-falta.json') as Dias],
  [32, () => require('./dias/32-recien-casados.json') as Dias],
  [33, () => require('./dias/33-volver-a-conversar.json') as Dias],
  [34, () => require('./dias/34-con-un-hijo-pequeno.json') as Dias],
  [35, () => require('./dias/35-hijos-adolescentes.json') as Dias],
  [36, () => require('./dias/36-cinco-minutos-en-la-mesa.json') as Dias],
  [37, () => require('./dias/37-nehemias.json') as Dias],
  [38, () => require('./dias/38-cuidarte-para-cuidar.json') as Dias],
  [39, () => require('./dias/39-el-caracter-de-quien-sirve.json') as Dias],
  [40, () => require('./dias/40-preparar-una-ensenanza.json') as Dias],
  [41, () => require('./dias/41-acompanar-a-alguien.json') as Dias],
  [42, () => require('./dias/42-romanos.json') as Dias],
]);
