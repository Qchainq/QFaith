// «Mi semana», con lo que hay de verdad en cada módulo.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { formularioDe } from '@modules/metas/models/meta';
import { crearRepositorioMetas } from '@modules/metas/repositories/repositorioMetas';
import { apuntar, guardarMeta } from '@modules/metas/use-cases/gestionMetas';
import { crearRepositorioPersonas } from '@modules/personas/repositories/repositorioPersonas';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { idDePlanDeLaCasa } from '@modules/planes/contenido/planesDeLaCasa';
import { claveDeDia } from '@modules/planes/models/plan';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { empezarPlan } from '@modules/planes/use-cases/planGuiado';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { Texto } from '@shared/components/Texto';
import { moverDia } from '@shared/i18n/calendario';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import type { DeQueEsLaReflexion } from '@shared/services/contenido/reflexionGuardada';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { demasiadoPequenos, interactivosDe, sinNombre } from '@shared/testing/accesibilidad';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { LoVividoEstosDias } from '../components/LoVividoEstosDias';
import { ProgresoContenedor } from '../screens/ProgresoContenedor';

const HOY = '2026-08-15';
const AHORA = new Date(`${HOY}T21:00:00.000Z`);
const hace = (dias: number): string => moverDia(HOY, -dias);
const { semana, progreso, metas: textosDeMetas } = es;

let aparato: Aparato;
const conClave = (dominio: Parameters<typeof claveDeDominio>[0]) => () => claveDeDominio(dominio);

const acciones = {
  alAbrir: jest.fn(),
  alVerMetas: jest.fn(),
  alVolver: jest.fn(),
  alReflexionar: jest.fn(),
  alAbrirEntrada: jest.fn(),
  alAbrirMeta: jest.fn(),
  alPonerMeta: jest.fn(),
  alLeerDelPlan: jest.fn(),
  alAbrirPersona: jest.fn(),
  alApuntarPaso: jest.fn(),
};
const montar = (que = <ProgresoContenedor ahora={AHORA} {...acciones} />) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="telefono"
      construir={async () => aparato}
      sincronizarEnSegundoPlano={false}
    >
      {que}
    </ProveedorSincronizacion>,
  );
/** Todo lo suyo se enseña a la vez: con su final, ya está entera. */
const yaEsta = () => screen.findByText(semana.paso.titulo);
const boton = (name: string | RegExp) => screen.getByRole('button', { name });

async function habitoHecho(...dias: readonly number[]): Promise<void> {
  const repositorio = crearRepositorioHabitos({ ...aparato, claveHabito: conClave('habito') });
  const { id } = await repositorio.guardar({
    titulo: 'Orar temprano',
    descripcion: '',
    frecuencia: 'daily',
    categoria: null,
  });
  for (const uno of dias) await repositorio.marcarCumplido({ habitoId: id, fecha: hace(uno) });
}
const escribir = (
  cuerpo: string,
  reflexion: DeQueEsLaReflexion,
  { dias = 0, enElArca = false }: { readonly dias?: number; readonly enElArca?: boolean } = {},
) =>
  crearRepositorioDiario({ ...aparato, claveDiario: conClave('diario') }).guardar({
    titulo: 'Reflexión',
    cuerpo,
    etiquetas: [],
    tipo: reflexion.de === 'semana' ? 'learning' : 'reflection',
    fecha: hace(dias),
    reflexion,
    protegidaConArca: enElArca,
  });
const JUAN_3: DeQueEsLaReflexion = {
  de: 'pasaje',
  pasaje: { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null },
};
const deMetas = () => crearRepositorioMetas({ ...aparato, clave: conClave('habito') });
const ponerMeta = (cambio: Parameters<typeof formularioDe>[0]) =>
  guardarMeta(deMetas(), formularioDe(cambio), HOY);

beforeEach(async () => {
  jest.clearAllMocks();
  fingirHoy(AHORA.toISOString());
  aparato = await (await prepararCuenta())('telefono');
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'telefono');
});
afterEach(async () => {
  useEstadoSesion.getState().cerrarSesion();
  jest.useRealTimers();
  await act(async () => void (await usarIdioma('es')));
});

it('sin nada todavía no hay ni un cero: invita, pregunta y propone empezar', async () => {
  montar();
  await yaEsta();
  expect(screen.getByText(progreso.vacioEnEstosDias)).toBeTruthy();
  expect(screen.queryByText(/\b0\b/)).toBeNull();
  // Ni lo vivido, que no hay, ni lo que crece, que no se sabe.
  expect(screen.queryByText(semana.vivido.titulo)).toBeNull();
  expect(screen.queryByText(semana.crece.titulo)).toBeNull();

  fireEvent.press(boton(semana.reflexion.escribir));
  expect(acciones.alReflexionar).toHaveBeenCalled();
  fireEvent.press(boton(semana.paso.ir.ponerMeta));
  expect(acciones.alPonerMeta).toHaveBeenCalledTimes(1);
  fireEvent.press(boton(textosDeMetas.invita.titulo));
  expect(acciones.alPonerMeta).toHaveBeenCalledTimes(2);
  fireEvent.press(boton(semana.paso.apuntar));
  expect(acciones.alApuntarPaso).toHaveBeenCalled();
});

