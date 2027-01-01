// Los planes a medida por sus hooks, que es por donde los usan las pantallas: se crea uno, se
// lee, se cambia y se deja, y después de cada cosa lo que se pide ya está al día.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useState, type ReactNode } from 'react';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { leerMarca } from '@shared/database/lecturaVigente';
import { inicializarI18n } from '@shared/i18n';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';

import {
  useAjustarPlan,
  useBorrarPlan,
  useCambiarEstadoPlan,
  useCambiarGrupoDelPlan,
  useCambiarRitmo,
  useCompletarDia,
  useCrearPlan,
  useDesmarcarDia,
  useEmpezarPlan,
  useMarcarPasaje,
  usePlanesConRecorrido,
  usePlanesGuardados,
  usePlanPorDentro,
  usePonerAnimo,
  useRepetirPlan,
  useSaltarALectura,
} from '../hooks/usePlanes';
import { lecturasParaElDia } from '../use-cases/recorrido';
import { planPropioDePrueba } from './planesDePrueba';

const USUARIO = 'usuario-1';
/** Un miércoles. */
const HOY = '2026-12-30';

const mockPeticion = jest.fn();
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: (parametros: unknown) => mockPeticion(parametros),
    comoError: () => new Error('sin conexión'),
  }),
}));

let cliente: QueryClient;

beforeEach(async () => {
  inicializarI18n();
  fingirHoy(`${HOY}T12:00:00.000Z`);
  mockPeticion.mockRejectedValue(new Error('sin conexión'));
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  cliente = new QueryClient({
    defaultOptions: {
      // Sin `gcTime: 0`, lo que se guarda espera cinco minutos y Jest no se cierra.
      queries: { retry: false, gcTime: 0, networkMode: 'offlineFirst' },
      mutations: { retry: false, gcTime: 0, networkMode: 'offlineFirst' },
    },
  });
});

afterEach(() => cliente.clear());

afterAll(() => jest.useRealTimers());

let sincronizacion: ReturnType<typeof crearSincronizacionDePrueba>;

async function montar<T>(usar: () => T) {
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  const { result } = renderHook(usar, {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <QueryClientProvider client={cliente}>
        <ProveedorSincronizacion
          usuarioId={USUARIO}
          dispositivoId="dispositivo-1"
          construir={async () => sincronizacion}
          sincronizarEnSegundoPlano={false}
        >
          {children}
        </ProveedorSincronizacion>
      </QueryClientProvider>
    ),
  });
  // El proveedor no pinta lo de dentro hasta tener la base abierta.
  await waitFor(() => expect(result.current).not.toBeNull());
  return result;
}

const useTodo = (inscripcionId = 'ninguna') => {
  const crear = useCrearPlan();
  const completar = useCompletarDia();
  const desmarcar = useDesmarcarDia();
  const ajustar = useAjustarPlan();
  const ritmo = useCambiarRitmo();
  const saltar = useSaltarALectura();
  const pasaje = useMarcarPasaje();
  const animo = usePonerAnimo();
  const grupo = useCambiarGrupoDelPlan();
  const estado = useCambiarEstadoPlan();
  const repetir = useRepetirPlan();
  const borrar = useBorrarPlan();
  const empezar = useEmpezarPlan();
  return {
    crear,
    completar,
    desmarcar,
    ajustar,
    ritmo,
    saltar,
    pasaje,
    animo,
    grupo,
    estado,
    repetir,
    borrar,
    empezar,
    planes: usePlanesConRecorrido(HOY),
    guardados: usePlanesGuardados(),
    uno: usePlanPorDentro(inscripcionId, HOY),
  };
};

/** Crea el plan y se queda mirando ese. */
async function conUnPlan(extra: Parameters<typeof planPropioDePrueba>[0] = {}) {
  let cual: string | undefined;
  const pantalla = await montar(() => {
    const [id, poner] = useState<string | undefined>(cual);
    return { ...useTodo(id), mirar: poner };
  });
  const creado = await act(() =>
    pantalla.current.crear.mutateAsync(planPropioDePrueba({ empieza: HOY, ...extra })),
  );
  cual = creado.id;
  act(() => pantalla.current.mirar(creado.id));
  await waitFor(() => expect(pantalla.current.uno.datos).not.toBeNull());
  await waitFor(() => expect(pantalla.current.uno.datos).toBeDefined());
  return {
    pantalla,
    inscripcionId: creado.id,
    porDentro: () => {
      const { datos } = pantalla.current.uno;
      if (datos === undefined || datos === null) throw new Error('el plan no está');
      return datos;
    },
  };
}

it('recién creado ya está en la lista, en Inicio y por dentro, sin conexión', async () => {
  const { pantalla, porDentro, inscripcionId } = await conUnPlan({ aviso: '07:30' });

  expect(porDentro().plan).toMatchObject({ titulo: 'Rut y Judas, sin prisa', dias: 5 });
  expect(porDentro().lleva).toEqual({ lecturas: 0, capitulos: 0, libros: [] });
  expect(pantalla.current.guardados.data?.has(porDentro().inscripcion.planId)).toBe(true);
  expect(lecturasParaElDia(pantalla.current.planes.datos ?? [], HOY)).toMatchObject([
    { inscripcionId, numero: 1, leida: false, hora: '07:30', lectura: { titulo: 'Rut 1' } },
  ]);
  // Lo que se ha escrito aquí no lo ha traído nadie.
  expect(mockPeticion).not.toHaveBeenCalled();
});

