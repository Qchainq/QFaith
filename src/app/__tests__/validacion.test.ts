// Lo que se dice cuando algo no vale, en todos los formularios.
//
// Un límite sin su mensaje enseñaba el de zod: «Too big: expected string to have <=120
// characters», en inglés y sin decir de qué campo habla.
import { esquemaBorradorNota as esquemaNotaBiblica } from '@modules/biblia/models/biblia';
import { esquemaBorrador as esquemaEntrada } from '@modules/diario/models/entradaDiario';
import { esquemaBorradorHabito } from '@modules/habitos/models/habito';
import { esquemaContenidoCompartido } from '@modules/iglesia/models/compartir';
import { esquemaCodigoIglesia, esquemaNombre } from '@modules/iglesia/models/iglesia';
import { esquemaBorradorMemorial } from '@modules/memorial/models/memorial';
import { esquemaBorradorPeticion } from '@modules/oracion/models/peticion';
import { esquemaPerfil } from '@modules/perfil/models/perfil';
import { esquemaContenidoPulso } from '@modules/pulso/models/pulso';
import { esquemaBorradorAccion, esquemaBorradorNota } from '@modules/sermones/models/sermon';
import { claveDeValidacion } from '@shared/errores/validacion';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

const LARGO = 'a'.repeat(3000);
const muchos = (cuantos: number) => Array.from({ length: cuantos }, (_, i) => `uno ${i}`);
const PASAJE = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null };
const MUCHOS_PASAJES = Array.from({ length: 21 }, (_, i) => ({ ...PASAJE, capitulo: i + 1 }));

const ENTRADA = {
  titulo: 'Hoy',
  cuerpo: 'Algo',
  etiquetas: [],
  tipo: 'reflection',
  fecha: '2026-08-01',
};
const PETICION = { titulo: 'Ana', detalle: '', personas: [], categoria: null, pasajes: [] };
const MEMORIAL = { titulo: 'Un día', relato: '', personas: [] };
const NOTA = { titulo: 'Tema', texto: '', destacados: [], pasajes: [] };
const ACCION = { texto: 'Llamar', fechaLimite: null };
const PERFIL = { nombre: null, idioma: 'es', pais: null, anoNacimiento: null };
const HABITO = { titulo: 'Leer', descripcion: '' };

const FORMULARIOS = [
  [
    'el diario',
    esquemaEntrada,
    ENTRADA,
    [
      { titulo: ' ' },
      { titulo: LARGO },
      { cuerpo: '' },
      { etiquetas: [LARGO] },
      { etiquetas: muchos(21) },
      { fecha: 'ayer' },
    ],
  ],
  [
    'una petición',
    esquemaBorradorPeticion,
    PETICION,
    [
      { titulo: '' },
      { titulo: LARGO },
      { personas: [LARGO] },
      { personas: muchos(51) },
      { pasajes: MUCHOS_PASAJES },
    ],
  ],
  [
    'un recuerdo',
    esquemaBorradorMemorial,
    MEMORIAL,
    [
      { titulo: '' },
      { titulo: LARGO },
      { personas: [LARGO] },
      { personas: muchos(51) },
      { ocurrioEl: '2026-02-30' },
    ],
  ],
  [
    'la nota de un sermón',
    esquemaBorradorNota,
    NOTA,
    [
      { titulo: '' },
      { titulo: LARGO },
      { destacados: [LARGO] },
      { destacados: muchos(51) },
      { pasajes: MUCHOS_PASAJES },
    ],
  ],
  [
    'lo que alguien se propone',
    esquemaBorradorAccion,
    ACCION,
    [{ texto: '' }, { texto: LARGO }, { fechaLimite: '2026-02-30' }],
  ],
  [
    'el perfil',
    esquemaPerfil,
    PERFIL,
    [
      { nombre: LARGO },
      { pais: 'España' },
      { anoNacimiento: NaN },
      { anoNacimiento: 19.5 },
      { anoNacimiento: 12 },
      { anoNacimiento: 9999 },
    ],
  ],
  [
    'un hábito',
    esquemaBorradorHabito,
    HABITO,
    [
      { titulo: '' },
      { titulo: LARGO },
      { fechaInicio: 'ayer' },
      { horaRecordatorio: '25:00' },
      { recordatorioActivo: true, horaRecordatorio: null },
    ],
  ],
  ['una nota de la Biblia', esquemaNotaBiblica, { ...PASAJE, texto: 'Algo' }, [{ texto: ' ' }]],
  ['el pulso', esquemaContenidoPulso, { nota: '' }, [{ nota: LARGO }]],
  [
    'lo que se comparte',
    esquemaContenidoCompartido,
    { titulo: 'Ana', detalle: '' },
    [{ titulo: '' }, { titulo: LARGO }, { detalle: LARGO }],
  ],
] as const;

const textoDe = (textos: object, clave: string): unknown =>
  clave
    .split('.')
    .reduce<unknown>((dentro, parte) => (dentro as Record<string, unknown>)?.[parte], textos);

/** Con el suyo: ni el de zod, ni el de «revisa los datos», que no dice cuáles. */
function comprobar(error: Parameters<typeof claveDeValidacion>[0]) {
  const clave = claveDeValidacion(error);
  expect(clave).not.toBe('errores.validacion');
  expect(textoDe(es, clave)).toEqual(expect.any(String));
  expect(textoDe(en, clave)).toEqual(expect.any(String));
}

describe.each(FORMULARIOS)('%s', (_cual, esquema, bien, casos) => {
  it('lo que vale, vale', () => {
    expect(esquema.safeParse(bien).success).toBe(true);
  });

  it.each(casos.map((caso) => [Object.keys(caso).join(' y '), caso] as const))(
    'dice qué pasa con %s',
    (_campo, caso) => {
      const leido = esquema.safeParse({ ...bien, ...caso });
      if (leido.success) throw new Error('Tenía que no valer');
      comprobar(leido.error);
    },
  );
});

it.each([
  ['el nombre en una iglesia', esquemaNombre, ''],
  ['el nombre en una iglesia', esquemaNombre, LARGO],
  ['el código de una iglesia', esquemaCodigoIglesia, '¿?'],
])('dice qué pasa con %s', (_cual, esquema, valor) => {
  const leido = esquema.safeParse(valor);
  if (leido.success) throw new Error('Tenía que no valer');
  comprobar(leido.error);
});
