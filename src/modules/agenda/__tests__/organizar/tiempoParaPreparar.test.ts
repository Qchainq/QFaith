// El tiempo apartado para una predicación: cómo está, a dónde podría ir un rato y qué se guarda.
import { LARGO_DEL_TITULO, type Apunte } from '../../models/apunte';
import { ratoParaPreparar } from '../../use-cases/organizar/gestionOrganizar';
import {
  dondePodriaIr,
  paraApartar,
  tiempoApartado,
} from '../../use-cases/organizar/prepararPredicacion';
import {
  apunte,
  DOMINGO,
  dondeCon,
  JUEVES,
  LUNES,
  MARTES,
  MIERCOLES,
  renglon,
  SABADO,
  VIERNES,
} from './deEjemplo';

const rato = (fecha: string, de: Partial<Apunte> = {}): Apunte =>
  apunte({
    clase: 'cita',
    fecha,
    hora: '10:00',
    horaFin: '11:00',
    bloque: 'preparacion',
    preparaA: 'p1',
    ...de,
  });
const MIERCOLES_A_LAS_10_Y_MEDIA = { hoy: MIERCOLES, ahora: 10 * 60 + 30 };
const LA_DEL_DOMINGO = { id: 'p1', fecha: DOMINGO };

describe('cómo está el tiempo apartado', () => {
  it('suma lo que sirve, y sabe cuál es el próximo y lo que ya se tuvo', () => {
    const elMartes = rato(MARTES);
    const elMiercoles = rato(MIERCOLES);
    const elViernes = rato(VIERNES, { horaFin: '11:30' });
    const otra = rato(JUEVES, { preparaA: 'p2' });
    const suya = { titulo: 'No es un rato', preparaA: 'p1' };
    expect(
      tiempoApartado(
        [elViernes, otra, elMiercoles, elMartes, apunte(suya)],
        LA_DEL_DOMINGO,
        MIERCOLES_A_LAS_10_Y_MEDIA,
      ),
    ).toEqual({ porVenir: [elMiercoles, elViernes], fuera: [], minutos: 210, tenidos: 60 });
  });

  it('si se adelanta, los que caen ese día o después ya no cuentan', () => {
    const elMiercoles = rato(MIERCOLES);
    const [elViernes, elSabado] = [rato(VIERNES), rato(SABADO)];
    const visto = tiempoApartado(
      [elMiercoles, elViernes, elSabado],
      { id: 'p1', fecha: VIERNES },
      MIERCOLES_A_LAS_10_Y_MEDIA,
    );
    expect(visto).toMatchObject({ porVenir: [elMiercoles], fuera: [elViernes, elSabado] });
    expect(visto.minutos).toBe(60);
  });

  it('sin día no sirve ninguno de los que faltan, y los que se tuvieron se tuvieron', () => {
    const visto = tiempoApartado(
      [rato(MARTES), rato(JUEVES)],
      { id: 'p1', fecha: null },
      MIERCOLES_A_LAS_10_Y_MEDIA,
    );
    expect(visto).toMatchObject({ porVenir: [], minutos: 60, tenidos: 60 });
    expect(visto.fuera).toHaveLength(1);
  });

  it('de uno que se repite se mira su próxima vez', () => {
    const cadaDia = rato(LUNES, {
      repeticion: { cada: 'dia', intervalo: 2, dias: [], orden: null, hasta: null },
    });
    const visto = tiempoApartado([cadaDia], LA_DEL_DOMINGO, MIERCOLES_A_LAS_10_Y_MEDIA);
    expect(visto.porVenir.map(({ fecha }) => fecha)).toEqual([MIERCOLES]);
  });
});

describe('a dónde podría ir un rato', () => {
  const jornadas = Array.from({ length: 7 }, () => ({ desde: '09:00', hasta: '12:00' }));
  it('a las horas libres de cada día, sin pisar lo que hay ni los otros que se apartan', () => {
    const donde = dondeCon(
      [renglon({ dia: MARTES, hora: '09:00', horaFin: '10:30' }), renglon({ dia: MIERCOLES })],
      { jornadas, hoy: MARTES, ahora: 0 },
    );
    const sitios = dondePodriaIr(donde, {
      fecha: VIERNES,
      minutos: 60,
      otros: [
        { dia: MIERCOLES, hora: '10:00', horaFin: '11:00' },
        { dia: JUEVES, hora: '09:00', horaFin: '12:00' },
      ],
    });
    expect([...sitios]).toEqual([
      [MARTES, ['10:30', '11:00']],
      // El jueves entero ya es de otro rato: no sale.
      [MIERCOLES, ['09:00', '11:00']],
    ]);
  });
});

describe('lo que se guarda', () => {
  const huecos = [
    { dia: MARTES, hora: '09:00', horaFin: '10:00' },
    { dia: JUEVES, hora: '09:00', horaFin: '10:00' },
  ];
  const suya = { predicacionId: 'p1', titulo: 'Preparar «El buen pastor»' };

  it('uno por hueco, y cada uno con su clave: repetirlo no los repite', () => {
    const todos = paraApartar(huecos, suya);
    expect(todos.map(({ borrador }) => borrador)).toEqual(
      huecos.map((hueco) => ratoParaPreparar(hueco, suya)),
    );
    expect(new Set(todos.map(({ clave }) => clave)).size).toBe(2);
  });

  it('los que ya no servían se mueven, con lo que llevaran puesto, y para el resto se hacen nuevos', () => {
    const suelto = rato(SABADO, { notas: 'Llevar el comentario', lugar: 'Biblioteca', aviso: 30 });
    const [movido, nuevo] = paraApartar(huecos, suya, [suelto]);
    expect(movido?.borrador).toMatchObject({
      id: suelto.id,
      fecha: MARTES,
      hora: '09:00',
      horaFin: '10:00',
      notas: 'Llevar el comentario',
      lugar: 'Biblioteca',
      aviso: 30,
      preparaA: 'p1',
    });
    expect(nuevo?.borrador.id).toBeUndefined();
  });

  it('uno que se repite no se mueve entero por una de sus veces', () => {
    const cadaSemana = rato(SABADO, {
      repeticion: { cada: 'semana', intervalo: 1, dias: [6], orden: null, hasta: null },
    });
    expect(paraApartar(huecos, suya, [cadaSemana]).every(({ borrador }) => !borrador.id)).toBe(
      true,
    );
  });

  it('con el título más largo que hay, también cabe', () => {
    const [uno] = paraApartar(huecos, { ...suya, titulo: 'a'.repeat(LARGO_DEL_TITULO + 11) });
    expect(uno?.borrador.titulo).toHaveLength(LARGO_DEL_TITULO);
  });
});
