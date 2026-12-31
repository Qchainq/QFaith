// Lo que se está escribiendo, con lo que ya había: con qué se junta y dónde más cabría.
import { conFrase, formularioNuevo, type FormularioApunte } from '../use-cases/formularioApunte';
import { horaDeSalir, trasladoConocido } from '../use-cases/llegar';
import { enEseHueco, huecosPara, loQueEstorba, minutosQueOcupa } from '../use-cases/loQueEstorba';
import {
  apunte,
  DOMINGO,
  dondeCon,
  LUNES,
  MARTES,
  MIERCOLES,
  renglon,
  SABADO,
  VIERNES,
} from './organizar/deEjemplo';

/** Lunes, a las ocho de la mañana. */
const CUANDO = { hoy: LUNES, ahora: 8 * 60 };
const cita = (de: Partial<FormularioApunte> = {}): FormularioApunte => ({
  ...formularioNuevo({ clase: 'cita', fecha: MARTES }),
  titulo: 'Café',
  hora: '10:00',
  horaFin: '11:00',
  ...de,
});
const hay = (...renglones: Parameters<typeof dondeCon>[0] & object) =>
  dondeCon(renglones, { ahora: CUANDO.ahora });
const ENSAYO = renglon({
  id: 'ensayo',
  titulo: 'Ensayo',
  dia: MARTES,
  hora: '10:30',
  horaFin: '11:30',
});

describe('con qué se junta', () => {
  const mirar = (escrito: FormularioApunte, donde = hay(ENSAYO), id?: string) =>
    loQueEstorba(escrito, { donde, conHorario: false, id }).seJunta;

  it('dice con qué y cuánto', () => {
    expect(mirar(cita())).toEqual([
      {
        con: ENSAYO,
        dia: MARTES,
        clase: 'encima',
        minutos: 30,
        quizas: false,
        vieneDe: false,
      },
    ]);
    expect(mirar(cita({ hora: '11:30', horaFin: '12:00' }))).toEqual([]);
    expect(mirar(cita({ fecha: MIERCOLES }))).toEqual([]);
  });

  it('si no da tiempo a llegar, cuánto falta', () => {
    const lejos = cita({ hora: '11:40', horaFin: '12:30', traslado: 30 });
    expect(mirar(lejos)).toMatchObject([{ clase: 'sinLlegar', minutos: 20, vieneDe: true }]);
    // Al mismo sitio no hay que ir.
    const alli = { ...ENSAYO, lugar: 'Salón 2' };
    expect(mirar({ ...lejos, lugar: ' salon 2' }, hay(alli))).toEqual([]);
  });

  it('de lo que no se sabe cuándo acaba, solo puede que coincida', () => {
    const sinFin = { ...ENSAYO, hora: '09:30', horaFin: null };
    expect(mirar(cita(), hay(sinFin))).toMatchObject([{ quizas: true, vieneDe: true }]);
  });

  it('al cambiar lo que ya estaba no choca consigo mismo, ni en otro día de los suyos', () => {
    expect(mirar(cita(), hay(ENSAYO), 'ensayo')).toEqual([]);
    expect(mirar(cita(), hay(ENSAYO), 'otra')).toHaveLength(1);
  });

  it('de lo que dura varios días se miran todos', () => {
    const cena = renglon({ titulo: 'Cena', dia: MIERCOLES, hora: '20:00', horaFin: '22:00' });
    const retiro = cita({ hora: '18:00', fechaFin: VIERNES, horaFin: '12:00' });
    expect(mirar(retiro, hay(ENSAYO, cena))).toMatchObject([{ con: cena, dia: MIERCOLES }]);
    expect(mirar(cita({ fechaFin: VIERNES, hora: '', horaFin: '' }), hay(cena))).toEqual([]);
  });

  it('una noche que empieza ese día y una que venía del anterior', () => {
    const vigilia = renglon({ titulo: 'Vigilia', dia: LUNES, hora: '22:00', horaFin: '02:00' });
    expect(mirar(cita({ hora: '01:00', horaFin: '03:00' }), hay(vigilia))).toMatchObject([
      { con: vigilia, minutos: 60 },
    ]);
  });

  it('no se dice nada de lo que ya pasó, de una hora a medio escribir ni de lo que no ocupa', () => {
    const temprano = renglon({ dia: LUNES, hora: '06:00', horaFin: '07:00' });
    expect(mirar(cita({ fecha: LUNES, hora: '06:00', horaFin: '07:00' }), hay(temprano))).toEqual(
      [],
    );
    expect(mirar(cita({ hora: '10:3' }))).toEqual([]);
    expect(mirar(cita({ hora: '', horaFin: '' }))).toEqual([]);
    // Una tarea con hora y sin decir cuánto lleva es para acordarse.
    const tarea = cita({ clase: 'tarea', horaFin: '' });
    expect(mirar(tarea)).toEqual([]);
    expect(mirar({ ...tarea, lleva: 45 })).toMatchObject([{ minutos: 15 }]);
    expect(mirar({ ...tarea, lleva: 45, encargadaA: 'Marta' })).toEqual([]);
  });
});

