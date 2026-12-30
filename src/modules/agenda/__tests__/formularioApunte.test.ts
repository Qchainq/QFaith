// El formulario: lo que pone la frase, lo que se cambia a mano y lo que se guarda.
import { crearRepositorioAgenda } from '../repositories/repositorioAgenda';
import { claveDeFormulario, leerClaveDeFormulario } from '../models/clave';
import {
  borradorDe,
  cambiarAMano,
  conFrase,
  formaDe,
  FORMAS,
  formularioDe,
  formularioNuevo,
  horaMas,
  repeticionDe,
  type FormularioApunte,
} from '../use-cases/formularioApunte';
import { guardarApunte, prepararApunte } from '../use-cases/gestionAgenda';

import { CADA_SEMANA, CITA, montarAgenda, TAREA } from './enMemoria';

const HOY = '2026-12-29'; // martes
const CUANDO = { idioma: 'es', hoy: HOY, ahora: 10 * 60 };
const CITA_NUEVA = formularioNuevo({ clase: 'cita', fecha: HOY });
const TAREA_NUEVA = formularioNuevo({ clase: 'tarea', fecha: '' });

const escrito = (frase: string, desde: FormularioApunte = CITA_NUEVA): FormularioApunte =>
  conFrase(desde, frase, CUANDO);
const aMano = (
  valores: FormularioApunte,
  cambio: Parameters<typeof cambiarAMano>[1],
): FormularioApunte => cambiarAMano(valores, cambio, CUANDO);

type Repositorio = ReturnType<typeof crearRepositorioAgenda>;
const guardado = async (borrador: Parameters<typeof guardarApunte>[1]) =>
  guardarApunte(montarAgenda().repositorio as Repositorio, borrador);

describe('con la frase', () => {
  it('se rellena todo lo que dice, y lo que se sobrentiende', () => {
    expect(escrito('Café con Marta mañana a las 5')).toMatchObject({
      clase: 'cita',
      titulo: 'Café con Marta',
      fecha: '2026-12-30',
      hora: '17:00',
      horaFin: '18:00',
      personas: 'Marta',
      aviso: 30,
      repeticion: null,
    });
  });

  it('sin hora no se avisa: no se sabría cuándo', () => {
    expect(escrito('Retiro del 15 al 17 de enero')).toMatchObject({
      fecha: '2027-01-15',
      fechaFin: '2027-01-17',
      hora: '',
      horaFin: '',
      aviso: null,
    });
  });

  it('si es tan pronto que el aviso ya habría pasado, se propone el siguiente que llega', () => {
    // Son las diez.
    expect(escrito('Café con Marta a las 10:31').aviso).toBe(30);
    expect(escrito('Café con Marta a las 10:30').aviso).toBe(10);
    expect(escrito('Café con Marta en 10 minutos').aviso).toBe(0);
    // Mañana a esa hora queda tiempo de sobra, y el de cada martes sirve para los demás.
    expect(escrito('Café con Marta mañana a las 10:05').aviso).toBe(30);
    expect(escrito('Café con Marta cada martes a las 10:05').aviso).toBe(30);
    // También al cambiar la hora a mano. Lo que se pidió no se toca.
    expect(aMano(escrito('Café con Marta a las 18:00'), { hora: '10:15' }).aviso).toBe(10);
    expect(escrito('Café con Marta a las 10:15, avísame una hora antes').aviso).toBe(60);
  });

  it('una tarea que empieza sin día se queda sin él, salvo que tenga hora', () => {
    expect(escrito('Comprar el pan', TAREA_NUEVA)).toMatchObject({ clase: 'tarea', fecha: '' });
    expect(escrito('Comprar el pan a las 18:00', TAREA_NUEVA)).toMatchObject({
      fecha: HOY,
      hora: '18:00',
      horaFin: '',
      aviso: 0,
    });
  });

  it('lo que se cambia a mano se queda, aunque se siga escribiendo', () => {
    const cambiado = aMano(escrito('Café con Marta mañana'), { fecha: '2027-01-02' });
    expect(escrito('Café con Marta mañana a las 5', cambiado)).toMatchObject({
      fecha: '2027-01-02',
      hora: '17:00',
    });
  });

  it('el día en que se estaba mirando vale mientras no se diga otro', () => {
    const elSabado = formularioNuevo({ clase: 'cita', fecha: '2027-01-02' });
    expect(escrito('Café a las 5', elSabado).fecha).toBe('2027-01-02');
    expect(escrito('Café el lunes a las 5', elSabado).fecha).toBe('2027-01-04');
  });
});

