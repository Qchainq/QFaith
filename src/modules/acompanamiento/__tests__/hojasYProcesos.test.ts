// Los bordes de lo que se enseña y de lo que se apunta de un proceso.
import { aBytes } from '@shared/services/crypto/codificacion';
import { TOPE_DE_UNA_HOJA } from '@shared/services/supabase/repositorioAcompanamiento';

import { esquemaHojaDeQuienAcompana, esquemaHojaDeQuienEsAcompanado } from '../models/hojas';
import { esquemaMio, type ContenidoMio } from '../models/registros';
import { hojaDeQuienEsAcompanado, sellarHoja } from '../use-cases/hojas';
import {
  anadirObjetivo,
  anadirTemas,
  cambiarEtapa,
  corregirInicio,
  empezarProceso,
  marcarTema,
  ponerObjetivo,
  quitarObjetivo,
  quitarTema,
} from '../use-cases/procesos';
import { crearLasDos, HOY, MARTA } from './dosPersonas';

const mioCon = (mas: Partial<ContenidoMio>): ContenidoMio => ({
  ...esquemaMio.parse({ clase: 'mio', acompanamientoId: 'a1', quien: 'Rosa', desde: HOY }),
  ...mas,
});

describe('lo que enseña quien es acompañado', () => {
  const dia = (i: number): string => `2026-${String(1 + (i % 12)).padStart(2, '0')}-01`;
  const LETRAS = '🌿'.repeat(900);

  it('cabe siempre en el servidor, y lo que se queda fuera es lo contado hace más tiempo', () => {
    const { marta } = crearLasDos();
    const avances = Array.from({ length: 60 }, (_, i) => ({
      id: `v${i}`,
      dia: dia(i),
      texto: LETRAS,
      objetivoId: '',
      compartido: true,
    }));
    const respuestas = Array.from({ length: 100 }, (_, i) => ({
      id: `r${i}`,
      objetivoId: `o${i}`,
      vuelta: 1,
      respuesta: 'hablarlo' as const,
      dia: HOY,
      nota: LETRAS.slice(0, 400),
    }));
    const hoja = hojaDeQuienEsAcompanado(mioCon({ avances, respuestas }));
    const { cargaCifrada } = sellarHoja({
      hoja,
      acompanamientoId: 'a1',
      autorId: 'marta',
      publicaBase64: marta.miPar().publicaBase64,
    });
    expect(cargaCifrada.length).toBeLessThanOrEqual(TOPE_DE_UNA_HOJA);
    // Lo contestado es lo último en irse: de eso depende en qué queda cada objetivo.
    expect(hoja.respuestas.length).toBeGreaterThan(0);
    expect(hoja.respuestas.at(-1)?.id).toBe('r99');
    // Y no se quita de más.
    expect(aBytes(JSON.stringify(hoja)).length).toBeGreaterThan(TOPE_DE_UNA_HOJA / 2);
  });

  it('de lo que no comparte no sale ni que existe', () => {
    const avances = [
      { id: 'v1', dia: HOY, texto: 'Solo para mí', objetivoId: '', compartido: false },
      { id: 'v2', dia: HOY, texto: 'Para las dos', objetivoId: '', compartido: true },
    ];
    expect(hojaDeQuienEsAcompanado(mioCon({ avances })).avances).toEqual([
      { id: 'v2', dia: HOY, texto: 'Para las dos', objetivoId: '' },
    ]);
  });
});

describe('leer lo que escribió el teléfono de otra persona', () => {
  it('lo que no se entiende se deja fuera de uno en uno', () => {
    const hoja = esquemaHojaDeQuienAcompana.parse({
      nombre: 'Elisa',
      objetivos: [
        { id: 'o1', texto: 'Leer', estado: 'acordado', vuelta: 2, revisar: null },
        { id: 'o1', texto: 'El mismo, otra vez' },
        { id: 'o2' },
        'cualquier cosa',
        { id: 'o3', texto: 'Con un estado nuevo', estado: 'deDespues', vuelta: 0 },
      ],
      etapa: 'una que no existe',
      proxima: { dia: 'mañana' },
      encargos: [{ id: 'e1', texto: 'x'.repeat(5000), dia: 'ayer' }],
      palabras: 7,
      fin: { dia: HOY },
    });
    expect(hoja).toMatchObject({
      nombre: 'Elisa',
      objetivos: [
        { id: 'o1', texto: 'Leer', estado: 'acordado', vuelta: 2 },
        { id: 'o3', estado: 'propuesto', vuelta: 1 },
      ],
      etapa: null,
      proxima: null,
      encargos: [{ id: 'e1', dia: null, hecho: false }],
      palabras: null,
      fin: { dia: HOY, palabras: '' },
    });
    expect(hoja.encargos?.[0]?.texto).toHaveLength(200);
  });

  it('una lista sin fin no llena la pantalla', () => {
    const avances = Array.from({ length: 5000 }, (_, i) => ({
      id: `v${i}`,
      dia: HOY,
      texto: 'Uno más',
      objetivoId: '',
    }));
    const hoja = esquemaHojaDeQuienEsAcompanado.parse({ avances, propuestos: null });
    expect(hoja.avances).toHaveLength(200);
    expect(hoja).toMatchObject({ nombre: '', propuestos: [], hechos: [], hablar: null });
  });
});

