// Combinar dos versiones sin preguntar. Lo que se comprueba es la frontera:
// qué se puede juntar sin perder nada y qué tiene que decidir la persona.
import type { Metadatos, VersionRegistro } from '@shared/database/tipos';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import { fusionar, mismaVersion } from '../fusion';

let sellos = 0;
/** Cifrar dos veces lo mismo da criptogramas distintos y el mismo resumen. */
const sobre = (texto: string): SobreCifrado => ({
  encryptedPayload: `cifrado-${texto}-${(sellos += 1)}`,
  encryptionVersion: 1,
  keyId: 'k',
  nonce: `n${sellos}`,
  contentHash: `h-${texto}`,
});
const SIN_SOBRE: SobreCifrado = {
  encryptedPayload: '',
  encryptionVersion: 1,
  keyId: '',
  nonce: '',
  contentHash: '',
};
const v = (
  texto: string | null,
  metadatos: Metadatos = {},
  eliminadoEn: string | null = null,
): VersionRegistro => ({
  sobre: texto === null ? SIN_SOBRE : sobre(texto),
  metadatos,
  eliminadoEn,
});
const AYER = '2026-08-01T10:00:00.000Z';
const HOY = '2026-08-02T10:00:00.000Z';

describe('lo que cambió solo uno', () => {
  it('el texto aquí y un dato allí: valen los dos', () => {
    const local = v('nuevo', { status: 'active', category_code: 'familia' });
    const combinada = fusionar(
      v('antes', { status: 'active', category_code: 'familia' }),
      local,
      v('antes', { status: 'answered', category_code: 'familia' }),
    );

    expect(combinada?.sobre).toBe(local.sobre);
    expect(combinada?.metadatos).toEqual({ status: 'answered', category_code: 'familia' });
  });

  it('el texto allí y un dato aquí', () => {
    const remota = v('nuevo', { status: 'active' });
    const combinada = fusionar(
      v('antes', { status: 'active' }),
      v('antes', { status: 'archived' }),
      remota,
    );

    expect(combinada?.sobre).toBe(remota.sobre);
    expect(combinada?.metadatos).toEqual({ status: 'archived' });
  });

  it('dos datos distintos, uno cada uno', () => {
    expect(
      fusionar(
        v('t', { is_favorite: false, entry_type: 'general' }),
        v('t', { is_favorite: true, entry_type: 'general' }),
        v('t', { is_favorite: false, entry_type: 'dream' }),
      )?.metadatos,
    ).toEqual({ is_favorite: true, entry_type: 'dream' });
  });

  it('quitar un dato también es cambiarlo', () => {
    expect(
      fusionar(v('t', { due_date: AYER }), v('t', { due_date: null }), v('t', { due_date: AYER }))
        ?.metadatos,
    ).toEqual({ due_date: null });
  });

  it('lo borró uno y el otro no lo tocó: borrado, sea quien sea', () => {
    expect(fusionar(v('t'), v('t', {}, HOY), v('t'))?.eliminadoEn).toBe(HOY);
    expect(fusionar(v('t'), v('t'), v('t', {}, HOY))?.eliminadoEn).toBe(HOY);
  });

  it('y lo mismo al revés: lo sacó uno de la papelera', () => {
    expect(fusionar(v('t', {}, AYER), v('t'), v('t', {}, AYER))?.eliminadoEn).toBeNull();
    expect(fusionar(v('t', {}, AYER), v('t', {}, AYER), v('t'))?.eliminadoEn).toBeNull();
  });
});

