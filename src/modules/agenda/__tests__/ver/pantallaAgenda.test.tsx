// Mirar la agenda: el día como un día, por partes de la vida, y las tareas en su orden.
import { screen, waitFor } from '@testing-library/react-native';

import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import es from '@shared/i18n/locales/es.json';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';

import { TAREA } from '../enMemoria';
import {
  marcar,
  prepararAgenda,
  pulsar,
  vaAntes,
  verComo,
  type AgendaDePrueba,
} from './agendaMontada';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));

const { agenda: textos } = es;
const { ver, vistas, tareas } = textos;
const HOY = '2026-12-29';
const MANANA = '2026-12-30';
let agenda: AgendaDePrueba;
beforeEach(async () => {
  agenda = await prepararAgenda();
});
afterEach(() => jest.useRealTimers());

const verSolo = async (parte: string): Promise<void> => {
  await pulsar(ver.filtro.abrir);
  await pulsar(`${ver.filtro.nombre}: ${parte}`);
};
const QUE_VER = new RegExp(`^${ver.filtro.nombre}: `);

describe('el día', () => {
  it('quien solo apunta sus citas ve la agenda de siempre', async () => {
    await agenda.apuntar({ titulo: 'Café', fecha: HOY, hora: '17:00', horaFin: '18:00' });
    agenda.montar();
    expect(await screen.findByRole('button', { name: '17:00, Café' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: ver.filtro.abrir })).toBeNull();
    expect(screen.queryAllByRole('button', { name: QUE_VER })).toHaveLength(0);
    expect(screen.queryByText(/sin decir/)).toBeNull();
    expect(screen.queryByText(ver.choque.asi)).toBeNull();
  });

  it('dice cuándo salir, y un rato apartado no parece una cita', async () => {
    await agenda.apuntar({ titulo: 'Médico', fecha: HOY, hora: '17:00', traslado: 25 });
    await agenda.apuntar({ titulo: 'Orar', fecha: HOY, hora: '12:00', bloque: 'oracion' });
    agenda.montar();
    expect(await screen.findByText('Sal a las 16:35')).toBeTruthy();
    const rato = screen.getByRole('button', { name: '12:00, Orar' });
    expect(rato.props.accessibilityHint).toMatch(/^Apartado/);
  });

  it('un hueco libre abre el formulario con esa hora puesta', async () => {
    await agenda.apuntar({ titulo: 'Café', fecha: HOY, hora: '12:00', horaFin: '13:00' });
    agenda.montar();
    const [primero] = await screen.findAllByRole('button', { name: /^Apuntar algo de/ });
    expect(primero?.props.accessibilityLabel).toBe('Apuntar algo de 10:00 – 12:00');
    await pulsar('Apuntar algo de 10:00 – 12:00');
    expect(await screen.findByRole('button', { name: 'Hora: 10:00 – 11:00' })).toBeTruthy();
  });

  it('lo que se junta se dice en una línea, y dicho que está bien no se repite', async () => {
    await agenda.apuntar({ titulo: 'Ensayo', fecha: HOY, hora: '17:00', horaFin: '18:00' });
    await agenda.apuntar({ titulo: 'Café', fecha: HOY, hora: '17:30', horaFin: '18:30' });
    agenda.montar();
    const linea = 'Se juntan «Ensayo» y «Café»';
    await pulsar(linea);
    expect(await screen.findByText(/^«Ensayo» y «Café» coinciden 30 min\./)).toBeTruthy();
    await pulsar(ver.choque.asi);
    await esperarQueSeVaya(() => screen.queryByText(linea));
    const { todos } = await agenda.organizado();
    expect(todos).toMatchObject([{ clase: 'dia', dia: HOY, aSabiendas: [expect.any(String)] }]);
  });

  it('desde el choque se cambia la que se quiera, y vuelve a su día', async () => {
    await agenda.apuntar({ titulo: 'Ensayo', fecha: HOY, hora: '17:00', horaFin: '18:00' });
    await agenda.apuntar({ titulo: 'Café', fecha: HOY, hora: '17:30', horaFin: '18:30' });
    agenda.montar();
    await pulsar('Se juntan «Ensayo» y «Café»');
    await pulsar('Café');
    expect(await screen.findByRole('button', { name: 'Hora: 17:30 – 18:30' })).toBeTruthy();
  });

  it('lo que más importa sale arriba, y lo que no tiene hora no se repite', async () => {
    const llamar = await agenda.apuntar({ ...TAREA, titulo: 'Llamar a Ana', fecha: HOY });
    await agenda.apuntar({ ...TAREA, titulo: 'Barrer', fecha: HOY });
    await agenda.organizar({
      clase: 'dia',
      dia: HOY,
      importantes: [`tarea:${llamar.id}:${HOY}`],
      preparado: true,
      repasado: false,
    });
    agenda.montar();
    expect(await screen.findByText(ver.importa.hoy)).toBeTruthy();
    expect(screen.getAllByText('Llamar a Ana')).toHaveLength(1);
    expect(vaAntes('Llamar a Ana', 'Barrer')).toBe(true);
  });
});