describe('a mano', () => {
  const cafe = escrito('Café con Marta mañana a las 5');

  it('al cambiarla de hora sigue durando lo mismo', () => {
    const larga = aMano(cafe, { horaFin: '18:30' });
    expect(aMano(larga, { hora: '10:00' }).horaFin).toBe('11:30');
  });

  it('mientras se teclea la hora no se pierde lo que duraba', () => {
    const aMedias = aMano(aMano(cafe, { hora: '1' }), { hora: '11:15' });
    expect(aMedias.horaFin).toBe('12:15');
  });

  it('puede acabar pasada la medianoche', () => {
    expect(aMano(cafe, { hora: '23:30' }).horaFin).toBe('00:30');
    expect(horaMas('no es una hora', 30)).toBe('');
  });

  it('sin hora deja de tener final y aviso; con ella vuelven', () => {
    const todoElDia = aMano(cafe, { hora: '' });
    expect(todoElDia).toMatchObject({ horaFin: '', aviso: null });
    expect(aMano(todoElDia, { hora: '9:00' })).toMatchObject({ horaFin: '10:00', aviso: 30 });
  });

  it('el aviso elegido no lo mueve la hora', () => {
    expect(aMano(aMano(cafe, { aviso: 10 }), { hora: '9:00' }).aviso).toBe(10);
  });

  it('una cita siempre es de algún día; una tarea, no', () => {
    expect(aMano(TAREA_NUEVA, { clase: 'cita' }).fecha).toBe(HOY);
    expect(aMano(aMano(cafe, { clase: 'tarea' }), { fecha: '' }).fecha).toBe('');
  });

  it('lo que dura varios días se mueve entero', () => {
    const retiro = escrito('Retiro del 15 al 17 de enero');
    expect(aMano(retiro, { fecha: '2027-01-22' }).fechaFin).toBe('2027-01-24');
    expect(aMano(retiro, { clase: 'tarea' }).fechaFin).toBe('');
  });

  it('lo de cada martes que se pasa al miércoles es de cada miércoles', () => {
    const martes = escrito('Ensayo cada martes a las 7 de la tarde');
    expect(martes.repeticion?.dias).toEqual([2]);
    expect(aMano(martes, { fecha: '2026-12-30' }).repeticion?.dias).toEqual([3]);
  });

  it('con varios días a la semana, moverlo no los cambia', () => {
    const dos = escrito('Ensayo cada martes y jueves a las 7 de la tarde');
    expect(aMano(dos, { fecha: '2026-12-31' }).repeticion?.dias).toEqual([2, 4]);
  });

  it('de varios días, el que se deja es el que cambia', () => {
    const dos = escrito('Ensayo cada martes y jueves a las 7 de la tarde');
    expect(aMano(dos, { fecha: '2026-12-30' }).repeticion?.dias).toEqual([3, 4]);
    // En orden, aunque pase del primero al último.
    const alSabado = aMano(dos, { fecha: '2027-01-02' });
    expect(alSabado.repeticion?.dias).toEqual([4, 6]);
    // Y al guardarlo empieza el día que se eligió, y no el siguiente de los de antes.
    expect(prepararApunte(borradorDe(alSabado)).fecha).toBe('2027-01-02');
  });

  it('de lunes a viernes sigue siéndolo, se empiece el que se empiece', () => {
    const laborables = escrito('Oración de lunes a viernes a las 6');
    expect(laborables.fecha).toBe(HOY);
    expect(aMano(laborables, { fecha: '2027-01-04' }).repeticion?.dias).toEqual([1, 2, 3, 4, 5]);
  });

  it('«el primer domingo» lo dice el día, y «el último» lo sigue siendo', () => {
    const primero = escrito('Cena el primer domingo de cada mes');
    expect(aMano(primero, { fecha: '2027-01-10' }).repeticion?.orden).toBe(2);
    const ultimo = escrito('Cena el último viernes de cada mes');
    expect(aMano(ultimo, { fecha: '2027-02-26' }).repeticion?.orden).toBe(5);
    expect(aMano(ultimo, { fecha: '2027-02-05' }).repeticion?.orden).toBe(1);
  });

  it('sin día no se repite: no hay desde cuándo', () => {
    const diaria = aMano(escrito('Regar las plantas cada día'), { clase: 'tarea' });
    expect(diaria.repeticion).not.toBeNull();
    expect(aMano(diaria, { fecha: '' }).repeticion).toBeNull();
  });
});

