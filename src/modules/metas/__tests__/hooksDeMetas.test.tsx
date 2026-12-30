// Lo que verán las pantallas: la semana y las metas con una sola lectura de lo hecho.
import {
  NavigationContext,
  type NavigationProp,
  type ParamListBase,
} from '@react-navigation/native';
import { act, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { CITA } from '@modules/agenda/__tests__/enMemoria';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { paso, predicacion } from '@modules/predicaciones/__tests__/predicacionDePrueba';
import { crearRepositorioPredicaciones } from '@modules/predicaciones/repositories/repositorioPredicaciones';
import { useHechosRecientes, useTuSemana } from '@modules/progreso/hooks/useHechosRecientes';
import { fraseDelIndicador } from '@modules/progreso/use-cases/frasesDeLaSemana';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import {
  useApuntarEnMeta,
  useBuscarMeta,
  useCumplirMeta,
  useEliminarMeta,
  useGuardarMeta,
  useMetas,
  usePausarMeta,
  useQuitarMarca,
  useRetomarMeta,
} from '../hooks/useMetas';
import { formularioDe } from '../models/meta';
import { crearRepositorioMetas, TIPO_META } from '../repositories/repositorioMetas';
import { guardarMeta } from '../use-cases/gestionMetas';
import { frasesDeMeta } from '../use-cases/frases';
import { HOY } from './metaDePrueba';

const AHORA = new Date(`${HOY}T21:00:00.000Z`);
const AYER = '2026-08-14';
let aparato: Aparato;

/** Las acciones, para llamarlas como las llamaría una pantalla. */
let acciones: ReturnType<typeof useAcciones>;
const useAcciones = () => ({
  guardar: useGuardarMeta(),
  apuntar: useApuntarEnMeta(),
  quitarMarca: useQuitarMarca(),
  pausar: usePausarMeta(),
  retomar: useRetomarMeta(),
  cumplir: useCumplirMeta(),
  eliminar: useEliminarMeta(),
  buscar: useBuscarMeta(),
});

/** Una pantalla mínima con todo lo que se dice. */
function Prueba() {
  const { t, i18n } = useTranslation();
  const recientes = useHechosRecientes(AHORA);
  const semana = useTuSemana(recientes, AHORA);
  const { metas, sinCargar } = useMetas(recientes, AHORA);
  acciones = useAcciones();
  if (sinCargar !== null) return <Text>no se ha podido</Text>;
  if (metas === null || semana === null) return <Text>cargando</Text>;
  const decir = (grupo: 'enMarcha' | 'enPausa' | 'cumplidas') =>
    metas[grupo].map((una) => frasesDeMeta(t, i18n.language, una).paraOir).join(' / ');
  return (
    <>
      <Text testID="semana">
        {semana.indicadores.map((uno) => fraseDelIndicador(t, uno)).join(', ')}
      </Text>
      <Text testID="enMarcha">{decir('enMarcha')}</Text>
      <Text testID="enPausa">{decir('enPausa')}</Text>
      <Text testID="cumplidas">{decir('cumplidas')}</Text>
      <Text testID="resumen">{JSON.stringify([metas.vacia, metas.cabeOtra, metas.ilegibles])}</Text>
    </>
  );
}

const alVolver = new Set<() => void>();
let delante = true;
const navegacion = {
  isFocused: () => delante,
  addListener: (_: string, avisar: () => void) => {
    alVolver.add(avisar);
    return () => alVolver.delete(avisar);
  },
} as unknown as NavigationProp<ParamListBase>;

const montar = (pantalla: ReactNode = <Prueba />) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="telefono"
      construir={async () => aparato}
      sincronizarEnSegundoPlano={false}
    >
      <NavigationContext.Provider value={navegacion}>{pantalla}</NavigationContext.Provider>
    </ProveedorSincronizacion>,
  );
const dice = (cual: string): string => String(screen.getByTestId(cual).props.children);
const esperarA = (cual: string, que: string | RegExp) =>
  waitFor(() => expect(dice(cual)).toMatch(que));

const conClave = (dominio: Parameters<typeof claveDeDominio>[0]) => () => claveDeDominio(dominio);
const metas = () => crearRepositorioMetas({ ...aparato, clave: conClave('habito') });
const poner = (cambio: Parameters<typeof formularioDe>[0]) =>
  guardarMeta(metas(), formularioDe(cambio), HOY);

beforeEach(async () => {
  fingirHoy(AHORA.toISOString());
  delante = true;
  alVolver.clear();
  aparato = await (await prepararCuenta())('telefono');
});
afterEach(() => jest.useRealTimers());

it('sin nada hecho ni metas: no hay ningún cero, y se sabe que está vacío', async () => {
  montar();
  await waitFor(() => expect(dice('semana')).toBe(''));
  expect(dice('resumen')).toBe('[true,true,0]');
});