describe('por partes de la vida', () => {
  it('se ve solo una, se dice lo que queda fuera y se quita de un toque', async () => {
    await agenda.apuntar({ titulo: 'Culto', fecha: HOY, hora: '19:00', ambito: 'ministerio' });
    await agenda.apuntar({ titulo: 'Cena', fecha: HOY, hora: '21:00', ambito: 'familia' });
    agenda.montar();
    expect(await screen.findByText('Culto')).toBeTruthy();
    // Hasta que se pide no ocupa sitio.
    expect(screen.queryAllByRole('button', { name: QUE_VER })).toHaveLength(0);
    await verSolo('Familia');
    expect(screen.getAllByRole('button', { name: QUE_VER })).toHaveLength(3);

    expect(screen.queryByText('Culto')).toBeNull();
    expect(screen.getByText('Cena')).toBeTruthy();
    expect(screen.getByText('Solo ves «Familia»')).toBeTruthy();
    expect(screen.getByText(/^Hay 1 cosa más de otra parte/)).toBeTruthy();
    await pulsar('Solo ves «Familia»');
    expect(await screen.findByText('Culto')).toBeTruthy();
    // El botón de arriba también lo quita.
    await pulsar(`${ver.filtro.nombre}: Familia`);
    expect(screen.queryByText('Culto')).toBeNull();
    await pulsar(ver.filtro.abrir);
    expect(await screen.findByText('Culto')).toBeTruthy();
    expect(screen.queryAllByRole('button', { name: QUE_VER })).toHaveLength(0);
  });

  it('vale para todas las vistas, y sin nada suyo no dice que el día esté libre', async () => {
    await agenda.apuntar({ titulo: 'Culto', fecha: HOY, hora: '19:00', ambito: 'ministerio' });
    await agenda.apuntar({ ...TAREA, titulo: 'Recoger a los niños', ambito: 'familia' });
    agenda.montar();
    await verSolo('Familia');
    for (const vista of ['dia', 'semana', 'mes'] as const) {
      await verComo(vistas[vista]);
      expect(await screen.findByText('No hay nada de «Familia» aquí.')).toBeTruthy();
      expect(screen.queryByText(textos.vacio.dia.titulo)).toBeNull();
    }
    await verComo(vistas.tareas);
    expect(await screen.findByText('Recoger a los niños')).toBeTruthy();
  });

  it('los choques se miran con todo, también con una parte sola', async () => {
    await agenda.apuntar({ titulo: 'Culto', fecha: HOY, hora: '19:00', ambito: 'ministerio' });
    await agenda.apuntar({ titulo: 'Cena', fecha: HOY, hora: '19:30', ambito: 'familia' });
    agenda.montar();
    await verSolo('Familia');
    expect(await screen.findByText(/[Ss]e junte?a?n «Culto» y «Cena»/)).toBeTruthy();
  });

  it('se dice de qué es lo que no lo decía, una detrás de otra, y se guarda', async () => {
    await agenda.apuntar({ titulo: 'Cena', fecha: HOY, hora: '21:00', ambito: 'familia' });
    await agenda.apuntar({ titulo: 'Ensayo', fecha: HOY, hora: '12:00' });
    await agenda.apuntar({ titulo: 'Médico', fecha: HOY, hora: '15:00' });
    agenda.montar();
    await verSolo('Familia');
    await pulsar('2 cosas sin decir de qué son');
    expect(await screen.findByText('1 de 2')).toBeTruthy();
    expect(screen.getByText('Ensayo')).toBeTruthy();
    await pulsar('Ministerio');
    expect(await screen.findByText('2 de 2')).toBeTruthy();
    await pulsar('Personal');
    await esperarQueSeVaya(() => screen.queryByText(ver.deQue.titulo));
    await esperarQueSeVaya(() => screen.queryByText(/sin decir de qué/));
    const { apuntes } = await agenda.apuntes();
    const ambitos = Object.fromEntries(apuntes.map(({ titulo, ambito }) => [titulo, ambito]));
    expect(ambitos).toEqual({ Cena: 'familia', Ensayo: 'ministerio', Médico: 'personal' });
  });
});

describe('las tareas', () => {
  it('lo que más corre va primero, y lo que espera a otra, aparte', async () => {
    const salon = await agenda.apuntar({ ...TAREA, titulo: 'Reservar', fecha: MANANA });
    await agenda.apuntar({
      ...TAREA,
      titulo: 'Pagar la luz',
      fecha: MANANA,
      prioridad: 'urgente',
      lleva: 15,
    });
    await agenda.apuntar({
      ...TAREA,
      titulo: 'Avisar a todos',
      fecha: MANANA,
      esperaA: [salon.id],
    });
    agenda.montar();
    await verComo(vistas.tareas);
    expect(await screen.findByText(tareas.esperan)).toBeTruthy();
    expect(vaAntes('Pagar la luz', 'Reservar')).toBe(true);
    expect(vaAntes(tareas.esperan, 'Avisar a todos')).toBe(true);
    expect(screen.getByText(/Espera a «Reservar»/)).toBeTruthy();
    expect(screen.getByText(/^Urgente · .*15 min/)).toBeTruthy();

    // Al hacer la que esperaba, se dice y se abre.
    await marcar('Reservar');
    await pulsar('Ya puedes empezar: Avisar a todos');
    expect(await screen.findByText('Avisar a todos')).toBeTruthy();
    expect(screen.queryByText(tareas.esperan)).toBeNull();
  });

  it('las de otro día se repasan desde aquí', async () => {
    await agenda.apuntar({ ...TAREA, titulo: 'Escribir a Luis', fecha: '2026-12-27' });
    agenda.montar();
    await verComo(vistas.tareas);
    await pulsar(tareas.repasarNombre);
    await waitFor(() => expect(screen.queryByRole('tab', { name: vistas.dia })).toBeNull());
    expect(await screen.findByText('Escribir a Luis')).toBeTruthy();
  });

  it('de una lista larga se ven las primeras, y el resto se pide', async () => {
    for (let i = 0; i < 35; i += 1) await agenda.apuntar({ ...TAREA, titulo: `Tarea ${i}` });
    agenda.montar();
    await verComo(vistas.tareas);
    expect(await screen.findAllByRole('checkbox')).toHaveLength(30);
    await pulsar('Ver 5 más');
    expect(screen.getAllByRole('checkbox')).toHaveLength(35);
  });
});
