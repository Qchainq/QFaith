// Un tope para todo el día junto: ni una línea de más, y sin callar lo que se queda fuera.
import type { Renglon } from '@modules/agenda/models/renglon';
import { persona } from '@modules/personas/__tests__/deEjemplo';
import { predicacion } from '@modules/predicaciones/__tests__/predicacionDePrueba';

import { loQueCabe, type LineaDelDia, type LoQueHayDelDia } from '../use-cases/loQueCabe';

const renglon = (titulo: string): Renglon => ({
  de: 'cita',
  id: titulo,
  dia: '2026-07-15',
  titulo,
  hora: '10:00',
  horaFin: null,
  lugar: '',
  encargadaA: '',
  hecho: null,
  tramo: null,
  deCadaDia: false,
});
const quien = (nombre: string) => ({
  persona: persona(nombre),
  dice: { que: 'escribirle' as const },
});
const NADA: LoQueHayDelDia = {
  hoy: { siguiente: null, importan: [], lista: [], mas: 0 },
  personas: [],
  predica: null,
};
const dichas = (lineas: readonly LineaDelDia[]): readonly string[] =>
  lineas.map((linea) => {
    switch (linea.que) {
      case 'siguiente':
        return linea.siguiente.renglon.titulo;
      case 'renglon':
        return linea.renglon.titulo;
      case 'predica':
        return linea.predicacion.titulo;
      case 'persona':
        return linea.quien.persona.nombre;
    }
  });

const siguiente = { renglon: renglon('Café'), minutos: 30 };
const todo: LoQueHayDelDia = {
  hoy: { siguiente, importan: [], lista: [renglon('Ensayo'), renglon('Cena')], mas: 1 },
  personas: [quien('Luz'), quien('Teo')],
  predica: predicacion({ titulo: 'La viña' }),
};

it('sin nada, ninguna línea', () => {
  expect(loQueCabe(NADA, { caben: 4, antes: 'agenda' })).toEqual({ lineas: [], mas: 0 });
});

it('lo próximo y lo que se predica, antes que lo demás', () => {
  const { lineas, mas } = loQueCabe(todo, { caben: 4, antes: 'agenda' });
  expect(dichas(lineas)).toEqual(['Café', 'La viña', 'Ensayo', 'Cena']);
  // Las dos personas tienen su propio sitio: lo que falta es de la agenda.
  expect(mas).toBe(1);
});

it('a quien acompaña a otros le van antes las personas', () => {
  const { lineas, mas } = loQueCabe({ ...todo, predica: null }, { caben: 3, antes: 'personas' });
  expect(dichas(lineas)).toEqual(['Café', 'Luz', 'Teo']);
  expect(mas).toBe(3);
});

it('si solo falta una se enseña: decir que hay otra ocupa lo mismo', () => {
  const dos = { siguiente, importan: [], lista: [renglon('Ensayo'), renglon('Cena')], mas: 0 };
  const { lineas, mas } = loQueCabe({ ...NADA, hoy: dos }, { caben: 2, antes: 'agenda' });
  expect(dichas(lineas)).toEqual(['Café', 'Ensayo', 'Cena']);
  expect(mas).toBe(0);
});

it('lo que eligió para hoy va marcado como tal, y siempre antes que las personas', () => {
  const hoy = { siguiente: null, importan: [renglon('El recibo')], lista: [], mas: 2 };
  const { lineas } = loQueCabe({ ...todo, hoy, predica: null }, { caben: 2, antes: 'personas' });
  expect(dichas(lineas)).toEqual(['El recibo', 'Luz']);
  expect(lineas[0]).toMatchObject({ que: 'renglon', importa: true });
});
