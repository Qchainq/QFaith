// Qué se le propone a cada quien mientras no elija, y qué pasa con lo que eligió.
import { PASOS_DEL_CAMINO } from '@modules/agenda/models/organizacion';

import { CREABLES, creablesAMano } from '../models/creables';
import { MODULOS, modulosQueHay, type Modulo } from '../models/modulos';
import {
  accesosDe,
  alternarAcceso,
  alternarPaso,
  alternarRapido,
  experienciaDe,
  pasosDe,
  rapidosDe,
  type LoQueUsa,
} from '../use-cases/experienciaDe';

const usa = (mas: Partial<LoQueUsa> = {}): LoQueUsa => ({
  personas: 0,
  predicaciones: 0,
  leAcompanan: false,
  finanzas: false,
  ...mas,
});

describe('la experiencia', () => {
  it.each([
    ['quien empieza', {}, 'espiritual'],
    ['quien acompaña a una persona', { personas: 1 }, 'discipulado'],
    ['quien acompaña a dos', { personas: 2 }, 'discipulado'],
    ['quien es acompañado', { leAcompanan: true }, 'discipulado'],
    ['quien acompaña a tres', { personas: 3 }, 'liderazgo'],
    ['quien prepara una predicación', { predicaciones: 1 }, 'liderazgo'],
    ['quien predica y es acompañado', { predicaciones: 1, leAcompanan: true }, 'liderazgo'],
  ] as const)('%s', (_, hace, experiencia) => {
    expect(experienciaDe(null, usa(hace))).toBe(experiencia);
  });

  it('la que eligió manda sobre lo que haga', () => {
    expect(experienciaDe('espiritual', usa({ personas: 40, predicaciones: 9 }))).toBe('espiritual');
  });
});

describe('los accesos', () => {
  const de = (
    experiencia: 'espiritual' | 'discipulado' | 'liderazgo',
    elegidos: readonly string[] | null = null,
    hace: Partial<LoQueUsa> = {},
    hay: readonly Modulo[] = MODULOS,
  ) => accesosDe({ experiencia, elegidos, hay, usa: usa(hace) });

  it('sin elegir, cuatro de su experiencia', () => {
    expect(de('espiritual')).toEqual(['diario', 'planes', 'habitos', 'memorial']);
    expect(de('discipulado')).toEqual(['personas', 'planes', 'diario', 'iglesia']);
    expect(de('liderazgo')).toEqual(['personas', 'predicaciones', 'iglesia', 'diario']);
  });

  it('quien es acompañado y no acompaña a nadie entra por su proceso', () => {
    expect(de('discipulado', null, { leAcompanan: true })[0]).toBe('miProceso');
    expect(de('discipulado', null, { leAcompanan: true, personas: 1 })[0]).toBe('personas');
    expect(de('liderazgo', null, { leAcompanan: true })[0]).toBe('personas');
  });

  it('quien lleva aquí sus cuentas las tiene a mano, y lo suyo va delante', () => {
    const lleva = { finanzas: true };
    expect(de('espiritual', null, lleva)).toEqual(['diario', 'planes', 'habitos', 'finanzas']);
    expect(de('liderazgo', null, lleva)).toEqual([
      'personas',
      'predicaciones',
      'iglesia',
      'finanzas',
    ]);
    // Si eligió otros, no se le cuelan.
    expect(de('espiritual', ['metas', 'diario'], lleva)).toEqual(['metas', 'diario']);
  });

  it('los que eligió, en su orden, y tantos como eligió', () => {
    expect(de('liderazgo', ['sermones', 'metas'])).toEqual(['sermones', 'metas']);
  });

  it('el que hoy no se puede abrir deja su sitio a uno propuesto', () => {
    const hay = modulosQueHay({ acompanante: false, leAcompanan: false });
    expect(de('espiritual', ['ia', 'metas', 'miProceso', 'diario'], {}, hay)).toEqual([
      'metas',
      'diario',
      'planes',
      'habitos',
    ]);
  });

  it('lo que no se conoce, lo repetido y lo que ya está en la barra no se cuela', () => {
    expect(de('espiritual', ['dinero', 'biblia', 'metas', 'metas'])).toEqual([
      'metas',
      'diario',
      'planes',
      'habitos',
    ]);
  });

  it('si no quedara ninguno, los propuestos', () => {
    expect(de('espiritual', [])).toHaveLength(4);
  });

  it('se ponen y se quitan, cuatro como mucho y uno como poco', () => {
    expect(alternarAcceso(['diario'], 'metas')).toEqual(['diario', 'metas']);
    expect(alternarAcceso(['diario', 'metas'], 'diario')).toEqual(['metas']);
    expect(alternarAcceso(['diario'], 'diario')).toEqual(['diario']);
    const llenos = ['diario', 'metas', 'planes', 'iglesia'] as const;
    expect(alternarAcceso(llenos, 'sermones')).toBe(llenos);
    expect(alternarAcceso(llenos, 'planes')).toEqual(['diario', 'metas', 'iglesia']);
  });
});

describe('lo que se apunta de un toque', () => {
  const lleva = { finanzas: true };
  const noLleva = { finanzas: false };

  it('lo del dinero, en cuanto lleva aquí sus cuentas; antes, nada', () => {
    expect(rapidosDe(null, lleva)).toEqual(['gasto', 'ingreso']);
    expect(rapidosDe(null, noLleva)).toEqual([]);
  });

  it('lo que eligió, en su orden, aunque no sea nada', () => {
    expect(rapidosDe(['peticion', 'gasto', 'agenda'], lleva)).toEqual([
      'peticion',
      'gasto',
      'agenda',
    ]);
    expect(rapidosDe([], lleva)).toEqual([]);
  });

  it('sin cuentas, lo del dinero no sale aunque lo tuviera puesto', () => {
    expect(rapidosDe(['gasto', 'diario'], noLleva)).toEqual(['diario']);
    expect(creablesAMano(false)).not.toContain('gasto');
    expect(creablesAMano(false)).not.toContain('ingreso');
    expect(creablesAMano(true)).toEqual(CREABLES);
  });

  it('lo que no se conoce y lo repetido no se cuela', () => {
    expect(rapidosDe(['viaje', 'gasto', 'gasto'], lleva)).toEqual(['gasto']);
  });

  it('se ponen y se quitan, cuatro como mucho, y se puede quedar sin ninguno', () => {
    expect(alternarRapido(['gasto'], 'diario')).toEqual(['gasto', 'diario']);
    expect(alternarRapido(['gasto'], 'gasto')).toEqual([]);
    const llenos = ['gasto', 'ingreso', 'agenda', 'diario'] as const;
    expect(alternarRapido(llenos, 'meta')).toBe(llenos);
  });
});

describe('los pasos del camino', () => {
  it('sin elegir, de todo; si no, los suyos', () => {
    expect(pasosDe(null)).toEqual([...PASOS_DEL_CAMINO]);
    expect(pasosDe(['ora'])).toEqual(['ora']);
  });

  it('se ponen en el orden en que se recorren, y el último no se quita', () => {
    expect(alternarPaso(['ora', 'reflexiona'], 'lee')).toEqual(['lee', 'ora', 'reflexiona']);
    expect(alternarPaso(['lee', 'ora'], 'lee')).toEqual(['ora']);
    expect(alternarPaso(['ora'], 'ora')).toEqual(['ora']);
  });
});