it('marcar un capítulo, leerla entera, el ánimo y deshacerlo se ven en cuanto se hacen', async () => {
  const { pantalla, porDentro, inscripcionId } = await conUnPlan({
    lecturas: ['RUT 1-2', 'RUT 3-4', 'JUD 1'],
  });

  await act(() =>
    pantalla.current.pasaje.mutateAsync({ inscripcionId, numero: 1, pasaje: 'RUT 1', leido: true }),
  );
  await waitFor(() => expect(porDentro().lleva).toMatchObject({ lecturas: 0, capitulos: 1 }));
  expect([...porDentro().recorrido.aMedias]).toEqual([1]);

  await act(() =>
    pantalla.current.completar.mutateAsync({ inscripcionId, numero: 1, totalDias: 3, marca: null }),
  );
  await waitFor(() => expect(porDentro().recorrido.actual).toBe(2));
  expect(porDentro().recorrido.leidoHoy).toBe(true);
  expect(porDentro().lleva).toMatchObject({ lecturas: 1, capitulos: 2 });

  await act(() => pantalla.current.animo.mutateAsync({ inscripcionId, numero: 1, animo: 'enPaz' }));
  await waitFor(() => expect(porDentro().delUsuario[0]?.animo).toBe('enPaz'));

  await act(() =>
    pantalla.current.desmarcar.mutateAsync({ inscripcionId, numero: 1, totalDias: 3 }),
  );
  await waitFor(() => expect(porDentro().recorrido).toMatchObject({ actual: 1, leidoHoy: false }));
});

it('se ajusta, se cambia de ritmo y se salta, y el calendario va detrás', async () => {
  const { pantalla, porDentro, inscripcionId } = await conUnPlan();
  const marca = await leerMarca(
    sincronizacion.almacen,
    'user_reading_plans',
    porDentro().inscripcion.id,
  );

  await act(() =>
    pantalla.current.ajustar.mutateAsync({
      inscripcionId,
      nombre: 'Rut, despacio',
      aviso: '21:00',
      dias: [1],
      marca,
    }),
  );
  await waitFor(() => expect(porDentro().plan.titulo).toBe('Rut, despacio'));
  expect(porDentro().inscripcion).toMatchObject({ aviso: '21:00', dias: [1] });
  // Cinco lunes, desde el que viene.
  expect(porDentro().recorrido.termina).toBe('2027-02-01');

  await act(() =>
    pantalla.current.ritmo.mutateAsync({
      inscripcionId,
      lecturas: ['RUT 1-2', 'RUT 3-4', 'JUD 1'],
    }),
  );
  await waitFor(() => expect(porDentro().plan.dias).toBe(3));
  expect(porDentro().recorrido.termina).toBe('2027-01-18');

  await act(() => pantalla.current.saltar.mutateAsync({ inscripcionId, numero: 3 }));
  await waitFor(() =>
    expect(porDentro().recorrido).toMatchObject({ actual: 3, termina: '2027-01-04' }),
  );

  const elGrupo = { id: 'lectura-1', empieza: HOY, dias: [1, 3], descansos: [], comparto: true };
  await act(() => pantalla.current.grupo.mutateAsync({ inscripcionId, grupo: elGrupo }));
  await waitFor(() => expect(porDentro().inscripcion.propio?.grupo).toEqual(elGrupo));
  await act(() => pantalla.current.grupo.mutateAsync({ inscripcionId, grupo: null }));
  await waitFor(() => expect(porDentro().inscripcion.propio?.grupo).toBeNull());
});

it('en pausa no espera hoy; al terminarlo se puede dar otra vuelta, y borrado no está', async () => {
  const { pantalla, porDentro, inscripcionId } = await conUnPlan({ lecturas: ['JUD 1'] });
  const deHoy = () => lecturasParaElDia(pantalla.current.planes.datos ?? [], HOY);
  const cambiar = (accion: 'pausar' | 'retomar') =>
    act(() => pantalla.current.estado.mutateAsync({ inscripcionId, accion }));

  await cambiar('pausar');
  await waitFor(() => expect(deHoy()).toEqual([]));
  await cambiar('retomar');
  await waitFor(() => expect(deHoy()).toHaveLength(1));

  await act(() =>
    pantalla.current.completar.mutateAsync({ inscripcionId, numero: 1, totalDias: 1, marca: null }),
  );
  await waitFor(() => expect(porDentro().inscripcion.estado).toBe('completed'));
  expect(porDentro().lleva).toMatchObject({ libros: ['JUD'] });

  await act(() => pantalla.current.repetir.mutateAsync(inscripcionId));
  await waitFor(() => expect(pantalla.current.planes.datos).toHaveLength(2));

  await act(() => pantalla.current.borrar.mutateAsync(inscripcionId));
  await waitFor(() => expect(pantalla.current.uno.datos).toBeNull());
  expect(pantalla.current.planes.datos).toHaveLength(1);
});

it('uno del catálogo se empieza con su aviso y sus días', async () => {
  const pantalla = await montar(() => useTodo());
  const ajustes = { aviso: '08:00', dias: [1, 2, 3, 4, 5] };
  const empezado = await act(() =>
    pantalla.current.empezar.mutateAsync({ planId: 'plan-1', hoy: '2026-08-10', ajustes }),
  );
  expect(empezado).toMatchObject({ planId: 'plan-1', esPropio: false, ...ajustes });
  // Todavía no ha bajado: no se puede decir qué toca.
  await waitFor(() => expect(pantalla.current.planes.datos).toEqual([]));
});
