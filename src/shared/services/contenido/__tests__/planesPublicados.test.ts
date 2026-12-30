// Los planes que se publican, leídos tal cual salen del archivo que se pega en Supabase.
//
// Nadie los vuelve a mirar antes de que lleguen a los teléfonos: una referencia que no
// existe abre un pasaje en blanco, y un día cambiado de sitio le cambia la lectura a quien
// ya va por ahí. Por eso se comprueban aquí, y las referencias, contra la Biblia de verdad.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import en from '../../../i18n/locales/en.json';
import es from '../../../i18n/locales/es.json';

interface Dia {
  readonly leer: readonly string[];
  readonly es: readonly string[];
  readonly en: readonly string[];
}
interface Plan {
  readonly numero: number;
  readonly es: readonly string[];
  readonly en: readonly string[];
  readonly dias: readonly Dia[];
}
type Idioma = 'es' | 'en';

const RAIZ = join(__dirname, '../../../../..');
const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), 'utf8');

const SQL = leer('supabase/planes/cargar-planes.sql');
const [ANTES = '', CATALOGO = '', DESPUES = ''] = SQL.split('$planes$');
const PLANES = JSON.parse(CATALOGO) as readonly Plan[];

/** Lo que se lee cada día, sin los versículos: corregir uno no le mueve el día a nadie. */
const ORDEN: Readonly<Record<number, string>> = {
  1: 'PSA 55, 1KI 19, MRK 14, 2CO 7, MAT 6, PHP 4, PSA 131',
  2: 'LUK 15, LUK 15, MAT 18, GEN 45, 1SA 24, LUK 23, ROM 12',
  3: 'GEN 2, SNG 2, 1CO 13, JHN 2, ACT 18, EPH 4, ECC 4',
  4: 'GEN 33, EXO 2, RUT 1, GEN 21, LUK 2, 2TI 1, JHN 19',
  5: 'JHN 13, MRK 2, 1KI 17, LUK 10, ACT 9, MAT 25, LUK 10',
  6: 'JHN 1, JHN 4, MRK 5, ACT 8, ACT 17, 1PE 3, MAT 28',
  7: 'EXO 3, JOS 1, JDG 4, JDG 6, EST 4, NEH 2, JHN 21',
  8: '1SA 3, 2KI 5, 1SA 17, JER 1, DAN 1, JHN 6, 1TI 4',
  9: '1KI 3, 1KI 3, JOB 28, ECC 3, MAT 7, ECC 9, JAS 1',
  10: 'GEN 12, MRK 9, MAT 14, LUK 7, HAB 1, JHN 20, HEB 11',
  11: 'LAM 3, ISA 40, JER 29, EZK 37, LUK 24, ROM 8, REV 21',
  12: 'GEN 1, GEN 15, EXO 14, RUT 2, PSA 23, JON 1, LUK 1, MAT 5, JHN 9, LUK 15, JHN 19, JHN 20, ACT 9, PHM 1',
  13: 'MRK 1, MRK 2, MRK 3, MRK 4, MRK 5, MRK 6, MRK 7, MRK 8, MRK 9, MRK 10, MRK 11, MRK 12, MRK 13, MRK 14, MRK 15, MRK 16',
  14: 'PSA 1, PSA 8, PSA 3, PSA 4, PSA 13, PSA 19, PSA 22, PSA 23, PSA 27, PSA 30, PSA 32, PSA 34, PSA 42, PSA 46, PSA 51, PSA 62, PSA 63, PSA 67, PSA 71, PSA 73, PSA 84, PSA 90, PSA 96, PSA 103, PSA 104, PSA 121, PSA 126, PSA 130, PSA 139, PSA 150',
  15: 'PRO 1, PRO 2, PRO 3, PRO 4, PRO 5, PRO 6, PRO 7, PRO 8, PRO 9, PRO 10, PRO 11, PRO 12, PRO 13, PRO 14, PRO 15, PRO 16, PRO 17, PRO 18, PRO 19, PRO 20, PRO 21, PRO 22, PRO 23, PRO 24, PRO 25, PRO 26, PRO 27, PRO 28, PRO 29, PRO 30, PRO 31',
  16: 'LUK 19, MAT 21, MRK 12, MRK 14, LUK 22, MAT 27, LUK 23, LUK 24',
  17: 'ISA 9, GEN 18, RUT 4, 1SA 16, 2SA 7, ISA 11, ISA 40, ISA 52, PSA 85, MIC 5, MAT 1, LUK 1, LUK 1, LUK 1, LUK 1, LUK 1, LUK 1, MAT 1, LUK 2, LUK 2, LUK 2, LUK 2, MAT 2, JHN 1',
  18: 'JHN 10, EXO 18, NUM 11, MRK 10, 1KI 12, NEH 5, MRK 6, 2SA 12, 1TH 2, 1SA 30, ACT 6, JHN 21, JHN 3, ACT 20',
};

