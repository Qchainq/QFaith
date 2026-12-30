// Lo que las pantallas van a usar, con el cifrado y la base de verdad debajo.
import { act, waitFor } from '@testing-library/react-native';
import { useMemo } from 'react';

import { crearRepositorioNotasBiblicas } from '@modules/biblia/repositories/repositorioNotasBiblicas';
import { crearRepositorioBorradores } from '@modules/borradores/repositories/repositorioBorradores';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import type { GuardadoSolo } from '../hooks/useGuardadoSolo';
import { useCronometro, type ConCronometro } from '../hooks/useCronometro';
import { useLoQueYaTienes, type LoQueYaTienes } from '../hooks/useLoQueYaTienes';
import { useParteDelTaller } from '../hooks/useParteDelTaller';
import { usePredicaciones } from '../hooks/usePredicaciones';
import type { LoDeLaParte, Predicacion } from '../models/predicacion';
import { msEnTotal } from '../models/cronometro';
import { crearRepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import { bloque, ilustracion, juan10, predicacion } from './predicacionDePrueba';

const USUARIO = 'usuario-1';
let almacen: AlmacenLocal;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  almacen = crearAlmacenEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
    dispositivoId: 'dispositivo-1',
  });
});

const claveHash = () => clavesDerivadas().claveHash;
const repo = () =>
  crearRepositorioPredicaciones({
    motor: sincronizacion.motor,
    almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash,
  });
const borradores = () =>
  crearRepositorioBorradores({ almacen, usuarioId: USUARIO, claveDeDominio, claveHash });

/** Como se guarda: sin lo que pone el repositorio. */
const contenido = (cambio: Partial<Predicacion> = {}) => {
  const { id: _, creadoEn: __, actualizadoEn: ___, ...suyo } = predicacion(cambio);
  return suyo;
};

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const montar = (que: React.ReactElement) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      {que}
    </ProveedorSincronizacion>,
  );

describe('una parada', () => {
  let parte: GuardadoSolo<LoDeLaParte<'idea'>> | undefined;
  function LaIdea({ una }: { readonly una: Predicacion }) {
    parte = useParteDelTaller(una, 'idea');
    return null;
  }
  function Taller({ id }: { readonly id: string }) {
    const una = usePredicaciones().data?.todos.find((otra) => otra.id === id);
    return una === undefined ? null : <LaIdea key={una.id} una={una} />;
  }
  beforeEach(() => (parte = undefined));

  it('lo escrito se guarda, y lo de las demás paradas no se toca', async () => {
    const { id } = await repo().guardar({ contenido: contenido({ bloques: [bloque('a')] }) });
    montar(<Taller id={id} />);
    await waitFor(() => expect(parte?.valores.idea).toBe('Conoce a cada una'));

    act(() => parte!.cambiar({ idea: 'Las llama por su nombre' }));
    await act(async () => void (await parte!.asentar()));
    expect(parte).toMatchObject({ estado: 'guardado', error: null });
    expect(await repo().obtener(id)).toMatchObject({
      idea: 'Las llama por su nombre',
      titulo: 'El buen pastor',
      bloques: [{ id: 'a' }],
    });
    expect(await borradores().listar()).toEqual([]);
  });

  it('si el teléfono no deja guardar, queda cifrado, y al volver está', async () => {
    const { id } = await repo().guardar({ contenido: contenido() });
    const montada = montar(<Taller id={id} />);
    await waitFor(() => expect(parte).toBeDefined());
    const sinSitio = jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValue(new Error('lleno'));

    act(() => parte!.cambiar({ idea: 'Lo que costó escribir' }));
    await act(async () => void (await parte!.asentar()));
    expect(parte).toMatchObject({
      estado: 'fallo',
      error: 'errores.guardar',
      valores: { idea: 'Lo que costó escribir' },
    });
    const [aMedias] = await borradores().listar();
    expect(aMedias).toEqual({ tipo: 'teachings', clave: `taller:idea:${id}` });
    expect(JSON.stringify(await almacen.listarBorradores())).not.toContain('costó');

    montada.unmount();
    await act(async () => undefined);
    sinSitio.mockRestore();
    montar(<Taller id={id} />);
    await waitFor(() => expect(parte?.recuperado).toBe(true));
    expect(parte?.valores.idea).toBe('Lo que costó escribir');
    await waitFor(async () =>
      expect((await repo().obtener(id))?.idea).toBe('Lo que costó escribir'),
    );
    await waitFor(async () => expect(await borradores().listar()).toEqual([]));
  });
});

