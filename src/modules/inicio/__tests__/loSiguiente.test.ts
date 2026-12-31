// Lo próximo del día, y cómo se dice cuánto falta.
import { claveDe, type Renglon } from '@modules/agenda/models/renglon';
import { inicializarI18n } from '@shared/i18n';

import { horaDelCielo } from '../use-cases/horaDelCielo';
import { cuantoFalta, loDeHoy, siguienteDe } from '../use-cases/loSiguiente';

const t = inicializarI18n().getFixedT('es');
const a = (hora: string): Date => new Date(`2026-12-29T${hora}:00`);
const renglon = (hora: string | null, cambios: Partial<Renglon> = {}): Renglon => ({
  de: 'cita',
  id: 'c1',
  dia: '2026-12-29',
  titulo: 'Café',
  hora,
  horaFin: null,
  lugar: '',
  encargadaA: '',
  hecho: null,
  tramo: null,
  deCadaDia: false,
  ...cambios,
});

const dicho = (hora: string, ahora: string): string | null => {
  const siguiente = siguienteDe([renglon(hora)], a(ahora));
  return siguiente === null ? null : cuantoFalta(t, siguiente, (cual) => `${cual} h`);
};

it.each([
  ['10:30', '10:30', 'Ahora'],
  ['10:30', '10:29', 'En 1 minuto'],
  ['10:30', '09:40', 'En 50 minutos'],
  ['10:30', '09:30', 'A las 10:30 h'],
  ['10:30', '10:31', null],
])('lo de las %s, siendo las %s: %s', (hora, ahora, esperado) => {
  expect(dicho(hora, ahora)).toBe(esperado);
});

it('no es lo siguiente ni lo que no tiene hora ni lo que ya está hecho', () => {
  const ahora = a('09:00');
  expect(siguienteDe([renglon(null)], ahora)).toBeNull();
  expect(siguienteDe([renglon('10:00', { de: 'habito', hecho: true })], ahora)).toBeNull();
  expect(siguienteDe([], ahora)).toBeNull();
});