/** El texto de la Biblia por capítulo: «MAT 6» → versículo → texto. */
const BIBLIA = new Map<string, Map<number, string>>();
for (const [, libro, capitulo, versiculo, texto] of leer('supabase/biblia/rv1909.csv').matchAll(
  /^(\w{3}),(\d+),(\d+),"(.*)"$/gm,
)) {
  const clave = `${libro} ${capitulo}`;
  if (!BIBLIA.has(clave)) BIBLIA.set(clave, new Map());
  BIBLIA.get(clave)?.set(Number(versiculo), texto ?? '');
}

const capituloDe = (referencia: string) => referencia.split(':')[0] ?? '';

/** Cada texto con el sitio donde está, para que el fallo diga cuál es. */
const textos = (idioma: Idioma): [string, string][] =>
  PLANES.flatMap((plan) => [
    ...plan[idioma].map((texto): [string, string] => [`plan ${plan.numero}`, texto]),
    ...plan.dias.flatMap((dia, i) =>
      dia[idioma].map((texto): [string, string] => [`plan ${plan.numero}, día ${i + 1}`, texto]),
    ),
  ]);

const preguntas = (idioma: Idioma): [string, string][] =>
  PLANES.flatMap((plan) =>
    plan.dias.flatMap((dia, i) =>
      dia[idioma]
        .slice(2)
        .map((texto): [string, string] => [`plan ${plan.numero}, día ${i + 1}`, texto]),
    ),
  );

const queNo = (lista: [string, string][], vale: (texto: string) => boolean) =>
  lista.filter(([, texto]) => !vale(texto));

const palabras = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];

const tiras = (texto: string, largo: number) => {
  const todas = palabras(texto);
  return todas.slice(largo - 1).map((_, i) => todas.slice(i, i + largo).join(' '));
};

describe('quien ya está leyendo un plan no nota nada', () => {
  it('cada plan conserva su número, y cada día, su lectura', () => {
    // Si falla porque has añadido un plan al final, ponlo en ORDEN. Si falla por otro que ya
    // estaba, deshaz el cambio: hay gente que va por ese día.
    const ahora = PLANES.map((plan) => [
      plan.numero,
      plan.dias.map((dia) => capituloDe(dia.leer[0] ?? '')).join(', '),
    ]);
    expect(Object.fromEntries(ahora)).toEqual(ORDEN);
    expect(PLANES.map((plan) => plan.numero)).toEqual(PLANES.map((_, i) => i + 1));
  });

  it('el guion corrige en su sitio: no borra, ni vuelve a publicar lo que se retiró', () => {
    const guion = (ANTES + DESPUES).replace(/^\s*--.*$/gm, '');
    expect(guion).not.toMatch(/\b(delete|drop|truncate)\b/i);
    expect(guion.match(/on conflict/g)).toHaveLength(2);
    for (const cambio of guion.match(/do update set[^;]+/g) ?? []) {
      expect(cambio).not.toMatch(/is_published|day_number|plan_id/);
      expect(cambio).toContain('is distinct from');
    }
  });

  it('cabe en una sola vez en el editor de Supabase', () => {
    // esquema-completo.sql pesa casi 300 kB y se pega entero sin problema.
    expect(Buffer.byteLength(SQL)).toBeLessThan(290_000);
  });
});