describe('el cronómetro', () => {
  let suyo: ConCronometro | undefined;
  function Reloj() {
    suyo = useCronometro();
    return null;
  }
  const abierto = async () => {
    suyo = undefined;
    const montado = montar(<Reloj />);
    await waitFor(() => expect(suyo?.mirando).toBe(false));
    return montado;
  };
  const empieza = () =>
    act(async () => suyo!.empezar({ predicacionId: 'p1', para: 'pulpito', bloqueId: 'a' }));

  it('al cerrar la aplicación y volver, sigue por donde iba', async () => {
    let ahora = Date.UTC(2027, 0, 10, 16);
    const reloj = jest.spyOn(Date, 'now').mockImplementation(() => ahora);
    const montado = await abierto();
    expect(suyo?.cronometro).toBeNull();
    await empieza();
    ahora += 60_000;
    await act(async () => suyo!.irA('b'));
    montado.unmount();

    ahora += 120_000;
    await abierto();
    await waitFor(() => expect(suyo?.cronometro).toMatchObject({ bloqueId: 'b', para: 'pulpito' }));
    expect(msEnTotal(suyo!.cronometro!, ahora)).toBe(180_000);
    // No es algo que quede por terminar, y no se sube.
    expect(await borradores().listar()).toEqual([]);
    reloj.mockRestore();
  });

  it('al terminar da lo que duró, y ya no hay ninguno', async () => {
    const montado = await abierto();
    await empieza();
    let ensayo: ReturnType<ConCronometro['terminar']> = null;
    // Los dos toques seguidos: lo último es que se terminó.
    await act(async () => {
      suyo!.pausar();
      ensayo = suyo!.terminar();
    });
    expect(ensayo).toMatchObject({ porBloque: [{ id: 'a' }] });
    expect(suyo?.cronometro).toBeNull();
    montado.unmount();
    await abierto();
    expect(suyo?.cronometro).toBeNull();
    expect(suyo?.terminar()).toBeNull();
  });
});

describe('lo que ya tienes de un pasaje', () => {
  let encontrado: LoQueYaTienes | undefined;
  function Busca({ menosEsta }: { readonly menosEsta: string }) {
    encontrado = useLoQueYaTienes(
      useMemo(() => [juan10], []),
      menosEsta,
    );
    return null;
  }

  it('lo reúne todo, y no se encuentra a sí misma', async () => {
    const { id } = await repo().guardar({ contenido: contenido() });
    const otra = await repo().guardar({
      contenido: contenido({ titulo: 'Las que no son de aquí' }),
    });
    const {
      id: _,
      creadoEn: __,
      actualizadoEn: ___,
      ...historia
    } = ilustracion({
      pasajes: [juan10],
    });
    await repo().guardarIlustracion({ contenido: historia });
    await repo().guardar({ contenido: contenido({ titulo: 'Otra cosa', pasajes: [] }) });
    const notas = crearRepositorioNotasBiblicas({
      motor: sincronizacion.motor,
      almacen,
      usuarioId: USUARIO,
      claveNotas: () => claveDeDominio('notaBiblica'),
      claveHash,
    });
    const lugar = { libro: 'JHN', capitulo: 10, traduccionId: null };
    await notas.guardar({ ...lugar, versiculoInicio: 14, versiculoFin: 14, texto: 'La voz' });
    await notas.guardar({ ...lugar, versiculoInicio: 30, versiculoFin: 30, texto: 'No es' });

    montar(<Busca menosEsta={id} />);
    await waitFor(() => expect(encontrado?.cuantos).toBe(3));
    await waitFor(() => expect(encontrado?.buscando).toBe(false));
    expect(encontrado).toMatchObject({
      predicaciones: [{ id: otra.id }],
      ilustraciones: [{ titulo: 'La lámpara del faro' }],
      sermones: [],
      notas: [{ texto: 'La voz' }],
      marcados: [],
      sinCargar: null,
    });
  });
});