it('cuenta lo vivido, lo que se cultiva y lo que va a más', async () => {
  await habitoHecho(0, 1, 2, 9);
  const { id } = await ponerMeta({
    clase: 'propia',
    titulo: 'Caminar con Dios',
    cuanto: 3,
    porque: 'Para escucharle despacio',
  });
  await apuntar(deMetas(), { id, dia: hace(1), ademas: false });
  montar();
  await yaEsta();

  expect(
    screen.getByText('Estos días cuidaste tus hábitos 3 días y diste un paso en tus metas.'),
  ).toBeTruthy();
  const suya = boton(/^Caminar con Dios, 3 días por semana\. 1 de 3 días/);
  expect(within(suya).getByText('Para escucharle despacio')).toBeTruthy();
  fireEvent.press(suya);
  expect(acciones.alAbrirMeta).toHaveBeenCalledWith(id);
  fireEvent.press(boton(textosDeMetas.titulo));
  expect(acciones.alVerMetas).toHaveBeenCalled();

  fireEvent.press(boton('3 hábitos marcados'));
  expect(acciones.alAbrir).toHaveBeenCalledWith('habitos');
  expect(screen.getByText(semana.crece.mas.habitos)).toBeTruthy();
  expect(screen.getByText('3 días; en los siete de antes, 1')).toBeTruthy();
});

it('lo aprendido: la de la semana y las de un pasaje, y nada de lo del Arca', async () => {
  const deLaSemana = await escribir('Que la calma también se cuida.', { de: 'semana' });
  const dePasaje = await escribir('Que soy amado sin ganármelo.', JUAN_3, { dias: 2 });
  await escribir('Esto queda bajo llave.', JUAN_3, { dias: 1, enElArca: true });
  await escribir('Esto ya es de hace tiempo.', JUAN_3, { dias: 7 });
  montar();
  await yaEsta();

  expect(await screen.findByText('Que la calma también se cuida.')).toBeTruthy();
  expect(screen.queryByText(semana.reflexion.pregunta)).toBeNull();
  expect(screen.queryByText(/bajo llave/)).toBeNull();
  expect(screen.queryByText(/de hace tiempo/)).toBeNull();

  fireEvent.press(boton(semana.reflexion.titulo));
  expect(acciones.alAbrirEntrada).toHaveBeenLastCalledWith(deLaSemana.id);
  fireEvent.press(boton('Sobre Juan 3:16'));
  expect(acciones.alAbrirEntrada).toHaveBeenLastCalledWith(dePasaje.id);
  fireEvent.press(boton(semana.reflexion.cambiar));
  expect(acciones.alReflexionar).toHaveBeenCalled();
});

it('con muchas reflexiones salen dos, y las demás a un toque', async () => {
  for (const dias of [0, 1, 2, 3]) await escribir(`La número ${dias}.`, JUAN_3, { dias });
  montar();
  await yaEsta();
  await screen.findByText('La número 0.');
  expect(screen.queryByText('La número 2.')).toBeNull();
  fireEvent.press(boton('Ver 2 más'));
  expect(screen.getByText('La número 3.')).toBeTruthy();
});

