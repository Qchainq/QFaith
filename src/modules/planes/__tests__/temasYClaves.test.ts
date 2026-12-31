// De qué va cada plan escrito, y qué se abre con cada clave.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

import { claveDeAjustes, claveDelGrupo, inscripcionDeAjustes, leerClave } from '../models/clave';
import type { Plan } from '../models/plan';
import { numeroDePlan, PLANES_DE_CADA_TEMA, planesPorTema } from '../models/temas';

/** El que sale de su número y del idioma, como lo hace la base. */
const idDe = (numero: number, idioma = 1): string =>
  `91a00000-0000-4000-8000-${String(numero * 10_000 + idioma).padStart(12, '0')}`;

const plan = (id: string, titulo = id): Plan => ({
  id,
  autor: 'qfaith',
  titulo,
  descripcion: '',
  idioma: 'es',
  dias: 7,
  esDePago: false,
});

const CARGA = readFileSync(
  join(__dirname, '../../../../supabase/planes/cargar-planes.sql'),
  'utf8',
);
const PUBLICADOS = (
  JSON.parse(CARGA.split('$planes$')[1] ?? '[]') as readonly { readonly numero: number }[]
).map(({ numero }) => numero);

describe('los temas', () => {
  it('cada plan publicado tiene el suyo, y solo uno', () => {
    const conTema = Object.values(PLANES_DE_CADA_TEMA).flat();
    expect(PUBLICADOS.length).toBeGreaterThan(0);
    expect([...conTema].sort((a, b) => a - b)).toEqual([...PUBLICADOS].sort((a, b) => a - b));
  });

  it('el número es el mismo en los dos idiomas, y el de otro sitio no tiene', () => {
    expect(numeroDePlan(idDe(12))).toBe(12);
    expect(numeroDePlan(idDe(12, 2))).toBe(12);
    expect(numeroDePlan('5b0c3a52-7d0e-4a3c-9a55-000000120001')).toBeNull();
    expect(numeroDePlan('plan-1')).toBeNull();
  });

  it('lo primero es para quien empieza, y lo que no se conoce no se pierde: va al final', () => {
    const deLaIglesia = plan('de-la-iglesia');
    const temas = planesPorTema([deLaIglesia, ...PUBLICADOS.map((numero) => plan(idDe(numero)))]);

    expect(temas.map(({ tema }) => tema)).toEqual([
      'empezar',
      'momentos',
      'familia',
      'servir',
      'fechas',
      'otros',
    ]);
    expect(temas[0]?.planes[0]?.id).toBe(idDe(12));
    expect(temas.at(-1)?.planes).toEqual([deLaIglesia]);
    expect(temas.flatMap(({ planes }) => planes)).toHaveLength(PUBLICADOS.length + 1);
  });

  it('de un tema sin planes no se dice nada', () => {
    expect(planesPorTema([plan(idDe(17))]).map(({ tema }) => tema)).toEqual(['fechas']);
    expect(planesPorTema([])).toEqual([]);
  });

  it('todos tienen nombre en los dos idiomas', () => {
    const temas = [...Object.keys(PLANES_DE_CADA_TEMA), 'otros'];
    for (const { planes } of [es, en]) {
      expect(Object.keys(planes.temas).sort()).toEqual([...temas].sort());
    }
  });
});

describe('la clave con que se llega', () => {
  it('dice qué se abre', () => {
    expect(leerClave('nuevo')).toEqual({ que: 'crear' });
    expect(leerClave('i-1')).toEqual({ que: 'plan', inscripcionId: 'i-1' });
    expect(leerClave('i-1:12')).toEqual({ que: 'dia', inscripcionId: 'i-1', numero: 12 });
    expect(leerClave(claveDelGrupo())).toEqual({ que: 'grupo', destino: '' });
    expect(leerClave(claveDelGrupo('l-1:4'))).toEqual({ que: 'grupo', destino: 'l-1:4' });
  });

  it('la de ajustar vuelve al plan del que salió', () => {
    const clave = claveDeAjustes('i-1');
    expect(leerClave(clave)).toEqual({ que: 'ajustar', inscripcionId: 'i-1' });
    expect(inscripcionDeAjustes(clave)).toBe('i-1');
  });
});
