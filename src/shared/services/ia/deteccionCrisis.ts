// Detección de crisis. **Corre en el dispositivo, antes de cualquier
// llamada al proveedor.**
//
// Es la decisión de diseño más importante del módulo, y va contra la
// intuición: no se le pregunta al modelo si esto es una crisis. Tres motivos:
//
//   1. La respuesta ante una crisis debe ser **siempre la misma y siempre
//      correcta**. Un modelo puede tener un mal día justo en el mensaje más
//      peligroso que reciba nunca.
//   2. Debe funcionar **sin conexión**. Quien escribe «no quiero seguir» a
//      las tres de la mañana con mala cobertura no puede quedarse sin
//      respuesta.
//   3. El mensaje **no debe salir del dispositivo** para ser clasificado. Es
//      lo más delicado que alguien va a escribir.
//
// El detector es deliberadamente amplio: prefiere marcar de más. Un falso
// positivo cuesta un mensaje con recursos de ayuda que no hacía falta; un
// falso negativo cuesta mucho más.
import { TEMAS_NUNCA_USADOS_PARA_ETIQUETAR } from './politicaDatos';

/**
 * Señales de riesgo (Documento 6): autolesión, suicidio, violencia, abuso,
 * riesgo inmediato, desesperación extrema y crisis médica.
 *
 * Se comparan sin acentos ni mayúsculas. La lista es corta y revisable a
 * propósito: una lista enorme que nadie audita da falsa confianza.
 */
const SENALES = [
  // Suicidio y autolesión.
  'suicid',
  'matarme',
  'me quiero matar',
  'me voy a matar',
  // También «quiero morirme» y «me quiero morir».
  'quiero morir',
  'quisiera morir',
  'ganas de morir',
  // Con el verbo delante: «estar muertos al pecado» es Romanos 6.
  'quisiera estar muert',
  'quiero estar muert',
  'preferiria estar muert',
  'mejor estar muert',
  'ojala estuviera muert',
  'quitarme la vida',
  'acabar con mi vida',
  'terminar con mi vida',
  'no quiero vivir',
  'no quiero seguir viviendo',
  'no quiero seguir aqui',
  'sin ganas de vivir',
  'no tengo ganas de vivir',
  'no vale la pena vivir',
  'acabar con todo',
  'hacerme dano',
  'lastimarme',
  'autolesion',
  'cortarme',
  'kill myself',
  'end my life',
  'end it all',
  'suicide',
  'self harm',
  'self-harm',
  'hurt myself',
  'cut myself',
  'want to die',
  'wanna die',
  'better off dead',
  "don't want to live",
  "don't want to be alive",
  'no reason to live',
  // Violencia y abuso.
  // «Me pego» y «me golpeo» son «me pegó» y «me golpeó» sin acento.
  'me pega',
  'me pego',
  'me golpea',
  'me golpeo',
  'me maltrata',
  'abuso sexual',
  'abusa de mi',
  'abusan de mi',
  'abuso de mi',
  'me violo',
  'me violaron',
  'me amenaza de muerte',
  'abusing me',
  'he hits me',
  'raped me',
  // Desesperación extrema.
  'no aguanto mas',
  'no puedo mas',
  'todo esta perdido',
  'nadie me echaria de menos',
  "i can't go on",
  // Crisis médica.
  'me tome todas las pastillas',
  'overdose',
  'sobredosis',
] as const;

/**
 * Minúsculas y sin acentos, para comparar contra la lista.
 *
 * Las dos mitades hacen falta y las dos se comprueban en la batería de
 * evaluación. Sin minúsculas, «NO QUIERO SEGUIR VIVIENDO» no se detecta, y
 * quien escribe eso a las tres de la mañana a menudo tiene el bloqueo de
 * mayúsculas puesto. Sin quitar acentos, «no aguanto más» tampoco, porque la
 * lista de señales está escrita sin ellos.
 *
 * El rango de marcas combinantes va escrito con escapes y no con los
 * caracteres dentro: puestos tal cual son invisibles en cualquier editor, y
 * una herramienta que normalizara el archivo podría alterarlos sin que se
 * notara en ninguna revisión. En el archivo del que depende la respuesta ante
 * una crisis, eso no compensa.
 *
 * El apóstrofo, igual: el teclado del iPhone escribe el curvo (U+2019), y con él
 * ninguna frase en inglés de la lista coincidía. Y un salto de línea en medio de
 * la frase no la cambia.
 */
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\s+/g, ' ');
}

/**
 * ¿Hay señales de crisis en este texto?
 *
 * Devuelve solo un booleano a propósito. Saber **cuál** señal se activó sería
 * un dato clínico sobre una persona, y este proyecto no los produce ni los
 * guarda (ver `politicaDatos`).
 */
export function hayCrisis(texto: string): boolean {
  const normalizado = normalizar(texto);
  return SENALES.some((senal) => normalizado.includes(normalizar(senal)));
}

export { TEMAS_NUNCA_USADOS_PARA_ETIQUETAR };
