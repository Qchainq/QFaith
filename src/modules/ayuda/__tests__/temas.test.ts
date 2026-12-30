// Qué preguntas se responden. Las del Acompañante y de Google o Apple, solo si se ofrecen.
import { temasDeAyuda } from '../models/ayuda';

const preguntas = (conAcompanante: boolean, conPuertas = true) =>
  temasDeAyuda(conAcompanante, conPuertas).flatMap((tema) => tema.preguntas);

it('con el Acompañante se explica qué pasa con lo que se le cuenta', () => {
  expect(preguntas(true)).toContain('ia');
});

it('sin él no se nombra, y las demás siguen en su sitio', () => {
  expect(preguntas(false)).toEqual(preguntas(true).filter((una) => una !== 'ia'));
  expect(temasDeAyuda(false, true).map(({ id }) => id)).toEqual(
    temasDeAyuda(true, true).map(({ id }) => id),
  );
});

it('de Google y Apple solo se habla si se puede entrar con alguno', () => {
  expect(preguntas(true)).toContain('puertas');
  expect(preguntas(true, false)).toEqual(preguntas(true).filter((una) => una !== 'puertas'));
});