describe('lo que tiene que decidir la persona', () => {
  it.each<[string, VersionRegistro | undefined, VersionRegistro, VersionRegistro]>([
    ['los dos escribieron', v('antes'), v('aquí'), v('allí')],
    [
      'los dos cambiaron el mismo dato',
      v('t', { status: 'active' }),
      v('t', { status: 'answered' }),
      v('t', { status: 'archived' }),
    ],
    ['uno escribió y el otro lo borró', v('antes'), v('aquí'), v('antes', {}, HOY)],
    ['uno lo borró y el otro escribió', v('antes'), v('antes', {}, HOY), v('allí')],
    [
      'uno lo borró y el otro cambió un dato',
      v('t', { status: 'active' }),
      v('t', { status: 'active' }, HOY),
      v('t', { status: 'answered' }),
    ],
    ['los dos lo crearon con textos distintos', undefined, v('aquí'), v('allí')],
    [
      'los dos lo crearon con datos distintos',
      undefined,
      v('t', { mood_code: 'triste' }),
      v('t', { mood_code: 'enPaz' }),
    ],
    ['sin saber qué había antes, uno está borrado', undefined, v('t', {}, HOY), v('t')],
    // No tener nota no es «no haber dicho nada»: hay dos notas nuevas.
    ['los dos escribieron donde no había nada', v(null), v('aquí'), v('allí')],
    // Desmarcarlo y volver a marcarlo no son la misma cosa.
    [
      'uno quitó la marca y el otro la cambió',
      v('t', { completed_at: AYER }),
      v('t', { completed_at: null }),
      v('t', { completed_at: HOY }),
    ],
  ])('%s', (_caso, base, local, remota) => {
    expect(fusionar(base, local, remota)).toBeNull();
  });
});

describe('lo que no merece una pregunta', () => {
  it('los dos escribieron lo mismo', () => {
    const remota = v('igual', { status: 'answered' });
    expect(fusionar(v('antes', { status: 'active' }), v('igual', { status: 'answered' }), remota))
      // Se queda con la que ya está arriba: no hay nada que volver a subir.
      .toEqual(remota);
  });

  it('los dos lo crearon igual', () => {
    const remota = v('igual', { verse_number: 3 });
    expect(fusionar(undefined, v('igual', { verse_number: 3 }), remota)).toEqual(remota);
  });

  it.each(['completed_at', 'answered_at', 'archived_at', 'started_at'])(
    'marcado en los dos sitios, cuenta la primera vez (%s)',
    (marca) => {
      const conMarca = (cuando: string) => v('t', { [marca]: cuando });
      expect(fusionar(undefined, conMarca(HOY), conMarca(AYER))?.metadatos[marca]).toBe(AYER);
      expect(fusionar(undefined, conMarca(AYER), conMarca(HOY))?.metadatos[marca]).toBe(AYER);
    },
  );

  it('empezado en los dos, vale lo hecho en el que se acabó', () => {
    // En la tableta se marcó un capítulo de la lectura; en el teléfono se leyó entera.
    const aMedias = v('t', { completed_at: null });
    const leida = v('t', { completed_at: HOY });
    expect(fusionar(undefined, aMedias, leida)?.metadatos).toEqual({ completed_at: HOY });
    expect(fusionar(undefined, leida, aMedias)?.metadatos).toEqual({ completed_at: HOY });
    // Con algo en común se sabe que alguien la desmarcó.
    expect(fusionar(leida, leida, aMedias)?.metadatos).toEqual({ completed_at: null });
  });

  it('un plan va por el día más avanzado', () => {
    const dia = (n: number) => v(null, { current_day: n });
    expect(fusionar(dia(3), dia(4), dia(6))?.metadatos).toEqual({ current_day: 6 });
    expect(fusionar(dia(3), dia(6), dia(4))?.metadatos).toEqual({ current_day: 6 });
  });
});

