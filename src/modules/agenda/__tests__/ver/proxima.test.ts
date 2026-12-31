import type { Encuentro } from '../../models/encuentro';
import type { Compromiso } from '../../use-cases/organizar/compromisos';
import { comoPunto, crearProximas, dondeSeHabla } from '../../use-cases/ver/proxima';
import { CADA_SEMANA } from '../enMemoria';
import { apunte, JUEVES, LUNES, MARTES, MIERCOLES } from '../organizar/deEjemplo';

const AHORA = { hoy: MARTES, ahora: 10 * 60 };
const cita = (de: Parameters<typeof apunte>[0]) => apunte({ clase: 'cita', ...de });
const encuentro = (de: Partial<Encuentro>): Encuentro => ({
  id: 'e1',
  apunteId: '',
  dia: LUNES,
  titulo: '',
  personas: [],
  puntos: [],
  notas: '',
  creadoEn: '2027-01-01T10:00:00.000Z',
  actualizadoEn: '2027-01-01T10:00:00.000Z',
  ...de,
});
const deMarta = (de: Encuentro | null = null): Compromiso => ({
  apunte: apunte({ titulo: 'Buscar sillas', encargadaA: 'Marta' }),
  de,
});
const dias = (proximas: ReturnType<ReturnType<typeof crearProximas>>) =>
  proximas.map(({ de: { apunteId, dia } }) => `${apunteId} ${dia}`);

it('es la cita más cercana con esa persona, aunque se escriba de otra forma', () => {
  const lejos = cita({ fecha: JUEVES, hora: '09:00', personas: ['Marta Ruiz'] });
  const cerca = cita({ fecha: MIERCOLES, hora: '17:00', personas: ['Luis', 'marta'] });
  const conOtro = cita({ fecha: MARTES, hora: '18:00', personas: ['Luis'] });
  const proximas = crearProximas([lejos, cerca, conOtro], ['Marta Ruiz', 'Luis Gil'], AHORA);
  expect(dias(proximas(deMarta()))).toEqual([`${cerca.id} ${MIERCOLES}`, `${lejos.id} ${JUEVES}`]);
});

it('la de hoy que ya acabó no sirve, y la que está en marcha sí', () => {
  const acabada = cita({ fecha: MARTES, hora: '08:00', horaFin: '09:00', personas: ['Marta'] });
  const enMarcha = cita({ fecha: MARTES, hora: '09:30', personas: ['Marta'] });
  const proximas = crearProximas([acabada, enMarcha], [], AHORA);
  expect(dias(proximas(deMarta()))).toEqual([`${enMarcha.id} ${MARTES}`]);
});

it('lo de una reunión que se repite va a la siguiente, y no a la misma', () => {
  const lideres = cita({
    fecha: MARTES,
    hora: '09:30',
    repeticion: { ...CADA_SEMANA },
    personas: ['Luis'],
  });
  const mio: Compromiso = {
    apunte: apunte({ titulo: 'Llamar', acuerdoDe: 'e1' }),
    de: encuentro({ apunteId: lideres.id, dia: LUNES }),
  };
  expect(dias(crearProximas([lideres], [], AHORA)(mio))).toEqual([`${lideres.id} ${MARTES}`]);
  // Salió de la de hoy, que está en marcha: a ella no se lleva.
  const deHoy = { ...mio, de: encuentro({ apunteId: lideres.id, dia: MARTES }) };
  expect(crearProximas([lideres], [], AHORA)(deHoy)).toEqual([]);
});

it('un rato apartado, una tarea o una cita que ya pasó no son una reunión', () => {
  const apuntes = [
    cita({ fecha: JUEVES, personas: ['Marta'], bloque: 'oracion' }),
    apunte({ fecha: JUEVES, personas: ['Marta'] }),
    cita({ fecha: LUNES, personas: ['Marta'] }),
  ];
  expect(crearProximas(apuntes, [], AHORA)(deMarta())).toEqual([]);
});

it('el punto lleva el identificador de la tarea, y así se sabe dónde se va a hablar', () => {
  const compromiso = deMarta();
  const punto = comoPunto(compromiso);
  const { id } = compromiso.apunte;
  expect(punto).toEqual({ id, texto: 'Buscar sillas', hecho: false });

  const pasada = encuentro({ id: 'antes', dia: LUNES, puntos: [punto] });
  const lejos = encuentro({ id: 'lejos', dia: JUEVES, puntos: [punto] });
  const cerca = encuentro({ id: 'cerca', dia: MIERCOLES, puntos: [punto] });
  const tratado = encuentro({ id: 'ya', dia: MARTES, puntos: [{ ...punto, hecho: true }] });
  expect(dondeSeHabla([pasada, lejos, cerca, tratado], MARTES).get(id)?.id).toBe('cerca');
  expect(dondeSeHabla([pasada, tratado], MARTES).has(id)).toBe(false);
});
