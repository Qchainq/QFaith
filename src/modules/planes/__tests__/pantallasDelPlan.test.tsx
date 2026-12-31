// Las pantallas de un plan, cada una en sus momentos. Aquí no hay nada detrás: con el cifrado, el
// guardado y la red se prueban en `planAMedida.test.tsx`.
//
// Se mira sobre todo lo que se dice. El plan avanza cuando alguien lee, nunca con el tiempo: ni
// se cuenta lo que falta ni se nombra lo que no se leyó.
import { act, fireEvent, screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import type { ComoSeMiraban } from '../screens/PantallaLecturas';
import { PantallaAjustarPlan, type AjustesPorGuardar } from '../screens/PantallaAjustarPlan';
import { PantallaPlanTerminado } from '../screens/PantallaPlanTerminado';
import {
  AVISOS,
  AYER,
  ESTA_MANANA,
  HOY,
  LasLecturas,
  planPorDentroDePrueba,
  terminado,
  UnPlan,
} from './pantallasDelPlan';
import { diaDePrueba, planPropioDePrueba } from './planesDePrueba';

const { propio } = es.planes;
const nada = () => undefined;

const tocar = async (nombre: string | RegExp) => {
  const boton = screen.getByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(boton));
};
/** Nada de deberes, ni de cuentas de lo que falta. */
const sinReproches = () => {
  const todo = screen
    .getAllByText(/./)
    .map((uno) => [uno.props.children].flat().join(''))
    .join(' · ');
  expect(todo).not.toMatch(/%|racha|atras|falta|debes|deberías|pendiente|sin leer|perdi|quedan/i);
};

