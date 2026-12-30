// Los tipos de aviso apagados: cómo se guardan, y cómo se juntan los de dos teléfonos.
import { combinarApagadas, conAvisos, deUnaLinea, enUnaLinea } from '../apagadas';

describe('guardados en una línea', () => {
  it('los mismos dan siempre la misma, vengan como vengan', () => {
    expect(enUnaLinea(['oracion', 'habito', 'oracion'])).toBe('habito,oracion');
    expect(enUnaLinea(deUnaLinea('habito,oracion'))).toBe('habito,oracion');
  });

  it('ninguno es la línea vacía, y no uno sin nombre', () => {
    expect(enUnaLinea([])).toBe('');
    expect(deUnaLinea('')).toEqual([]);
  });

  it('encender o apagar uno deja los demás como estaban, también el que no se conoce', () => {
    expect(conAvisos('del_futuro,habito', { habito: true, oracion: false })).toBe(
      'del_futuro,oracion',
    );
    expect(conAvisos('habito', { habito: false })).toBe('habito');
    expect(conAvisos('', { habito: true })).toBe('');
  });
});

describe('tocados en dos teléfonos', () => {
  const juntar = (vistas: readonly string[], aqui: string, alli: string) =>
    combinarApagadas({ vistas, aqui, alli });

  it('si son distintos, valen los dos', () => {
    expect(juntar([''], 'habito', 'oracion')).toBe('habito,oracion');
    expect(juntar(['habito,oracion'], 'oracion', 'habito')).toBe('');
    expect(juntar(['habito'], '', 'agenda,habito')).toBe('agenda');
  });

  it('si no se supo si llegó lo que se envió, lo de aquí es lo último que se tocó', () => {
    // Se apagó y salió; se volvió a encender sin saber si había llegado; y sí llegó.
    expect(juntar(['', 'habito'], '', 'habito,oracion')).toBe('oracion');
  });
});