describe('los dos idiomas cuentan lo mismo', () => {
  it('cada plan trae título y descripción, y cada día sus cuatro textos', () => {
    for (const plan of PLANES) {
      for (const idioma of ['es', 'en'] as const) {
        expect([plan.numero, plan[idioma].length]).toEqual([plan.numero, 2]);
        for (const [i, dia] of plan.dias.entries()) {
          expect([plan.numero, i + 1, dia[idioma].length]).toEqual([plan.numero, i + 1, 4]);
        }
      }
    }
    expect(queNo([...textos('es'), ...textos('en')], (t) => t !== '' && t === t.trim())).toEqual(
      [],
    );
  });

  it('ningún texto se quedó sin traducir', () => {
    const enEspanol = new Set(textos('es').map(([, texto]) => texto));
    expect(queNo(textos('en'), (t) => !enEspanol.has(t) && !/[¿¡ñáéíóú]/.test(t))).toEqual([]);
    expect(queNo(textos('es'), (t) => !/\b(the|and|what|with)\b/i.test(t))).toEqual([]);
  });

  it('dentro de un plan no hay dos días con el mismo título', () => {
    for (const plan of PLANES) {
      for (const idioma of ['es', 'en'] as const) {
        const titulos = plan.dias.map((dia) => dia[idioma][0]);
        expect(new Set(titulos).size).toBe(titulos.length);
      }
    }
  });
});

describe('cada lectura se puede abrir', () => {
  const lecturas = PLANES.flatMap((plan) =>
    plan.dias.flatMap((dia, i) =>
      dia.leer.map((cita): [string, string] => [`plan ${plan.numero}, día ${i + 1}`, cita]),
    ),
  );

  it('el libro, el capítulo y los versículos existen', () => {
    expect(BIBLIA.size).toBe(1189);
    const existe = (cita: string) => {
      const [, capitulo = '', desde, hasta] =
        /^([1-3A-Z]{3} \d+)(?::(\d+)(?:-(\d+))?)?$/.exec(cita) ?? [];
      const versiculos = BIBLIA.get(capitulo);
      if (versiculos === undefined) return false;
      if (desde === undefined) return true;
      const ultimo = Number(hasta ?? desde);
      return versiculos.has(Number(desde)) && versiculos.has(ultimo) && ultimo >= Number(desde);
    };
    expect(queNo(lecturas, existe)).toEqual([]);
    for (const plan of PLANES) for (const dia of plan.dias) expect(dia.leer).not.toHaveLength(0);
  });

  it('y la aplicación sabe cómo se llama el libro en los dos idiomas', () => {
    const conNombre = (cita: string) =>
      cita.slice(0, 3) in es.biblia.libros && cita.slice(0, 3) in en.biblia.libros;
    expect(queNo(lecturas, conNombre)).toEqual([]);
  });
});