describe('un plan por dentro', () => {
  it('sin nada leído enseña lo de hoy y la semana, y no un «0 lecturas»', () => {
    renderizar(<UnPlan plan={planPorDentroDePrueba()} />);

    expect(screen.getByText(propio.plan.hoy)).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Rut 1' })).toBeTruthy();
    expect(screen.getByText('Terminas hacia el 14 de agosto de 2026')).toBeTruthy();
    expect(screen.getByText(propio.plan.semana)).toBeTruthy();
    expect(screen.queryByText(propio.plan.llevas)).toBeNull();
    sinReproches();
  });

  it('después de leer dice qué viene y cuándo, y qué libro se ha terminado', async () => {
    const alLeer = jest.fn();
    const alDeshacer = jest.fn();
    renderizar(<UnPlan alLeer={alLeer} alDeshacer={alDeshacer} />);

    expect(screen.getByText(propio.plan.leida)).toBeTruthy();
    expect(screen.getByText('Con esta lectura has terminado Rut.')).toBeTruthy();
    expect(screen.getByText('La siguiente es Judas 1, mañana.')).toBeTruthy();
    expect(screen.getByText('4 lecturas · 4 capítulos')).toBeTruthy();
    expect(screen.getByText('Un libro entero: Rut')).toBeTruthy();

    await tocar(propio.plan.seguirLeyendo);
    expect(alLeer).toHaveBeenLastCalledWith(5);
    await tocar(propio.plan.deshacer);
    expect(alDeshacer).toHaveBeenLastCalledWith(4);
    sinReproches();
  });

  it('en la semana está lo leído el día que se leyó, y cada una se abre', async () => {
    const alAbrir = jest.fn();
    renderizar(<UnPlan alAbrir={alAbrir} />);

    // El domingo es de la semana anterior: aquí se ve de lunes a domingo.
    await tocar(/^Rut 4, leída/);
    expect(alAbrir).toHaveBeenLastCalledWith(4);
    await tocar(/^Judas 1/);
    expect(alAbrir).toHaveBeenLastCalledWith(5);
  });

  it('a medio leer dice por dónde se va y cuánto queda, y se sigue desde ahí', async () => {
    const propioDeDos = planPropioDePrueba({ lecturas: ['RUT 1-2', 'RUT 3-4', 'JUD 1'] });
    const alLeer = jest.fn();
    const { rerender } = renderizar(
      <UnPlan
        alLeer={alLeer}
        plan={planPorDentroDePrueba({ propio: propioDeDos }, [
          diaDePrueba(1, null, { hechos: ['RUT 1'] }),
        ])}
      />,
    );
    expect(screen.getByText('Vas por Rut 2 · Unos 3 minutos')).toBeTruthy();
    await tocar(propio.plan.seguirLeyendo);
    expect(alLeer).toHaveBeenLastCalledWith(1);
    sinReproches();

    // Con los dos marcados no queda nada que abrir: solo darla por leída.
    rerender(
      <UnPlan
        plan={planPorDentroDePrueba({ propio: propioDeDos }, [
          diaDePrueba(1, null, { hechos: ['RUT 1', 'RUT 2'] }),
        ])}
      />,
    );
    expect(screen.queryByRole('button', { name: propio.plan.seguirLeyendo })).toBeNull();
    expect(screen.getByRole('button', { name: propio.plan.marcar })).toBeTruthy();
  });

  it('leída, se puede apuntar lo que se quiera recordar, o ver lo que se escribió', async () => {
    const alAbrir = jest.fn();
    const { rerender } = renderizar(<UnPlan alAbrir={alAbrir} />);
    await tocar(propio.plan.recordar);
    expect(alAbrir).toHaveBeenLastCalledWith(4);

    const conAlgo = planPorDentroDePrueba({ diaActual: 2 }, [
      diaDePrueba(1, ESTA_MANANA, { reflexion: 'Quedarse también es amar.' }),
    ]);
    rerender(<UnPlan plan={conAlgo} alAbrir={alAbrir} />);
    expect(screen.queryByText(propio.plan.recordar)).toBeNull();
    await tocar(es.planes.loQueEscribiste);
    expect(alAbrir).toHaveBeenLastCalledWith(1);
  });

  it('en pausa espera, sin decir desde cuándo ni hacia cuándo', async () => {
    const alRetomar = jest.fn();
    const plan = planPorDentroDePrueba({ estado: 'paused', diaActual: 2 }, [diaDePrueba(1, AYER)]);
    renderizar(<UnPlan plan={plan} alRetomar={alRetomar} />);

    expect(screen.getByText('Lectura 2 de 5')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Rut 2' })).toBeTruthy();
    expect(screen.queryByText(/Terminas hacia/)).toBeNull();
    expect(screen.queryByText(propio.plan.marcar)).toBeNull();
    await tocar(es.planes.retomar);
    expect(alRetomar).toHaveBeenCalled();
    sinReproches();
  });

  it('dos semanas sin abrirlo: sigue donde estaba, y la fecha se ha movido sola', () => {
    // Empezó el 20 de julio y no se ha leído ninguna.
    const plan = planPorDentroDePrueba({
      propio: planPropioDePrueba({ empieza: '2026-07-20' }),
      empezadoEn: '2026-07-20',
    });
    renderizar(<UnPlan plan={plan} />);
    expect(screen.getByText(propio.plan.hoy)).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Rut 1' })).toBeTruthy();
    expect(screen.getByText('Terminas hacia el 14 de agosto de 2026')).toBeTruthy();
    sinReproches();
  });

  it('lo que no se ha podido guardar se dice, y mientras se guarda no se pulsa dos veces', () => {
    renderizar(<UnPlan plan={planPorDentroDePrueba()} fallo="errores.cambio" ocupado />);
    expect(screen.getByText(es.errores.cambio)).toBeTruthy();
    expect(screen.getByRole('button', { name: propio.plan.marcar })).toBeDisabled();
  });

  it('el hueco del grupo va lo primero', () => {
    renderizar(<UnPlan delGrupo={<UnPlan />} />);
    expect(screen.getAllByText(propio.plan.leida)).toHaveLength(2);
  });
});

describe('todas las lecturas', () => {
  it('se abren por donde se va, y lo leído y lo de ahora se distinguen', async () => {
    const alAbrir = jest.fn();
    const alMirar = jest.fn<void, [ComoSeMiraban]>();
    renderizar(<LasLecturas alAbrir={alAbrir} alMirar={alMirar} />);

    // Judas está abierto porque es por donde va. Rut, recogido, dice lo que se lleva.
    expect(screen.getByText(/Mañana · Vas por aquí/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Rut.*4 leídas/ })).not.toBeExpanded();
    expect(screen.queryByText('Rut 1')).toBeNull();
    await tocar(/^Judas 1/);
    expect(alAbrir).toHaveBeenLastCalledWith(5);

    await tocar(/^Rut/);
    expect(alMirar).toHaveBeenLastCalledWith({ manera: 'porLibro', abierto: 'RUT/0' });
    sinReproches();
  });

  it('por mes, y también las de otro libro', async () => {
    const alMirar = jest.fn<void, [ComoSeMiraban]>();
    const { rerender } = renderizar(<LasLecturas alMirar={alMirar} />);
    await act(async () => void fireEvent.press(screen.getByText(propio.lecturas.porMes)));
    expect(alMirar).toHaveBeenLastCalledWith({ manera: 'porMes' });

    rerender(<LasLecturas como={{ manera: 'porMes' }} />);
    expect(screen.getByRole('button', { name: /^Agosto de 2026/ })).toBeExpanded();
    expect(screen.getByText('Rut 1')).toBeTruthy();
    expect(screen.getByText('Judas 1')).toBeTruthy();
  });

  it('las que se saltaron son para cuando se quiera, y no una deuda', () => {
    const plan = planPorDentroDePrueba({ diaActual: 5 }, [diaDePrueba(1, AYER)]);
    renderizar(<LasLecturas plan={plan} como={{ manera: 'porMes', abierto: '' }} />);
    expect(screen.getByRole('button', { name: propio.lecturas.cuandoQuieras })).toBeExpanded();
    expect(screen.getByText('Rut 2')).toBeTruthy();
    sinReproches();
  });
});