describe('lo ya guardado', () => {
  it('se escribe como estaba, y cambiar una cosa no mueve las demás', async () => {
    const apunte = await guardado({
      ...CITA,
      horaFin: '18:00',
      personas: ['Marta', 'Julián'],
      aviso: null,
    });
    const valores = formularioDe(apunte, '2026-12-30');
    expect(valores).toMatchObject({ personas: 'Marta, Julián', hora: '17:00', horaFin: '18:00' });
    expect(aMano(valores, { hora: '9:00' })).toMatchObject({ horaFin: '10:00', aviso: null });
    expect(borradorDe(valores)).toMatchObject({ titulo: 'Café con Marta', fechaFin: null });
  });

  it('de lo que se repite, sale la vez que se está cambiando', async () => {
    const apunte = await guardado({ ...CITA, repeticion: { ...CADA_SEMANA, dias: [3] } });
    expect(formularioDe(apunte, '2027-01-06').fecha).toBe('2027-01-06');
  });

  it('de diez a dos no se piensa como dos días; de viernes a domingo, sí', async () => {
    const vigilia = await guardado({ ...CITA, hora: '22:00', horaFin: '02:00' });
    expect(formularioDe(vigilia, '2026-12-30').fechaFin).toBe('');
    const retiro = await guardado({ ...CITA, hora: null, fechaFin: '2027-01-01' });
    expect(formularioDe(retiro, '2026-12-30').fechaFin).toBe('2027-01-01');
  });

  it('sin saber cuándo acaba, no se le inventa', async () => {
    const valores = formularioDe(await guardado(CITA), '2026-12-30');
    expect(aMano(valores, { hora: '9:00' }).horaFin).toBe('');
  });

  it('una tarea sin día sigue sin él', async () => {
    expect(formularioDe(await guardado(TAREA), '')).toMatchObject({ fecha: '', fechaFin: '' });
  });
});

describe('al guardar', () => {
  it('una hora que no se entiende se dice, no se calla', () => {
    const mala = aMano(CITA_NUEVA, { titulo: 'Café', hora: '25:00' });
    expect(() => borradorDe(mala)).toThrow(
      expect.objectContaining({ claveMensaje: 'agenda.errores.hora' }),
    );
  });

  it.each([
    'Vigilia los viernes a las 12 de la noche',
    'Vigilia cada sábado a medianoche',
    'Ensayo cada martes y jueves a las 7',
    'Cierre el último día de cada mes',
    'Cena el último viernes de cada mes',
  ])('«%s» queda en el día que se enseñó', (frase) => {
    const valores = escrito(frase);
    expect(prepararApunte(borradorDe(valores)).fecha).toBe(valores.fecha);
  });

  it('lo vacío se guarda como que no lo hay', () => {
    expect(borradorDe(TAREA_NUEVA)).toMatchObject({ fecha: null, hora: null, horaFin: null });
  });
});

describe('cada cuánto', () => {
  it.each(FORMAS)('«%s» se reconoce al volver a abrirlo', (forma) => {
    expect(formaDe(repeticionDe(forma, HOY))).toBe(forma);
  });

  it('lo que no se ofrece se queda como está', () => {
    expect(formaDe({ ...CADA_SEMANA, intervalo: 3 })).toBeNull();
    expect(formaDe({ ...CADA_SEMANA, cada: 'mes', intervalo: 3 })).toBeNull();
  });
});

it('la clave de un formulario dice qué vez es, y una suelta no', () => {
  const cual = { id: 'a1', dia: '2027-01-06' };
  expect(leerClaveDeFormulario(claveDeFormulario(cual))).toEqual(cual);
  expect(leerClaveDeFormulario(claveDeFormulario({ id: 'a1', dia: '' }))).toEqual({
    id: 'a1',
    dia: '',
  });
  expect(leerClaveDeFormulario('a1')).toBeNull();
});