it('una de cada cosa, contadas con lo que hay en cada módulo', async () => {
  const habitos = crearRepositorioHabitos({ ...aparato, claveHabito: conClave('habito') });
  const { id: habitoId } = await habitos.guardar({
    titulo: 'Orar temprano',
    descripcion: '',
    frecuencia: 'daily',
    categoria: null,
  });
  await habitos.marcarCumplido({ habitoId, fecha: HOY });
  await habitos.marcarCumplido({ habitoId, fecha: AYER });
  const planes = crearRepositorioSeguimiento({ ...aparato, clavePlanes: conClave('planes') });
  const { id: inscripcionId } = await planes.crearPropio(planPropioDePrueba());
  await planes.completarDia({ inscripcionId, numero: 1, totalDias: 5 });
  await crearRepositorioAgenda({ ...aparato, claveAgenda: conClave('agenda') }).guardar({
    contenido: {
      ...CITA,
      fecha: AYER,
      hora: '10:00',
      personas: ['Rosa'],
      saltadas: [],
      hechas: [],
    },
    completadaEn: null,
  });

  await poner({ clase: 'leer', cuanto: 4 });
  await poner({
    clase: 'habito',
    cuanto: 2,
    titulo: 'Orar',
    de: { tipo: 'habits', id: habitoId },
  });
  await poner({
    clase: 'plan',
    ventana: 'total',
    cuanto: 5,
    titulo: 'Como se llamaba',
    de: { tipo: 'user_reading_plans', id: inscripcionId },
  });
  await poner({ clase: 'personas', cuanto: 1 });

  const listar = jest.spyOn(aparato.almacen, 'listar');
  montar();
  await esperarA('enMarcha', /Rut y Judas/);

  expect(dice('semana')).toBe('2 hábitos marcados, 1 día de lectura, 1 encuentro');
  // Aquí se pusieron todas en el mismo instante: el orden lo prueba `avance.test.ts`.
  expect(new Set(dice('enMarcha').split(' / '))).toEqual(
    new Set([
      'Leer la Biblia 4 días por semana. 1 de 4 días. En los últimos 7 días',
      'Orar temprano, 2 días por semana. Ya está: 2 de 2 días. En los últimos 7 días',
      'Terminar «Rut y Judas, sin prisa». 1 de 5 lecturas',
      'Acompañar a alguien 1 vez por semana. Ya está: 1 de 1 encuentro. En los últimos 7 días',
    ]),
  );
  // Lo hecho se lee una vez, aunque lo pidan la semana y las metas.
  expect(listar.mock.calls.filter(([tipo]) => tipo === 'journal_entries')).toHaveLength(1);
});

it('sin ninguna de un plan, no se abren los planes', async () => {
  await poner({ clase: 'leer', cuanto: 4 });
  const listar = jest.spyOn(aparato.almacen, 'listar');
  montar();
  await esperarA('enMarcha', /Leer la Biblia/);
  // Los días leídos se leen una vez, para saber cuándo; cuántos van de cada plan, no.
  expect(listar.mock.calls.filter(([tipo]) => tipo === 'reading_progress')).toHaveLength(1);
});

it('marcar un hábito con la pantalla delante mueve su meta; desde otra, al volver', async () => {
  const habitos = crearRepositorioHabitos({ ...aparato, claveHabito: conClave('habito') });
  const { id: habitoId } = await habitos.guardar({
    titulo: 'Orar',
    descripcion: '',
    frecuencia: 'daily',
    categoria: null,
  });
  await poner({ clase: 'habito', cuanto: 5, de: { tipo: 'habits', id: habitoId } });
  montar();
  await esperarA('enMarcha', /5 días por semana\. Cuando quieras empezar/);

  await act(async () => void (await habitos.marcarCumplido({ habitoId, fecha: HOY })));
  await esperarA('enMarcha', /1 de 5 días/);
  expect(dice('semana')).toMatch(/1 hábito/);

  delante = false;
  await act(async () => void (await habitos.marcarCumplido({ habitoId, fecha: AYER })));
  expect(dice('enMarcha')).toMatch(/1 de 5 días/);
  delante = true;
  await act(async () => alVolver.forEach((avisar) => avisar()));
  await esperarA('enMarcha', /2 de 5 días/);
});