describe('ajustar', () => {
  const montar = (extra: Partial<Parameters<typeof PantallaAjustarPlan>[0]> = {}) => {
    const alGuardar = jest.fn(async (_ajustes: AjustesPorGuardar) => undefined);
    renderizar(
      <PantallaAjustarPlan
        plan={planPorDentroDePrueba({ diaActual: 2 }, [diaDePrueba(1, AYER)])}
        hoy={HOY}
        avisos={AVISOS}
        alGuardar={alGuardar}
        alCambiarEstado={async () => undefined}
        alBorrar={async () => undefined}
        alVolver={nada}
        {...extra}
      />,
    );
    return alGuardar;
  };
  const elegir = async (nombre: string | RegExp) =>
    act(async () => void fireEvent.press(screen.getByRole('radio', { name: nombre })));

  it('dejarlo como está es lo primero, y guardar no reparte nada', async () => {
    const alGuardar = montar();
    expect(screen.getByRole('radio', { name: new RegExp(propio.ajustar.igual) })).toBeChecked();
    expect(screen.getByText('Terminas hacia el 13 de agosto de 2026')).toBeTruthy();
    await tocar(es.comun.guardar);
    expect(alGuardar).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Rut y Judas, sin prisa', lecturas: null, aviso: null }),
    );
    sinReproches();
  });

  it('más deprisa enseña cómo quedaría, y lo leído no se toca', async () => {
    const alGuardar = montar();
    await elegir(new RegExp(propio.ajustar.alDia));
    await tocar(/más/i);
    expect(screen.getByText('Terminas hacia el 11 de agosto de 2026')).toBeTruthy();
    expect(screen.getByText(propio.ajustar.loLeido)).toBeTruthy();
    await tocar(es.comun.guardar);
    expect(alGuardar.mock.lastCall?.[0].lecturas).toEqual(['RUT 1', 'RUT 2-3', 'RUT 4|JUD 1']);
  });

  it('sin ningún día no se puede guardar, y se dice qué hacer', async () => {
    montar({
      plan: planPorDentroDePrueba({ propio: planPropioDePrueba({ dias: [3] }), dias: [3] }),
    });
    // El nombre dice también de qué es: sin ver la pantalla, «miércoles» solo no dice nada.
    await tocar(/: miércoles$/i);
    expect(screen.getByText(propio.crear.sinDias)).toBeTruthy();
    expect(screen.getByRole('button', { name: es.comun.guardar })).toBeDisabled();
  });

  it('en el de un grupo las lecturas las lleva el grupo', () => {
    const grupo = {
      id: 'g1',
      empieza: '2026-08-01',
      dias: [1, 2, 3, 4, 5, 6, 7],
      descansos: [],
      comparto: false,
    };
    montar({ plan: planPorDentroDePrueba({ propio: planPropioDePrueba({ grupo }) }) });
    expect(screen.getByText(propio.ajustar.delGrupo)).toBeTruthy();
    expect(screen.queryByText(propio.ajustar.ritmo)).toBeNull();
  });

  it('si no se guarda, se dice y sigue todo puesto', async () => {
    montar({ alGuardar: () => Promise.reject(new Error('disco lleno')) });
    fireEvent.changeText(screen.getByLabelText(propio.crear.nombre), 'Con mi hermana');
    await tocar(es.comun.guardar);
    expect(screen.getByText(es.errores.guardar)).toBeTruthy();
    expect(screen.getByLabelText(propio.crear.nombre).props.value).toBe('Con mi hermana');
  });
});