describe('fuera de sus horas', () => {
  const horario = {
    jornadas: Array.from({ length: 7 }, (_, i) =>
      i === 5 ? null : { desde: '09:00', hasta: '18:00' },
    ),
    descanso: 7,
  };
  const mirar = (escrito: FormularioApunte, conHorario = true) =>
    loQueEstorba(escrito, { donde: dondeCon([], { ahora: 480, ...horario }), conHorario }).fuera;

  it('se dice cuál de las tres cosas pasa', () => {
    expect(mirar(cita())).toBeNull();
    expect(mirar(cita({ hora: '17:30', horaFin: '18:30' }))).toBe('horas');
    expect(mirar(cita({ hora: '08:30', horaFin: '09:30' }))).toBe('horas');
    expect(mirar(cita({ fecha: DOMINGO }))).toBe('descanso');
    expect(mirar(cita({ fecha: SABADO }))).toBe('sinHoras');
  });

  it('de las horas que se suponen, no; y de lo que es con Dios o con la familia, tampoco', () => {
    expect(mirar(cita({ fecha: DOMINGO }), false)).toBeNull();
    expect(mirar(cita({ fecha: DOMINGO, bloque: 'familia' }))).toBeNull();
    expect(mirar(cita({ hora: '06:30', horaFin: '07:00', bloque: 'oracion' }))).toBeNull();
    expect(mirar(cita({ fecha: DOMINGO, ambito: 'familia' }))).toBeNull();
    expect(mirar(cita({ fecha: DOMINGO, bloque: 'pendientes' }))).toBe('descanso');
  });
});

describe('dónde más cabe', () => {
  it('lo más cerca de donde se quería, uno por día y como mucho tres', () => {
    expect(huecosPara(cita(), { donde: hay(ENSAYO) })).toEqual([
      { dia: MARTES, hora: '09:30', horaFin: '10:30' },
      { dia: MIERCOLES, hora: '10:00', horaFin: '11:00' },
      { dia: '2027-01-07', hora: '10:00', horaFin: '11:00' },
    ]);
  });

  it('no propone donde ya está, y se puede seguir buscando más adelante', () => {
    const huecos = huecosPara(cita(), { donde: hay() });
    expect(huecos.map(({ dia }) => dia)).toEqual([MIERCOLES, '2027-01-07', VIERNES]);
    expect(huecosPara(cita(), { donde: hay() }, SABADO)[0]?.dia).toBe(SABADO);
  });

  it('cuenta con lo que se tarda en llegar, y no con la propia', () => {
    const [primero] = huecosPara(cita({ traslado: 30 }), { donde: hay(ENSAYO) });
    expect(primero).toEqual({ dia: MARTES, hora: '09:00', horaFin: '10:00' });
    expect(huecosPara(cita({ hora: '10:30' }), { donde: hay(ENSAYO), id: 'ensayo' })[0]).toEqual({
      dia: MIERCOLES,
      hora: '10:30',
      horaFin: '11:30',
    });
  });

  it('el tiempo con la familia cabe también en el día de descanso', () => {
    const donde = dondeCon([], { ahora: 480, descanso: 2 });
    expect(huecosPara(cita({ hora: '' }), { donde })[0]?.dia).toBe(MIERCOLES);
    expect(huecosPara(cita({ hora: '', bloque: 'familia' }), { donde })[0]?.dia).toBe(MARTES);
  });

  it('se pone de una vez, y la frase ya no lo mueve', () => {
    const hueco = { dia: VIERNES, hora: '12:00', horaFin: '13:00' };
    const puesto = enEseHueco(cita(), hueco, CUANDO);
    expect(puesto).toMatchObject({ fecha: VIERNES, hora: '12:00', horaFin: '13:00' });
    expect(conFrase(puesto, 'Café mañana a las 5', { idioma: 'es', ...CUANDO })).toMatchObject({
      titulo: 'Café',
      fecha: VIERNES,
      hora: '12:00',
    });
  });

  it('a una tarea se le guarda lo que lleva: si no, no ocuparía su sitio', () => {
    const tarea = cita({ clase: 'tarea', fecha: '', hora: '', horaFin: '' });
    expect(minutosQueOcupa(tarea)).toBe(30);
    const [hueco] = huecosPara(tarea, { donde: hay() });
    expect(enEseHueco(tarea, hueco!, CUANDO)).toMatchObject({
      fecha: LUNES,
      hora: '08:00',
      horaFin: '',
      lleva: 30,
    });
    // Al buscar se puede decir otro rato, y es el que vale.
    const [masLargo] = huecosPara({ ...tarea, lleva: 90 }, { donde: hay() });
    expect(enEseHueco(tarea, masLargo!, CUANDO).lleva).toBe(90);
  });
});

describe('lo que se tarda en llegar', () => {
  const una = (lugar: string, traslado: number | null, fecha: string) =>
    apunte({ clase: 'cita', lugar, traslado, fecha });

  it('se sabe de otra vez, la más reciente', () => {
    const apuntes = [
      una('Salón 2', 20, MARTES),
      una('Salón 2', 45, LUNES),
      una('Salón 2', null, VIERNES),
      una('Hospital', 60, VIERNES),
    ];
    expect(trasladoConocido(' salon 2 ', apuntes)).toBe(20);
    expect(trasladoConocido('Hospital', apuntes)).toBe(60);
    expect(trasladoConocido('Salón', apuntes)).toBeNull();
    expect(trasladoConocido('', [una('', 20, LUNES)])).toBeNull();
  });

  it('a qué hora hay que salir, que puede ser la noche de antes', () => {
    expect(horaDeSalir('10:00', 20)).toEqual({ hora: '09:40', laVispera: false });
    expect(horaDeSalir('00:15', 30)).toEqual({ hora: '23:45', laVispera: true });
    expect(horaDeSalir('', 30)).toBeNull();
  });
});