describe('loDeHoy', () => {
  const tarea = (id: string, hecho: boolean, hora: string | null = null) =>
    renglon(hora, { id, de: 'tarea', hecho });

  it('lo próximo va destacado, y no se repite debajo', () => {
    const cafe = renglon('17:00', { id: 'cafe' });
    const ensayo = renglon('19:00', { id: 'ensayo' });
    const { siguiente, lista } = loDeHoy([cafe, ensayo], a('09:00'));
    expect(siguiente?.renglon).toBe(cafe);
    expect(lista).toEqual([ensayo]);
  });

  it('los hábitos van aparte, y no quitan el sitio a una cita', () => {
    const caminar = renglon('10:00', { id: 'caminar', de: 'habito', hecho: false });
    const cafe = renglon('17:00', { id: 'cafe' });
    const { siguiente, habitos, lista } = loDeHoy([caminar, cafe], a('09:00'));
    expect(siguiente?.renglon).toBe(cafe);
    expect(habitos).toEqual([caminar]);
    expect(lista).toEqual([]);
  });

  it('lo que más importa va aparte, sin repetirse, y lo demás se cuenta', () => {
    const recibo = tarea('recibo', false);
    const pan = tarea('pan', true);
    const cafe = renglon('17:00', { id: 'cafe' });
    const dia = loDeHoy([cafe, tarea('regar', false), recibo, pan], a('09:00'), [], {
      elegidas: [pan, recibo],
    });
    expect(dia.siguiente?.renglon).toBe(cafe);
    expect(dia.importan).toEqual([pan, recibo]);
    expect(dia.lista).toEqual([]);
    expect(dia.mas).toBe(1);
  });

  it('si lo próximo es lo que más importa, sale una vez: donde se pueda marcar', () => {
    const cafe = renglon('17:00', { id: 'cafe' });
    const recibo = tarea('recibo', false, '10:00');
    const conCita = loDeHoy([cafe], a('09:00'), [], { elegidas: [cafe] });
    expect([conCita.siguiente?.renglon, conCita.importan]).toEqual([cafe, []]);
    const conTarea = loDeHoy([recibo, cafe], a('09:00'), [], { elegidas: [recibo] });
    expect([conTarea.siguiente?.renglon, conTarea.importan]).toEqual([cafe, [recibo]]);
  });

  it('de las que no caben se dice cuántas son', () => {
    const horas = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00'];
    const citas = horas.map((hora) => renglon(hora, { id: hora }));
    const { lista, mas } = loDeHoy(citas, a('09:00'));
    expect(lista.map(({ id }) => id)).toEqual(['11:00', '12:00', '13:00']);
    expect(mas).toBe(2);
    expect(loDeHoy(citas.slice(0, 4), a('09:00')).mas).toBe(0);
  });

  it('se pueden pedir menos: lo que no se enseña se sigue contando', () => {
    const muchas = ['1', '2', '3', '4'].map((id) => tarea(id, false));
    const { lista, mas } = loDeHoy(muchas, a('09:00'), [], { cuantas: 1 });
    expect([lista.map(({ id }) => id), mas]).toEqual([['1'], 3]);
  });

  it('lo que ya sale en el camino de hoy no sale otra vez, ni se cuenta', () => {
    const cafe = renglon('17:00', { id: 'cafe' });
    const ensayo = renglon('19:00', { id: 'ensayo' });
    const sinCafe = loDeHoy([cafe, ensayo], a('09:00'), [], { yaEstan: new Set([claveDe(cafe)]) });
    expect([sinCafe.siguiente?.renglon, sinCafe.lista, sinCafe.mas]).toEqual([ensayo, [], 0]);
    const recibo = tarea('recibo', false);
    const elegida = loDeHoy([recibo], a('09:00'), [], {
      elegidas: [recibo],
      yaEstan: new Set([claveDe(recibo)]),
    });
    expect([elegida.siguiente, elegida.importan, elegida.lista]).toEqual([null, [], []]);
  });

  it('una cita que ya acabó se quita; la que sigue en marcha, no', () => {
    const pasada = renglon('07:00', { id: 'pasada', horaFin: '08:00' });
    const enMarcha = renglon('08:30', { id: 'enMarcha', horaFin: '09:30' });
    const todoElDia = renglon(null, { id: 'todoElDia' });
    expect(loDeHoy([pasada, enMarcha, todoElDia], a('09:00')).lista).toEqual([enMarcha, todoElDia]);
  });

  it('lo que acaba pasada la medianoche sigue en marcha toda la noche', () => {
    const vigilia = renglon('22:00', { id: 'vigilia', horaFin: '02:00' });
    const boda = renglon('19:00', { id: 'boda', horaFin: '00:00' });
    expect(loDeHoy([boda, vigilia], a('23:15')).lista).toEqual([boda, vigilia]);
  });

  it('y después de medianoche, hasta que acaba', () => {
    const ayer = '2026-12-28';
    const vigilia = renglon('22:00', { id: 'vigilia', dia: ayer, horaFin: '02:00' });
    const pasada = renglon('19:00', { id: 'pasada', dia: ayer, horaFin: '20:00' });
    const pendiente = renglon('19:00', { id: 't1', dia: ayer, de: 'tarea', hecho: false });
    const suHabito = renglon('23:00', { id: 'h1', dia: ayer, de: 'habito', horaFin: '01:00' });
    const deAyer = [pasada, pendiente, vigilia, suHabito];
    const cafe = renglon('17:00', { id: 'cafe' });

    const deMadrugada = loDeHoy([cafe], a('00:30'), deAyer);
    expect(deMadrugada.lista).toEqual([vigilia]);
    expect(deMadrugada.siguiente?.renglon).toBe(cafe);
    expect(deMadrugada.habitos).toEqual([]);
    expect(loDeHoy([cafe], a('02:01'), deAyer).lista).toEqual([]);
  });

  it('un retiro de varios días no se quita el primero en cuanto empieza', () => {
    const primero = renglon('18:00', { id: 'retiro', tramo: { cual: 1, de: 3 } });
    const ultimo = renglon(null, { id: 'fin', horaFin: '12:00', tramo: { cual: 3, de: 3 } });
    expect(loDeHoy([ultimo, primero], a('11:00')).lista).toEqual([ultimo]);
    expect(loDeHoy([ultimo, primero], a('19:15')).lista).toEqual([primero]);
  });

  it('una tarea se queda aunque esté hecha: si no, no se podría desmarcar', () => {
    const hecha = tarea('hecha', true, '07:00');
    expect(loDeHoy([hecha], a('09:00')).lista).toEqual([hecha]);
  });

  it('aquí caben pocas: enteras están en la agenda', () => {
    const muchas = ['1', '2', '3', '4', '5'].map((id) => tarea(id, false));
    expect(loDeHoy(muchas, a('09:00')).lista.map(({ id }) => id)).toEqual(['1', '2', '3']);
  });
});

it.each([
  ['04:59', 'noche'],
  ['05:00', 'amanecer'],
  ['10:00', 'manana'],
  ['12:00', 'mediodia'],
  ['17:00', 'atardecer'],
  ['19:00', 'anochecer'],
  ['21:00', 'noche'],
])('a las %s, el cielo es de %s', (hora, cielo) => {
  expect(horaDelCielo(a(hora))).toBe(cielo);
});