describe('el servidor escribe los datos a su manera', () => {
  it.each<[string, Metadatos, Metadatos]>([
    ['una hora con segundos', { reminder_time: '08:00' }, { reminder_time: '08:00:00' }],
    [
      'un instante en otro formato',
      { answered_at: HOY },
      { answered_at: '2026-08-02T10:00:00+00:00' },
    ],
    [
      'un objeto con las claves en otro orden',
      { schedule_config: { dias: [1, 2], a: null } },
      { schedule_config: { a: null, dias: [1, 2] } },
    ],
  ])('%s no es un cambio', (_caso, aqui, alli) => {
    expect(mismaVersion(v('t', aqui), v('t', alli))).toBe(true);
    // Tampoco al combinar: aquí se cambió y allí nadie tocó nada.
    const clave = Object.keys(aqui)[0]!;
    expect(fusionar(v('t', aqui), v('t', { [clave]: null }), v('t', alli))?.metadatos).toEqual({
      [clave]: null,
    });
  });

  it('pero otra hora, otro día u otra lista sí lo son', () => {
    expect(mismaVersion(v('t', { a: '08:00' }), v('t', { a: '08:01:00' }))).toBe(false);
    expect(mismaVersion(v('t', { a: '2026-08-02' }), v('t', { a: '2026-08-03' }))).toBe(false);
    expect(mismaVersion(v('t', { a: [1, 2] }), v('t', { a: [2, 1] }))).toBe(false);
    expect(mismaVersion(v('t', { a: null }), v('t', { a: false }))).toBe(false);
    expect(mismaVersion(v('t', { a: 1 }), v('t', { a: '1' }))).toBe(false);
  });

  it('una columna que solo conoce un lado no cuenta, y no se pierde', () => {
    expect(mismaVersion(v('t', { a: 1, solo: 2 }), v('t', { a: 1, otra: 3 }))).toBe(true);
    expect(
      fusionar(v('t', { a: 1 }), v('t', { a: 2, solo: 2 }), v('t', { a: 1, otra: 3 }))?.metadatos,
    ).toEqual({ a: 2, solo: 2, otra: 3 });
  });

  it('una tabla que no guarda sobre lo devuelve vacío, y eso no borra el de aquí', () => {
    const local = v('algo', { current_day: 2 });
    expect(mismaVersion(local, v(null, { current_day: 2 }))).toBe(true);
    expect(
      fusionar(
        v('algo', { status: 'active' }),
        v('algo', { status: 'paused' }),
        v(null, { status: 'active' }),
      )?.sobre.contentHash,
    ).toBe('h-algo');
  });
});

describe('lo que la aplicación anota sola', () => {
  const ficha = (estado: string, resto: Metadatos = {}, borrada: string | null = null) =>
    v('foto', { upload_status: estado, ...resto }, borrada);

  it('si uno la sabe subida, está subida', () => {
    for (const [aqui, alli] of [
      ['uploaded', 'failed'],
      ['failed', 'uploaded'],
    ] as const) {
      expect(fusionar(ficha('pending'), ficha(aqui), ficha(alli))?.metadatos).toEqual({
        upload_status: 'uploaded',
      });
    }
  });

  it('quitar una foto mientras el otro teléfono termina de subirla es quitarla', () => {
    const quitada = ficha('pending', {}, HOY);
    for (const [local, remota] of [
      [quitada, ficha('uploaded')],
      [ficha('uploaded'), quitada],
    ] as const) {
      expect(fusionar(ficha('pending'), local, remota)?.eliminadoEn).toBe(HOY);
    }
  });

  it('pero si además cambió algo de verdad, se pregunta', () => {
    expect(
      fusionar(
        ficha('pending', { owner_id: 'a' }),
        ficha('pending', { owner_id: 'a' }, HOY),
        ficha('uploaded', { owner_id: 'b' }),
      ),
    ).toBeNull();
  });
});

describe('¿es la misma versión?', () => {
  it('ni con otro texto, ni si una está borrada', () => {
    expect(mismaVersion(v('a'), v('b'))).toBe(false);
    expect(mismaVersion(v('a'), v('a', {}, HOY))).toBe(false);
    // Cuándo se borró da igual: esa fecha la pone el servidor.
    expect(mismaVersion(v('a', {}, AYER), v('a', {}, HOY))).toBe(true);
  });

  it('sin resumen con el que comparar, solo si es el mismo criptograma', () => {
    const a = { ...v('x'), sobre: { ...sobre('x'), contentHash: '' } };
    const b = { ...v('x'), sobre: { ...sobre('x'), contentHash: '' } };
    expect(mismaVersion(a, b)).toBe(false);
    expect(mismaVersion(a, a)).toBe(true);
  });
});
