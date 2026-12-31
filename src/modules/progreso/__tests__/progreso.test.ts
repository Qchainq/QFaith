// Contar lo hecho: con los repositorios de cada módulo, que son los que lo apuntan.
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { crearRepositorioMemorial } from '@modules/memorial/repositories/repositorioMemorial';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { crearRepositorioSermones } from '@modules/sermones/repositories/repositorioNotasSermon';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { crearClaveContenido } from '@shared/services/crypto/servicioCriptografia';
import type { DominioCifrado } from '@shared/services/crypto/tipos';
import { fingirHoy } from '@shared/testing/fingirHoy';

import {
  contar,
  desdeCuando,
  diasConAlgo,
  diasDelPeriodo,
  entreDias,
  type CosaHecha,
  type Hecho,
} from '../models/progreso';
import { crearRepositorioProgreso } from '../repositories/repositorioProgreso';

const HOY = '2026-08-15';

describe('los periodos', () => {
  it('la semana son siete días con el de hoy, sin volver a cero ningún día', () => {
    expect(desdeCuando('semana', HOY)).toBe('2026-08-09');
    expect(desdeCuando('mes', HOY)).toBe('2026-07-17');
    expect(desdeCuando('todo', HOY)).toBeNull();
  });

  it('sus días van en orden, con hoy al final', () => {
    const semana = diasDelPeriodo('semana', HOY);
    expect([semana.length, semana[0], semana.at(-1)]).toEqual([7, desdeCuando('semana', HOY), HOY]);
    expect(diasDelPeriodo('mes', HOY)).toHaveLength(30);
  });
});

describe('contar', () => {
  const hecho = (que: CosaHecha, dia: string, hora = '10'): Hecho => ({
    que,
    dia,
    cuando: `${dia}T${hora}:00:00.000Z`,
    de: null,
  });
  const ultimo = hecho('habitos', '2026-08-15', '18');
  const hechos: readonly Hecho[] = [
    hecho('diario', '2026-08-15'),
    hecho('habitos', '2026-08-08'),
    ultimo,
    hecho('habitos', '2026-08-15'),
  ];

  it('entra el primer día y no el de antes', () => {
    const veces = (desde: string | null) =>
      contar(entreDias(hechos, desde, HOY)).map((cuenta) => [cuenta.que, cuenta.veces]);
    expect(veces('2026-08-09')).toEqual([
      ['habitos', 2],
      ['diario', 1],
    ]);
    expect(veces('2026-08-08')[0]).toEqual(['habitos', 3]);
    expect(veces(null)[0]).toEqual(['habitos', 3]);
  });

  it('de cada cosa se enseña la última, también entre las de un mismo día', () => {
    expect(contar(hechos)[0]?.ultimo).toBe(ultimo);
  });

  it('un día con algo cuenta una vez, sean cuantas sean', () => {
    expect([...diasConAlgo(entreDias(hechos, '2026-08-09', HOY))]).toEqual(['2026-08-15']);
    expect(diasConAlgo(hechos).size).toBe(2);
  });

  it('un día que aquí no ha llegado, apuntado en otro huso, espera a que llegue', () => {
    expect(entreDias([hecho('diario', '2026-08-16')], null, HOY)).toEqual([]);
  });

  it('lo que no se ha hecho no se nombra', () => {
    expect(contar([])).toEqual([]);
  });
});

