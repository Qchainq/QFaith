// La lista, repartida por dónde va cada una.
import { procesoDe, registro } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import type { Etapa } from '@modules/acompanamiento/models/etapas';
import type { Cierre, RegistroDeAcompanamiento } from '@modules/acompanamiento/models/registros';
import { reunirAcompanamientos } from '@modules/acompanamiento/use-cases/reunir';

import type { EnLaLista } from '../use-cases/loQueViene';
import { porDondeVan } from '../use-cases/porEtapa';
import { persona } from './deEjemplo';

const una = (nombre: string, pronto = false): EnLaLista => ({
  persona: persona(nombre),
  dice: null,
  pronto,
});
const CIERRE: Cierre = {
  dia: '2026-12-01',
  motivo: 'caminaPorSuCuenta',
  balance: '',
  palabras: '',
};
const en = (quien: string, etapa: Etapa | null, numero = 1) =>
  registro(procesoDe(quien, { numero, pasos: [{ etapa, dia: '2026-11-01' }] }));
const terminado = (quien: string, numero = 1) =>
  registro(procesoDe(quien, { numero, cierre: CIERRE }));

const ver = (personas: readonly EnLaLista[], registros: readonly RegistroDeAcompanamiento[]) => {
  const { hayProcesos, todas, grupos, terminados } = porDondeVan(
    personas,
    reunirAcompanamientos(registros),
  );
  return {
    hayProcesos,
    todas: todas.map(({ persona: { nombre } }) => nombre),
    grupos: grupos.map(({ lugar, personas: suyas }) => [
      lugar,
      ...suyas.map(({ persona: { nombre } }) => nombre),
    ]),
    terminados: terminados.map(({ persona: { nombre }, motivo }) => [nombre, motivo]),
  };
};

it('por el orden del camino, sin las que no tienen a nadie, y al final quien no dice etapa', () => {
  expect(
    ver(
      [una('Ana'), una('Luz'), una('Teo'), una('Rosa'), una('Zoe')],
      [en('Ana', 'servicio'), en('Luz', null), en('Teo', 'primerContacto'), en('Zoe', 'servicio')],
    ),
  ).toEqual({
    hayProcesos: true,
    todas: ['Ana', 'Luz', 'Teo', 'Rosa', 'Zoe'],
    grupos: [
      ['primerContacto', 'Teo'],
      ['servicio', 'Ana', 'Zoe'],
      ['sinEtapa', 'Luz'],
      ['sinProceso', 'Rosa'],
    ],
    terminados: [],
  });
});

it('sin ningún proceso no hay nada que repartir', () => {
  expect(ver([una('Ana')], [])).toMatchObject({ hayProcesos: false, todas: ['Ana'] });
});

it('quien terminó va aparte; si hay algo con ella esta semana, también arriba', () => {
  expect(
    ver([una('Zoe'), una('Ana', true), una('Luz')], [terminado('Zoe'), terminado('Ana')]),
  ).toEqual({
    hayProcesos: true,
    todas: ['Ana', 'Luz'],
    grupos: [['sinProceso', 'Luz']],
    terminados: [
      ['Ana', 'caminaPorSuCuenta'],
      ['Zoe', 'caminaPorSuCuenta'],
    ],
  });
});

it('quien terminó uno y empezó otro está donde va el de ahora', () => {
  const van = ver([una('Ana')], [terminado('Ana'), en('Ana', 'multiplicacion', 2)]);
  expect(van.terminados).toEqual([]);
  expect(van.grupos).toEqual([['multiplicacion', 'Ana']]);
});
