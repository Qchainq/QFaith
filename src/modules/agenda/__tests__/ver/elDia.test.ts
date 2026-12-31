// Un día leído como un día: cuándo salir, qué se junta y dónde queda sitio.
import { claveDe } from '../../models/renglon';
import {
  claveDeChoque,
  elRestoDelDia,
  loQueMasImporta,
  paraApuntarEn,
  verElDia,
} from '../../use-cases/ver/elDia';
import { dondeCon, DOMINGO, enSusDias, LUNES, MARTES, renglon } from '../organizar/deEjemplo';

const cafe = renglon({ titulo: 'Café', hora: '10:00', horaFin: '11:00', traslado: 20 });
const reunion = renglon({ titulo: 'Reunión', hora: '10:30', horaFin: '12:00' });

describe('cuándo salir', () => {
  it('lo que se tarda antes de que empiece', () => {
    const { salidas } = verElDia(LUNES, dondeCon([cafe, reunion]));
    expect([...salidas]).toEqual([[claveDe(cafe), '09:40']]);
  });

  it('cuando ya ha empezado, no se dice', () => {
    expect(verElDia(LUNES, dondeCon([cafe], { ahora: 9 * 60 + 50 })).salidas.size).toBe(1);
    expect(verElDia(LUNES, dondeCon([cafe], { ahora: 10 * 60 })).salidas.size).toBe(0);
  });

  it('si se acaba de estar en el mismo sitio, tampoco', () => {
    const culto = renglon({ hora: '09:00', horaFin: '09:45', lugar: 'Salón 2' });
    const aqui = { ...cafe, lugar: 'salón 2' };
    expect(verElDia(LUNES, dondeCon([culto, aqui])).salidas.size).toBe(0);
    // De la mañana a la tarde se ha podido ir a casa.
    const deTarde = { ...aqui, hora: '18:00', horaFin: '19:00' };
    expect(verElDia(LUNES, dondeCon([culto, deTarde])).salidas.get(claveDe(deTarde))).toBe('17:40');
  });
});

describe('lo que se junta', () => {
  it('se dice, y lo que se sabe que está bien así, no', () => {
    const donde = dondeCon([cafe, reunion]);
    const [choque] = verElDia(LUNES, donde).choques;
    expect(choque).toMatchObject({ clase: 'encima', minutos: 30 });
    expect(verElDia(LUNES, donde, [choque ? claveDeChoque(choque) : '']).choques).toEqual([]);
  });

  it('de lo que ya acabó, no', () => {
    expect(verElDia(LUNES, dondeCon([cafe, reunion], { ahora: 11 * 60 })).choques).toEqual([]);
  });
});

describe('los huecos', () => {
  const horario = { jornadas: Array(7).fill({ desde: '09:00', hasta: '18:00' }) };

  it('los que quedan dentro de su horario, contando el camino', () => {
    const { huecos } = verElDia(LUNES, dondeCon([cafe, reunion], horario));
    expect(huecos).toEqual([
      { dia: LUNES, hora: '09:00', horaFin: '09:30' },
      { dia: LUNES, hora: '12:00', horaFin: '18:00' },
    ]);
  });

  it('un día libre entero no los enseña, ni uno que ya pasó', () => {
    expect(verElDia(MARTES, dondeCon([cafe], horario)).huecos).toEqual([]);
    const pasado = dondeCon([cafe], { ...horario, hoy: DOMINGO });
    expect(verElDia(LUNES, pasado)).toEqual({ salidas: new Map(), choques: [], huecos: [] });
  });

  it('hoy, desde ahora', () => {
    const { huecos } = verElDia(LUNES, dondeCon([cafe], { ...horario, ahora: 13 * 60 + 5 }));
    expect(huecos).toEqual([{ dia: LUNES, hora: '13:15', horaFin: '18:00' }]);
  });

  it('en uno largo se apunta una hora; en uno corto, lo que tiene', () => {
    const largo = { dia: LUNES, hora: '12:00', horaFin: '18:00' };
    expect(paraApuntarEn(largo).horaFin).toBe('13:00');
    expect(paraApuntarEn({ ...largo, horaFin: '12:45' }).horaFin).toBe('12:45');
  });
});

describe('lo que más importa', () => {
  const llamar = renglon({ de: 'tarea', hecho: false });
  const dias = enSusDias(cafe, llamar);

  it('por el orden en que se eligió, y sin lo que ya no está', () => {
    const claves = [claveDe(llamar), 'tarea:otra:2027-01-04', claveDe(cafe)];
    expect(loQueMasImporta(dias, LUNES, claves)).toEqual([llamar, cafe]);
  });

  it('lo que no tiene hora no se repite debajo; lo que la tiene sigue en su sitio', () => {
    expect(elRestoDelDia([cafe, llamar], [llamar, cafe])).toEqual([cafe]);
  });
});