it('todo lo que se le puede hacer a una, y se ve sin recargar', async () => {
  montar();
  await esperarA('resumen', 'true,true,0');
  const formulario = formularioDe({
    clase: 'propia',
    titulo: 'Visitar',
    cuanto: 2,
    ventana: 'total',
  });
  await act(() => acciones.guardar.mutateAsync({ ...formulario, marca: null }));
  await esperarA('enMarcha', 'Visitar, 2 veces. Cuando quieras empezar');
  const id = (await metas().leer()).todos[0]!.id;

  await act(() => acciones.apuntar.mutateAsync({ id }));
  await esperarA('enMarcha', '1 de 2 veces');
  await act(() => acciones.pausar.mutateAsync(id));
  await esperarA('enPausa', 'En pausa desde el 15 de agosto de 2026');
  await act(() => acciones.retomar.mutateAsync(id));
  await act(() => acciones.apuntar.mutateAsync({ id, dia: AYER }));
  await esperarA('cumplidas', 'Ya está: 2 de 2 veces. Cumplida el 15 de agosto de 2026');

  const { marcas } = (await acciones.buscar(id))!;
  await act(() => acciones.quitarMarca.mutateAsync({ id, marcaId: marcas[0]!.id }));
  await esperarA('enMarcha', '1 de 2 veces');
  await act(() => acciones.cumplir.mutateAsync({ id }));
  await esperarA('cumplidas', 'Cumplida el 15 de agosto de 2026');
  await act(() => acciones.eliminar.mutateAsync(id));
  await esperarA('resumen', 'true,true,0');
  expect((await aparato.almacen.obtener(TIPO_META, id))?.eliminadoEn).not.toBeNull();
});

it('al terminar el plan se anota sola, y sigue cumplida aunque el plan se borre', async () => {
  const planes = crearRepositorioSeguimiento({ ...aparato, clavePlanes: conClave('planes') });
  const { id: inscripcionId } = await planes.crearPropio(
    planPropioDePrueba({ nombre: 'Judas', lecturas: ['JUD 1'] }),
  );
  const { id } = await poner({
    clase: 'plan',
    ventana: 'total',
    cuanto: 1,
    titulo: 'Judas',
    de: { tipo: 'user_reading_plans', id: inscripcionId },
  });
  await planes.completarDia({ inscripcionId, numero: 1, totalDias: 1 });
  montar();
  await esperarA('cumplidas', 'Terminar «Judas»');
  await waitFor(async () => expect((await metas().obtener(id))?.cumplida).toBe(HOY));

  await aparato.motor.registrarEliminacionLocal('user_reading_plans', inscripcionId);
  expect((await metas().obtener(id))?.cumplida).toBe(HOY);
});

it('el último paso de una predicación la cumple, y si se quita su marca vuelve a estar en marcha', async () => {
  const predicaciones = crearRepositorioPredicaciones({
    ...aparato,
    clave: conClave('agenda'),
  });
  const con = (...hechos: readonly boolean[]) =>
    predicacion({ pasos: hechos.map((hecho, i) => paso(`p${i}`, `Paso ${i}`, hecho)) });
  const { id: predicacionId } = await predicaciones.guardar({ contenido: con(true, false) });
  const marcar = (hecho: boolean) =>
    act(
      async () =>
        void (await predicaciones.guardar({ id: predicacionId, contenido: con(true, hecho) })),
    );
  const { id } = await poner({
    clase: 'predicacion',
    ventana: 'total',
    titulo: 'El buen pastor',
    de: { tipo: 'teachings', id: predicacionId },
  });
  const { unmount } = montar();
  await esperarA('enMarcha', /1 de 2 pasos/);
  unmount();

  await marcar(true);
  const otraVez = montar();
  await esperarA('cumplidas', 'Preparar «El buen pastor»');
  await waitFor(async () => expect((await metas().obtener(id))?.cumplida).toBe(HOY));
  otraVez.unmount();

  await marcar(false);
  montar();
  await esperarA('enMarcha', /1 de 2 pasos/);
  await waitFor(async () => expect((await metas().obtener(id))?.cumplida).toBeNull());
});

it('una que no se puede abrir se cuenta aparte, y las demás se ven', async () => {
  await poner({ clase: 'leer', cuanto: 4 });
  const { id } = await poner({ clase: 'diario', cuanto: 2 });
  const registro = (await aparato.almacen.obtener(TIPO_META, id))!;
  const listar = aparato.almacen.listar.bind(aparato.almacen);
  jest
    .spyOn(aparato.almacen, 'listar')
    .mockImplementation(async (tipo, filtro) =>
      (await listar(tipo, filtro)).map((uno) =>
        uno.id === registro.id ? { ...uno, sobre: { ...uno.sobre, encryptedPayload: 'x' } } : uno,
      ),
    );
  montar();
  await esperarA('enMarcha', /^Leer la Biblia/);
  expect(dice('resumen')).toBe('[false,true,1]');
});

it('si no se puede leer, se dice', async () => {
  jest.spyOn(aparato.almacen, 'listar').mockRejectedValue(new Error('disco'));
  montar();
  expect(await screen.findByText('no se ha podido')).toBeTruthy();
});
