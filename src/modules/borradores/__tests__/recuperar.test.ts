import type { Pendiente } from '../models/borrador';
import { recuperar } from '../use-cases/recuperar';
import { unoDeCadaTipo } from '../use-cases/unoDeCadaTipo';

const COMO_ESTABA = { titulo: 'Título', cuerpo: 'Texto', etiquetas: ['una'] };
const borrador = (cambio: Partial<typeof COMO_ESTABA>) => ({
  partida: COMO_ESTABA,
  valores: { ...COMO_ESTABA, ...cambio },
});

describe('volver a poner lo que se dejó a medias', () => {
  it('si lo guardado sigue igual, se pone tal cual', () => {
    expect(recuperar(borrador({ cuerpo: 'Texto más largo' }), COMO_ESTABA)).toEqual({
      partida: COMO_ESTABA,
      valores: { ...COMO_ESTABA, cuerpo: 'Texto más largo' },
      choca: false,
    });
  });

  it('lo que no se tocó se queda como está ahora, que ha podido cambiar', () => {
    const ahora = { titulo: 'Otro título', cuerpo: 'Texto', etiquetas: ['una', 'dos'] };

    expect(recuperar(borrador({ cuerpo: 'Texto más largo' }), ahora)).toEqual({
      partida: ahora,
      valores: { titulo: 'Otro título', cuerpo: 'Texto más largo', etiquetas: ['una', 'dos'] },
      choca: false,
    });
  });

  it('lo mismo cambiado en los dos sitios choca, y se enseña lo escrito', () => {
    const ahora = { ...COMO_ESTABA, cuerpo: 'Texto de otro teléfono' };

    expect(recuperar(borrador({ cuerpo: 'Texto más largo' }), ahora)).toEqual({
      partida: ahora,
      valores: { ...COMO_ESTABA, cuerpo: 'Texto más largo' },
      choca: true,
    });
  });

  it('el mismo cambio en los dos no choca: ya es lo que hay', () => {
    const ahora = { ...COMO_ESTABA, etiquetas: ['una', 'dos'] };

    expect(recuperar(borrador({ etiquetas: ['una', 'dos'] }), ahora)).toEqual({
      partida: ahora,
      valores: ahora,
      choca: false,
    });
  });
});

it('de cada formulario se ofrece solo lo último', () => {
  const entrada = (clave: string): Pendiente => ({ tipo: 'journal_entries', clave });
  const peticion: Pendiente = { tipo: 'prayers', clave: 'nuevo' };

  expect(unoDeCadaTipo([entrada('b'), peticion, entrada('a')])).toEqual([entrada('b'), peticion]);
});