describe('lo que dicen', () => {
  it('no copian la Biblia: el versículo lo pone la traducción de cada persona', () => {
    const copiados = PLANES.flatMap((plan) =>
      plan.dias.flatMap((dia, i) => {
        const pasaje = new Set(
          dia.leer.flatMap((cita) =>
            [...(BIBLIA.get(capituloDe(cita))?.values() ?? [])].flatMap((v) => tiras(v, 6)),
          ),
        );
        return dia.es
          .flatMap((texto) => tiras(texto, 6))
          .filter((tira) => pasaje.has(tira))
          .map((tira) => [plan.numero, i + 1, tira]);
      }),
    );
    expect(copiados).toEqual([]);
    // Unas comillas harían pasar por cita lo que es nuestro.
    expect(queNo([...textos('es'), ...textos('en')], (t) => !/["«»“”]/.test(t))).toEqual([]);
  });

  it.each<[Idioma, string, RegExp]>([
    ['es', 'hablan por Dios', /Dios (te (dice|pide|habla|dará|va a)|quiere que|espera que)/i],
    ['en', 'hablan por Dios', /God (is telling|tells you|wants you|will|is asking you)/i],
    [
      'es',
      'prometen nada',
      /\b(se te (irá|quitará|pasará)|sentirás|lograrás|garantiza|te curará)/i,
    ],
    ['en', 'prometen nada', /\b(you will|you’ll|guarantee|will go away|will heal)/i],
    ['es', 'regañan ni obligan', /\b(debes|deberías|tienes que|tendrías que|hay que|pecador)\b/i],
    ['en', 'regañan ni obligan', /\byou (must|should|have to|need to|ought)\b/i],
    ['es', 'dan consejo médico', /\b(medicación|medicamento|diagnóstico|terapia|trastorno)/i],
    ['en', 'dan consejo médico', /\b(medication|diagnos|therapy|disorder)/i],
    ['es', 'hablan de usted ni de vosotros', /\b(usted|ustedes|vosotros|vosotras|vuestr[oa]s?)\b/i],
    ['en', 'llevan el apóstrofo recto', /'/],
  ])('en %s no %s', (idioma, _que, prohibido) => {
    expect(queNo(textos(idioma), (t) => !prohibido.test(t))).toEqual([]);
  });

  it('las preguntas son abiertas: ninguna se contesta con un sí', () => {
    const PARTICULA = '(?:(?:a|de|con|en|para|por|desde|hasta|hacia) )?';
    const abierta = new RegExp(
      `¿${PARTICULA}(?:qué|quién|quiénes|cómo|cuándo|dónde|cuál|cuáles|cuánt[oa]s?)(?![a-zá-ú])[^¿?]*\\?$`,
      'i',
    );
    const open =
      /(?:^|: )(?:(?:at|in|from|to|with|for|on|by) )?(?:what|how|who|whose|whom|where|when|which|why)\b[^?]*\?$/i;
    expect(queNo(preguntas('es'), (t) => abierta.test(t))).toEqual([]);
    expect(queNo(preguntas('en'), (t) => open.test(t))).toEqual([]);
  });

  it('en ansiedad y en perdón, la ficha invita a contárselo a alguien', () => {
    for (const plan of PLANES.slice(0, 2)) {
      expect(plan.es[1]).toMatch(/de confianza o a un profesional/);
      expect(plan.en[1]).toMatch(/trust or a professional/);
    }
    // Y perdonar no es quedarse donde a uno le hacen daño.
    expect(PLANES[1]?.es[1]).toMatch(/ni volver a donde te hacen daño/);
    expect(PLANES[1]?.en[1]).toMatch(/isn’t going back to where you get hurt/);
  });
});

it('caben en un teléfono pequeño con la letra grande', () => {
  // La cabecera del día no se mueve al bajar: a tres líneas ya se come media pantalla.
  const LARGO_DEL_TITULO = 30;
  for (const idioma of ['es', 'en'] as const) {
    const fichas = PLANES.map((plan): [string, string] => [
      `plan ${plan.numero}`,
      plan[idioma][1] ?? '',
    ]);
    const titulos = [
      ...PLANES.map((plan): [string, string] => [`plan ${plan.numero}`, plan[idioma][0] ?? '']),
      ...PLANES.flatMap((plan) =>
        plan.dias.map((dia, i): [string, string] => [
          `plan ${plan.numero}, día ${i + 1}`,
          dia[idioma][0] ?? '',
        ]),
      ),
    ];
    const situan = PLANES.flatMap((plan) =>
      plan.dias.map((dia, i): [string, string] => [
        `plan ${plan.numero}, día ${i + 1}`,
        dia[idioma][1] ?? '',
      ]),
    );
    expect(queNo(titulos, (t) => t.length <= LARGO_DEL_TITULO)).toEqual([]);
    expect(queNo(fichas, (t) => t.length <= 230)).toEqual([]);
    expect(queNo(situan, (t) => t.length >= 120 && t.length <= 330)).toEqual([]);
    expect(queNo(preguntas(idioma), (t) => t.length <= 100)).toEqual([]);
  }
});