describe('de dónde sale', () => {
  const claveHash = () => new Uint8Array(32).fill(9);

  const de = (dominio: DominioCifrado) => {
    const clave = crearClaveContenido(dominio);
    return () => clave;
  };

  function montar() {
    const { motor, almacen, usuarioId } = crearSincronizacionDePrueba({
      usuarioId: 'usuario-1',
      remoto: crearServidorEnMemoria(),
    });
    const comun = { motor, almacen, usuarioId, claveHash };
    const clavePlanes = de('planes');
    const progreso = crearRepositorioProgreso(almacen);
    return {
      almacen,
      motor,
      habitos: crearRepositorioHabitos({ ...comun, claveHabito: de('habito') }),
      oraciones: crearRepositorioOracion({ ...comun, claveOracion: de('oracion') }),
      memorial: crearRepositorioMemorial({ ...comun, claveMemorial: de('memorial') }),
      planes: crearRepositorioSeguimiento({ ...comun, clavePlanes }),
      diario: crearRepositorioDiario({ ...comun, claveDiario: de('diario') }),
      sermones: crearRepositorioSermones({ ...comun, claveSermon: de('notaSermon') }),
      contado: async (desde: string | null = null) =>
        Object.fromEntries(
          contar(entreDias(await progreso.hechos(desde), desde, '9999')).map(({ que, veces }) => [
            que,
            veces,
          ]),
        ),
      ultimoDe: async (cual: CosaHecha) => {
        const cuenta = contar(await progreso.hechos(null)).find(({ que }) => que === cual);
        if (cuenta === undefined) throw new Error(`no hay ${cual}`);
        return progreso.nombreDe(cuenta.ultimo, {
          usuarioId,
          claveDeDominio: (dominio) => {
            if (dominio !== 'planes') throw new Error('solo se abre lo de los planes');
            return clavePlanes();
          },
        });
      },
    };
  }

  beforeEach(() => fingirHoy('2026-08-15T21:00:00.000Z'));
  afterEach(() => jest.useRealTimers());

  const HABITO = {
    titulo: 'Leer',
    descripcion: '',
    frecuencia: 'daily',
    categoria: null,
  } as const;

  it('de cada módulo, lo que ha quedado hecho', async () => {
    const { habitos, oraciones, memorial, planes, diario, sermones, contado } = montar();

    const { id: habitoId } = await habitos.guardar(HABITO);
    await habitos.marcarCumplido({ habitoId, fecha: '2026-08-14' });
    await habitos.marcarCumplido({ habitoId, fecha: '2026-08-15' });

    const peticion = { titulo: 'Una', detalle: '', personas: [], categoria: null };
    const { id: respondida } = await oraciones.guardar(peticion);
    await oraciones.guardar(peticion);
    await oraciones.cambiarEstado(respondida, 'answered');

    // Se recuerda algo de hace años: lo de hoy es haberlo escrito.
    await memorial.guardar({ titulo: 'Una', relato: 'R', personas: [], ocurrioEl: '1999-01-01' });

    const { id: inscripcionId } = await planes.empezar('plan-1');
    await planes.completarDia({ inscripcionId, numero: 1, totalDias: 2 });
    await planes.reescribirReflexion({ inscripcionId, numero: 2, reflexion: 'A medias' });

    await diario.guardar({
      titulo: 'T',
      cuerpo: 'C',
      tipo: 'general',
      etiquetas: [],
      fecha: '2026-08-15',
    });
    const { id: notaId } = await sermones.guardarNota({
      titulo: '',
      pasajes: [],
      texto: 'N',
      destacados: [],
    });
    const { id: hecha } = await sermones.guardarAccion({ notaId, texto: 'A', fechaLimite: null });
    await sermones.guardarAccion({ notaId, texto: 'B', fechaLimite: null });
    await sermones.alternarHecha(hecha, new Date().toISOString());

    const esperado = {
      habitos: 2,
      lecturas: 1,
      // Las dos que se escribieron. Cuántas veces se ha orado por ellas no lo sabe nadie.
      peticiones: 2,
      oraciones: 1,
      memoriales: 1,
      diario: 1,
      sermones: 1,
      propositos: 1,
    };
    expect(await contado()).toEqual(esperado);
    expect(await contado('2026-08-09')).toEqual(esperado);

    await planes.completarDia({ inscripcionId, numero: 2, totalDias: 2 });
    expect(await contado()).toEqual({ ...esperado, lecturas: 2, planes: 1 });
  });

  it('lo que se borra deja de contar, también con lo que formaba parte de ello', async () => {
    const { motor, habitos, planes, contado } = montar();
    const { id: habitoId } = await habitos.guardar(HABITO);
    await habitos.marcarCumplido({ habitoId, fecha: HOY });
    const { id: inscripcionId } = await planes.empezar('plan-1');
    await planes.completarDia({ inscripcionId, numero: 1, totalDias: 9 });
    expect(await contado()).toEqual({ habitos: 1, lecturas: 1 });

    await habitos.eliminar(habitoId);
    await motor.registrarEliminacionLocal('user_reading_plans', inscripcionId);
    expect(await contado()).toEqual({});
  });

  it('de un plan a medida se dice cuál; de uno del catálogo, que no lleva su nombre, no', async () => {
    const { planes, ultimoDe } = montar();
    const { id: inscripcionId } = await planes.crearPropio(
      planPropioDePrueba({ nombre: 'Judas', lecturas: ['JUD 1'] }),
    );
    await planes.completarDia({ inscripcionId, numero: 1, totalDias: 1 });
    expect(await ultimoDe('lecturas')).toBe('Judas');
    expect(await ultimoDe('planes')).toBe('Judas');

    fingirHoy('2026-08-16T21:00:00.000Z');
    const { id: delCatalogo } = await planes.empezar('plan-1');
    await planes.completarDia({ inscripcionId: delCatalogo, numero: 1, totalDias: 9 });
    expect(await ultimoDe('lecturas')).toBeNull();
  });

  it('el día es el de quien lo hizo, y no el de Londres', async () => {
    const { memorial, contado } = montar();
    // Las diez de la noche del 14 en Bogotá.
    fingirHoy('2026-08-15T03:00:00.000Z');
    await memorial.guardar({ titulo: 'Una', relato: 'R', personas: [] });
    expect(await contado('2026-08-14')).toEqual({ memoriales: 1 });
    expect(await contado('2026-08-15')).toEqual({});
  });

  it('para unos días no se lee lo que no se ha tocado desde entonces', async () => {
    const { almacen, habitos, contado } = montar();
    fingirHoy('2026-07-01T15:00:00.000Z');
    const { id: habitoId } = await habitos.guardar(HABITO);
    await habitos.marcarCumplido({ habitoId, fecha: '2026-07-01' });
    fingirHoy('2026-08-15T21:00:00.000Z');
    await habitos.marcarCumplido({ habitoId, fecha: HOY });

    const listar = jest.spyOn(almacen, 'listar');
    // El hábito no se ha tocado en semanas, y lo de hoy cuenta igual.
    expect(await contado('2026-08-09')).toEqual({ habitos: 1 });
    expect(listar).toHaveBeenCalledWith('habit_logs', { desde: '2026-08-08' });
    expect(await contado()).toEqual({ habitos: 2 });
  });
});