describe('el siguiente paso', () => {
  it('la lectura que toca, y no la de mañana si hoy ya se ha leído', async () => {
    const planes = crearRepositorioSeguimiento({ ...aparato, clavePlanes: conClave('planes') });
    const { id } = await planes.crearPropio(planPropioDePrueba({ empieza: HOY }));
    const { unmount } = montar();
    await yaEsta();
    expect(await screen.findByText('Seguir con Rut 1')).toBeTruthy();
    fireEvent.press(boton(semana.paso.ir.lectura));
    const [clave, capitulo] = acciones.alLeerDelPlan.mock.calls[0]!;
    expect(clave).toContain(id);
    expect(capitulo).toMatchObject({ libro: 'RUT', capitulo: 1 });
    unmount();

    await planes.completarDia({ inscripcionId: id, numero: 1, totalDias: 5 });
    montar();
    await yaEsta();
    expect(screen.queryByText(/^Seguir con Rut/)).toBeNull();
  });

  it('el día que toca de un plan guiado, que se abre en su plan', async () => {
    const planes = crearRepositorioSeguimiento({ ...aparato, clavePlanes: conClave('planes') });
    const { id } = await empezarPlan(planes, {
      planId: idDePlanDeLaCasa(19, 'es'),
      idioma: 'es',
      hoy: HOY,
    });
    montar();
    await yaEsta();
    expect(await screen.findByText('Seguir con «¿Qué significa orar?»')).toBeTruthy();
    fireEvent.press(boton('Abrir el día 1'));
    expect(acciones.alLeerDelPlan).toHaveBeenCalledWith(claveDeDia(id, 1), null);
  });

  it('alguien a quien felicitar, y a su ficha', async () => {
    const personas = crearRepositorioPersonas({ ...aparato, clave: conClave('agenda') });
    const { id } = await personas.guardar({
      contenido: {
        nombre: 'Rosa',
        nombresDeAntes: [],
        cumple: '08-15',
        avisoDeCumple: false,
        cadaCuanto: null,
        notas: '',
      },
    });
    montar();
    expect(await screen.findByText('Felicitar a Rosa')).toBeTruthy();
    fireEvent.press(boton(semana.paso.ir.persona));
    expect(acciones.alAbrirPersona).toHaveBeenCalledWith(id);
  });

  it('la meta a la que le falta una vez; y si ya llegó, un paso por escribir', async () => {
    const { id } = await ponerMeta({ clase: 'propia', titulo: 'Caminar', cuanto: 2 });
    await apuntar(deMetas(), { id, dia: hace(1), ademas: false });
    const { unmount } = montar();
    await yaEsta();
    expect(screen.getByText('Con un día más llegas a los 2 que querías')).toBeTruthy();
    fireEvent.press(boton(semana.paso.ir.unoMas));
    expect(acciones.alAbrirMeta).toHaveBeenCalledWith(id);
    unmount();

    await apuntar(deMetas(), { id, dia: HOY, ademas: false });
    montar();
    await yaEsta();
    expect(screen.getByText(semana.paso.elegir.titulo)).toBeTruthy();
    // Un solo botón: el paso es escribirlo.
    fireEvent.press(boton(semana.paso.apuntar));
    expect(acciones.alApuntarPaso).toHaveBeenCalled();
  });

  it('una meta que espera su primer día', async () => {
    const { id } = await ponerMeta({ clase: 'leer', cuanto: 4 });
    montar();
    await yaEsta();
    fireEvent.press(boton(semana.paso.ir.empezar));
    expect(acciones.alAbrirMeta).toHaveBeenCalledWith(id);
    expect(screen.getAllByText(textosDeMetas.cuandoQuieras).length).toBeGreaterThan(0);
  });
});

it('el mes y todo siguen como estaban, con la puerta a las metas', async () => {
  await habitoHecho(0, 20);
  montar();
  await yaEsta();
  await act(async () => {
    fireEvent.press(screen.getByRole('tab', { name: progreso.periodos.mes }));
  });
  expect(await screen.findByText('2 hábitos marcados')).toBeTruthy();
  expect(screen.queryByText(semana.paso.titulo)).toBeNull();
  fireEvent.press(boton(textosDeMetas.titulo));
  expect(acciones.alVerMetas).toHaveBeenCalled();
});

it('si falla lo que solo ayuda a elegir el paso, lo demás se ve', async () => {
  await habitoHecho(0);
  const { listar } = aparato.almacen;
  jest
    .spyOn(aparato.almacen, 'listar')
    .mockImplementation(async (tipo, opciones) =>
      tipo === 'people' ? Promise.reject(new Error('disco')) : listar(tipo, opciones),
    );
  montar();
  await yaEsta();
  expect(screen.getByText('1 hábito marcado')).toBeTruthy();
  expect(boton(semana.paso.ir.ponerMeta)).toBeTruthy();
});

it('en inglés, y con nombre todo lo que se toca', async () => {
  await act(async () => void (await usarIdioma('en')));
  await habitoHecho(0, 1, 7, 8);
  await escribir('Una línea mía.', { de: 'semana' });
  const { UNSAFE_root: raiz } = montar();
  expect(await screen.findByText(en.semana.paso.titulo)).toBeTruthy();
  await waitFor(() => expect(screen.getByText('Una línea mía.')).toBeTruthy());
  expect(
    screen.getByText('These days you wrote in your journal and took care of your habits 2 days.'),
  ).toBeTruthy();
  expect(screen.getByText(en.semana.crece.sigue.habitos)).toBeTruthy();
  const interactivos = interactivosDe(raiz);
  expect(sinNombre(interactivos)).toEqual([]);
  expect(demasiadoPequenos(interactivos)).toEqual([]);
});

describe('lo vivido, al lado de la pregunta de la semana', () => {
  const alLado = (
    <>
      <LoVividoEstosDias ahora={AHORA} />
      <Texto nivel="nota">al lado</Texto>
    </>
  );

  it('lo dice en una frase, y solo lo de los últimos siete días', async () => {
    await habitoHecho(0, 2, 12);
    montar(alLado);
    const dos = semana.vivido.partes.habitos_other.replace('{{count}}', '2');
    expect(await screen.findByText(semana.vivido.frase.replace('{{lista}}', dos))).toBeTruthy();
  });

  it('sin nada que contar no dice nada: ni un cero, ni que falte algo', async () => {
    await habitoHecho(12);
    montar(alLado);
    await screen.findByText('al lado');
    // Lo que tarda en leerse lo guardado, que es cuando podría aparecer.
    await act(async () => void (await new Promise((listo) => setImmediate(listo))));
    expect(screen.queryByText(/Estos días/)).toBeNull();
  });
});