describe('un proceso', () => {
  const INICIO = '2026-12-10';
  async function empezado() {
    const { registros, lo } = crearLasDos().elisa.telefono();
    const id = await empezarProceso(registros, {
      personaId: MARTA,
      inicio: INICIO,
      puntoDePartida: '',
      etapa: 'primerContacto',
    });
    const proceso = async () => {
      const { proceso: elSuyo } = await lo();
      if (elSuyo === null) throw new Error('No hay ningún proceso');
      return elSuyo;
    };
    return {
      registros,
      id,
      proceso,
      pasos: async () => (await proceso()).pasos.map(({ dia, etapa }) => [dia, etapa]),
      empezoEl: (inicio: string) =>
        corregirInicio(registros, id, { inicio, puntoDePartida: '', marca: null }),
    };
  }

  it('aunque el reloj vaya para atrás, está en la última etapa que se dijo', async () => {
    const { registros, id, pasos } = await empezado();
    await cambiarEtapa(registros, id, { etapa: 'integracion', dia: '2026-12-20' });
    await cambiarEtapa(registros, id, { etapa: 'fundamentos', dia: '2026-12-19' });
    expect(await pasos()).toEqual([
      [INICIO, 'primerContacto'],
      ['2026-12-20', 'fundamentos'],
    ]);
    // Volver el mismo día a donde estaba es no haberse movido.
    await cambiarEtapa(registros, id, { etapa: 'primerContacto', dia: '2026-12-20' });
    expect(await pasos()).toEqual([[INICIO, 'primerContacto']]);
  });

  it('la primera etapa se mueve con el inicio, si no adelanta a la siguiente', async () => {
    const { registros, id, pasos, empezoEl } = await empezado();
    await empezoEl('2026-12-01');
    expect(await pasos()).toEqual([['2026-12-01', 'primerContacto']]);
    await cambiarEtapa(registros, id, { etapa: 'integracion', dia: '2026-12-20' });
    await empezoEl('2026-12-20');
    expect(await pasos()).toEqual([
      ['2026-12-01', 'primerContacto'],
      ['2026-12-20', 'integracion'],
    ]);
  });

  it('si participa, aquí no se da por acordado lo que ella no ha aceptado', async () => {
    const { registros, id, proceso } = await empezado();
    const escrito = { texto: ' Leer Marcos ', revisar: HOY, acordado: true };
    await anadirObjetivo(registros, id, escrito, HOY, true);
    const objetivo = async () => (await proceso()).objetivos[0]!;
    const poner = async (
      estado: Parameters<typeof ponerObjetivo>[3]['estado'],
      participa: boolean,
      hoy = HOY,
    ) => ponerObjetivo(registros, id, (await objetivo()).id, { estado, hoy, participa });

    expect(await objetivo()).toMatchObject({ texto: 'Leer Marcos', estado: 'propuesto' });
    await poner('acordado', true);
    expect(await objetivo()).toMatchObject({ estado: 'propuesto', vuelta: 1, acordadoEl: null });

    // Sin que participe, lo dice quien acompaña. Y al lograrlo ya no hay que mirarlo.
    await poner('acordado', false);
    await poner('logrado', true, '2026-12-30');
    expect(await objetivo()).toMatchObject({
      estado: 'logrado',
      acordadoEl: HOY,
      logradoEl: '2026-12-30',
      revisar: null,
    });
    // Se marcó sin querer: lo que ya se había aceptado vuelve a estar como estaba.
    await poner('acordado', true, '2026-12-31');
    expect(await objetivo()).toMatchObject({
      estado: 'acordado',
      acordadoEl: HOY,
      logradoEl: null,
      vuelta: 1,
    });
    await poner('dejado', true);
    expect(await objetivo()).toMatchObject({ estado: 'dejado', logradoEl: null });
    // Retomarlo es preguntarlo otra vez.
    await poner('propuesto', true);
    expect(await objetivo()).toMatchObject({ estado: 'propuesto', acordadoEl: null, vuelta: 2 });

    // Uno que ya no está no se cambia ni vuelve.
    const { id: quitado } = await objetivo();
    await quitarObjetivo(registros, id, quitado);
    await ponerObjetivo(registros, id, quitado, { estado: 'logrado', hoy: HOY, participa: false });
    expect((await proceso()).objetivos).toEqual([]);
  });

  it('un tema que ya está no se repite, y uno ya hablado vuelve a estar por hablar', async () => {
    const { registros, id, proceso } = await empezado();
    await anadirTemas(registros, id, ['El perdón', ' el PERDÓN ', '  ', 'La oración'], HOY);
    const temas = async () => (await proceso()).temas.map(({ texto, hasta }) => [texto, hasta]);
    expect(await temas()).toEqual([
      ['El perdón', null],
      ['La oración', null],
    ]);
    await marcarTema(registros, id, (await proceso()).temas[0]!.id, HOY);
    expect((await temas())[0]).toEqual(['El perdón', HOY]);
    await anadirTemas(registros, id, ['el perdón'], '2026-12-30');
    expect((await temas())[0]).toEqual(['El perdón', null]);
    await quitarTema(registros, id, (await proceso()).temas[1]!.id);
    expect(await temas()).toEqual([['El perdón', null]]);
  });
});
