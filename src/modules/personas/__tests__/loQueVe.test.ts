// Lo único de la agenda que ve quien participa en su proceso.
import { loQueVeDeLaAgenda } from '../use-cases/loQueVe';
import { repartir } from '../use-cases/repartir';
import { cita, persona } from './deEjemplo';

const MOMENTO = { hoy: '2026-12-29', hora: '09:41' };

const loDe = (
  nombre: string,
  apuntes: ReturnType<typeof cita>[],
  personas = [persona('Marta'), persona('Juan')],
) => {
  const reparto = repartir(personas, { apuntes, encuentros: [], peticiones: [] });
  return loQueVeDeLaAgenda(reparto.de(nombre), MOMENTO);
};
const encargo = (titulo: string, encargadaA: string, mas: Parameters<typeof cita>[2] = {}) =>
  cita(titulo, [], { clase: 'tarea', encargadaA, fecha: null, ...mas });

it('sin nada apuntado, nada', () => {
  expect(loDe('Marta', [])).toEqual({ proxima: null, encargos: [] });
  expect(loDe('nadie', [cita('Café', ['Marta'])])).toEqual({ proxima: null, encargos: [] });
});

it('la próxima cita suya, y de ella solo cuándo es', () => {
  const apuntes = [
    cita('Hablar de su recaída', ['Marta'], {
      fecha: '2027-01-05',
      hora: '18:00',
      lugar: 'En su casa',
      notas: 'Llevar el libro.',
    }),
    cita('Ya pasó', ['Marta'], { fecha: '2026-12-20' }),
    cita('De otra persona', ['Juan'], { fecha: '2026-12-30' }),
    cita('Más tarde', ['Marta'], { fecha: '2027-02-01' }),
  ];
  expect(loDe('Marta', apuntes).proxima).toEqual({ dia: '2027-01-05', hora: '18:00' });
});

it('lo de hoy cuenta hasta que pasa', () => {
  const hoy = (hora: string) => [cita('Café', ['Marta'], { fecha: '2026-12-29', hora })];
  expect(loDe('Marta', hoy('18:00')).proxima).toEqual({ dia: '2026-12-29', hora: '18:00' });
  expect(loDe('Marta', hoy('08:00')).proxima).toBeNull();
});

it('si hay dos con el mismo nombre no se sabe de cuál es, y no sale', () => {
  const dos = [persona('Marta'), { ...persona('marta '), id: 'la otra' }, persona('Juan')];
  const apuntes = [
    cita('Café', ['Marta'], { fecha: '2027-01-05' }),
    encargo('Leer Marcos', 'MARTA'),
    // Con otra persona también: sigue sin saberse cuál de las dos va.
    cita('Los tres', ['Juan', 'Marta'], { fecha: '2027-01-06' }),
  ];
  for (const id of ['Marta', 'la otra']) {
    expect(loDe(id, apuntes, dos)).toEqual({ proxima: null, encargos: [] });
  }
});

it('los encargos: lo que falta delante, y lo hecho hace mucho ya no', () => {
  const apuntes = [
    encargo('hecho hace poco', 'Marta', { completadaEn: '2026-12-20T12:00:00.000Z' }),
    encargo('hecho hace mucho', 'Marta', { completadaEn: '2026-11-01T12:00:00.000Z' }),
    encargo('sin día', 'Marta', { notas: 'Le cuesta mucho.' }),
    encargo('para el viernes', 'Marta', { fecha: '2027-01-01' }),
    encargo('de otra persona', 'Juan'),
  ];
  const queda = [
    { id: 'para el viernes', texto: 'para el viernes', dia: '2027-01-01', hecho: false },
    { id: 'sin día', texto: 'sin día', dia: null, hecho: false },
    { id: 'hecho hace poco', texto: 'hecho hace poco', dia: null, hecho: true },
  ];
  expect(loDe('Marta', apuntes).encargos).toEqual(queda);
  // En otro orden, lo mismo: si no, se publicaría otra vez sin haber cambiado nada.
  expect(loDe('Marta', [...apuntes].reverse()).encargos).toEqual(queda);
});
