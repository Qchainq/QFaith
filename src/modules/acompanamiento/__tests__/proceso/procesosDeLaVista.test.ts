// Corregir cómo empezó un camino, y decir en qué queda lo abierto al terminarlo. Con el
// repositorio de verdad.
import { crearAcompanamientosEnMemoria } from '@shared/testing/acompanamientosEnMemoria';

import {
  anadirObjetivo,
  anadirTemas,
  cambiarEtapa,
  cerrarProceso,
  corregirInicio,
  empezarProceso,
} from '../../use-cases/procesos';
import { crearCuenta, HOY, MARTA } from '../dosPersonas';

const { registros, lo } = crearCuenta(crearAcompanamientosEnMemoria(), 'quien-acompana').telefono();

const empezar = async (inicio: string): Promise<string> => {
  const id = await empezarProceso(registros, {
    personaId: `${MARTA}-${inicio}`,
    inicio,
    puntoDePartida: '',
    etapa: 'integracion',
  });
  return id;
};
const pasosDe = async (inicio: string) =>
  (await lo(`${MARTA}-${inicio}`)).proceso?.pasos.map(({ etapa, dia }) => [etapa, dia]);

describe('corregir desde cuándo caminan', () => {
  it('la etapa con la que se empezó se mueve con el día', async () => {
    const id = await empezar('2026-12-29');
    await corregirInicio(registros, id, {
      inicio: '2019-03-01',
      puntoDePartida: '  Llegó con un amigo  ',
      marca: undefined,
    });
    expect(await pasosDe('2026-12-29')).toEqual([['integracion', '2019-03-01']]);
    expect((await lo(`${MARTA}-2026-12-29`)).proceso).toMatchObject({
      inicio: '2019-03-01',
      puntoDePartida: 'Llegó con un amigo',
    });
  });

  it('si quedara detrás de la siguiente, no se mueve: no se sabría cuál fue primero', async () => {
    const id = await empezar('2026-01-10');
    await cambiarEtapa(registros, id, { etapa: 'fundamentos', dia: '2026-02-10' });
    await corregirInicio(registros, id, {
      inicio: '2026-03-10',
      puntoDePartida: '',
      marca: undefined,
    });
    expect(await pasosDe('2026-01-10')).toEqual([
      ['integracion', '2026-01-10'],
      ['fundamentos', '2026-02-10'],
    ]);
  });
});

describe('terminar con cosas abiertas', () => {
  const cierre = { dia: HOY, motivo: 'caminaPorSuCuenta', balance: '', palabras: '' } as const;
  const preparar = async (inicio: string) => {
    const id = await empezar(inicio);
    for (const texto of ['Uno', 'Dos', 'Tres']) {
      const escrito = { texto, revisar: '2027-01-26', acordado: true };
      await anadirObjetivo(registros, id, escrito, HOY, false);
    }
    await anadirTemas(registros, id, ['El perdón'], HOY);
    const deQuien = `${MARTA}-${inicio}`;
    const ids = (await lo(deQuien)).proceso?.objetivos.map((uno) => uno.id) ?? [];
    return { id, ids, como: async () => (await lo(deQuien)).terminados[0] };
  };

  it('sin decir nada, se queda como estaba y no se vuelve a avisar', async () => {
    const { id, como } = await preparar('2026-04-01');
    await cerrarProceso(registros, id, cierre);
    const queda = await como();
    expect(queda?.objetivos.map(({ estado, revisar }) => [estado, revisar])).toEqual([
      ['acordado', null],
      ['acordado', null],
      ['acordado', null],
    ]);
    expect(queda?.temas[0]?.hasta).toBeNull();
  });

  it('lo que se diga queda dicho en el mismo cambio, con el día del cierre', async () => {
    const { id, ids, como } = await preparar('2026-05-01');
    const [uno = '', dos = ''] = ids;
    await cerrarProceso(registros, id, cierre, {
      logrados: [uno],
      dejados: [dos],
      temasHablados: true,
    });
    const queda = await como();
    expect(queda?.objetivos.map(({ estado, logradoEl }) => [estado, logradoEl])).toEqual([
      ['logrado', HOY],
      ['dejado', null],
      ['acordado', null],
    ]);
    expect(queda?.temas[0]?.hasta).toBe(HOY);
  });
});