describe('un plan terminado', () => {
  const montar = (extra: Partial<Parameters<typeof PantallaPlanTerminado>[0]> = {}) =>
    renderizar(
      <PantallaPlanTerminado
        plan={terminado()}
        sePuedeRepetir
        guardado={false}
        ocupado={false}
        fallo={null}
        alAbrir={nada}
        alVerTodas={nada}
        alGuardarEnMemorial={nada}
        alRepetir={nada}
        alCrearOtro={nada}
        alBorrar={nada}
        alVolver={nada}
        {...extra}
      />,
    );

  it('dice de cuándo a cuándo, lo que se lleva y lo que se escribió', async () => {
    const alAbrir = jest.fn();
    montar({ alAbrir });
    for (const name of [es.planes.posicion.completado, 'Rut y Judas, sin prisa']) {
      expect(screen.getByRole('header', { name })).toBeTruthy();
    }
    expect(screen.getByText('Del 3 de agosto de 2026 al 10 de agosto de 2026')).toBeTruthy();
    expect(screen.getByText('5 lecturas · 5 capítulos')).toBeTruthy();
    expect(screen.getByText('2 libros enteros: Rut y Judas')).toBeTruthy();
    // Lo que no se abre en este teléfono también se dice.
    expect(screen.getByText(es.planes.ilegible)).toBeTruthy();
    await tocar('Rut 1');
    expect(alAbrir).toHaveBeenLastCalledWith(1);
    sinReproches();
  });

  it('leído en un solo día no dice «del 10 al 10»', () => {
    const plan = planPorDentroDePrueba({ estado: 'completed', diaActual: 5 }, [
      diaDePrueba(1, ESTA_MANANA),
    ]);
    montar({ plan });
    expect(screen.getByText('El 10 de agosto de 2026')).toBeTruthy();
    expect(screen.queryByText(es.planes.loQueEscribiste)).toBeNull();
  });

  it('ya guardado en el Memorial no se ofrece otra vez: se va a verlo', async () => {
    const alGuardarEnMemorial = jest.fn();
    montar({ guardado: true, alGuardarEnMemorial });
    expect(screen.getByText(propio.fin.guardado)).toBeTruthy();
    expect(screen.queryByText(propio.fin.memorial)).toBeNull();
    await tocar(propio.fin.verRecuerdo);
    expect(alGuardarEnMemorial).toHaveBeenCalled();
  });

  it('si ya se está leyendo otra vez, no se ofrece repetirlo', () => {
    montar({ sePuedeRepetir: false });
    expect(screen.queryByText(propio.fin.repetir)).toBeNull();
    expect(screen.getByText(propio.fin.otro)).toBeTruthy();
  });

  it('borrarlo pregunta antes, y dice que va a la papelera', async () => {
    const alBorrar = jest.fn();
    montar({ alBorrar });
    await tocar(propio.ajustar.borrar);
    expect(alBorrar).not.toHaveBeenCalled();
    expect(screen.getByText(propio.ajustar.borrarPregunta)).toBeTruthy();
    await tocar(propio.ajustar.borrarConfirmar);
    expect(alBorrar).toHaveBeenCalled();
  });
});
