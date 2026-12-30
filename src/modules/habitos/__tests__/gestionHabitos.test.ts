// La regla que define este módulo: se cuenta lo cumplido, nunca lo fallado
// (invariante 12). Estas pruebas la fijan para que no se erosione.
import { esErrorApp } from '@shared/errores/erroresApp';

import { cumplidosRecientes, fechaDeHoy, LARGO_DE_LA_NOTA, type Habito } from '../models/habito';
import type { RepositorioHabitos } from '../repositories/repositorioHabitos';
import {
  alternarDia,
  anotarComoFue,
  guardarHabito,
  pausarHabito,
  resumirHabito,
} from '../use-cases/gestionHabitos';

function repositorioFalso(dias: string[] = []) {
  const marcados = new Set(dias);
  const guardar = jest.fn(async (borrador: unknown) => borrador);
  const repositorio = {
    guardar,
    diasCumplidos: jest.fn(async () => [...marcados].sort((a, b) => b.localeCompare(a))),
    marcarCumplido: jest.fn(async ({ fecha }: { fecha: string }) => {
      marcados.add(fecha);
      return { id: 'r', habitoId: 'h', fecha, nota: '' };
    }),
    deshacerCumplido: jest.fn(async (_id: string, fecha: string) => {
      marcados.delete(fecha);
    }),
    listar: jest.fn(),
    obtener: jest.fn(),
    eliminar: jest.fn(),
  } as unknown as RepositorioHabitos;
  return { repositorio, guardar, marcados };
}

const VALIDO = {
  titulo: 'Leer diez minutos',
  descripcion: '',
  categoria: 'lectura' as const,
  frecuencia: 'daily' as const,
  configuracion: { dias: [1, 2, 3, 4, 5] },
  fechaInicio: '2026-08-01',
};

describe('pausar', () => {
  const DE_LA_LISTA = { id: 'h', activo: true, titulo: 'Leer', descripcion: '', fechaFin: null };

  it('solo cambia eso: lo que se corrigió en otro teléfono se queda', async () => {
    const { repositorio, guardar } = repositorioFalso();
    jest.mocked(repositorio.obtener).mockResolvedValue({
      ...DE_LA_LISTA,
      titulo: 'Leer despacio',
      descripcion: 'Sin prisa.',
    } as Habito);

    await pausarHabito(repositorio, DE_LA_LISTA);

    expect(guardar).toHaveBeenCalledWith({
      id: 'h',
      titulo: 'Leer despacio',
      descripcion: 'Sin prisa.',
      activo: false,
    });
  });

  it('retomar uno que llegó a su último día le quita la fecha, o seguiría terminado', async () => {
    const { repositorio, guardar } = repositorioFalso();
    const terminado = { ...DE_LA_LISTA, fechaFin: '2026-12-24' };
    jest.mocked(repositorio.obtener).mockResolvedValue(terminado as Habito);

    await pausarHabito(repositorio, terminado, '2026-12-30');

    expect(guardar).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'h', activo: true, fechaFin: null }),
    );
  });

  it('si ya no está, se dice: escribirlo lo traería de vuelta', async () => {
    const { repositorio, guardar } = repositorioFalso();
    jest.mocked(repositorio.obtener).mockResolvedValue(null);

    await expect(pausarHabito(repositorio, DE_LA_LISTA)).rejects.toMatchObject({
      claveMensaje: 'notificaciones.apertura.noExiste',
    });
    expect(guardar).not.toHaveBeenCalled();
  });
});

describe('guardar', () => {
  it('exige un título', async () => {
    const { repositorio, guardar } = repositorioFalso();

    await guardarHabito(repositorio, { ...VALIDO, titulo: '   ' }).catch((error: unknown) => {
      expect(esErrorApp(error)).toBe(true);
      if (!esErrorApp(error)) return;
      expect(error.claveMensaje).toBe('habitos.errores.tituloVacio');
    });
    expect.hasAssertions();
    expect(guardar).not.toHaveBeenCalled();
  });

  it('acepta un hábito sin descripción ni categoría', async () => {
    const { repositorio, guardar } = repositorioFalso();

    await guardarHabito(repositorio, { ...VALIDO, descripcion: '', categoria: null });

    expect(guardar).toHaveBeenCalled();
  });

  it('uno nuevo empieza hoy; editarlo no cambia lo que no se menciona', async () => {
    // Al corregir un título se movía la fecha de inicio a hoy y se borraban
    // los días elegidos, y con ellos el día en que avisa.
    const { repositorio, guardar } = repositorioFalso();
    const texto = { titulo: ' Leer ', descripcion: '' };

    await guardarHabito(repositorio, texto);
    await guardarHabito(repositorio, { ...texto, id: 'h' });

    expect(guardar).toHaveBeenNthCalledWith(1, {
      titulo: 'Leer',
      descripcion: '',
      fechaInicio: fechaDeHoy(),
    });
    expect(guardar).toHaveBeenNthCalledWith(2, { id: 'h', titulo: 'Leer', descripcion: '' });
  });

  it('el recordatorio llega al repositorio', async () => {
    const { repositorio, guardar } = repositorioFalso();
    const aviso = { recordatorioActivo: true, horaRecordatorio: '08:00' };

    await guardarHabito(repositorio, { ...VALIDO, ...aviso });

    expect(guardar).toHaveBeenCalledWith(expect.objectContaining(aviso));
  });

  it.each([null, '25:00', '8'])('no guarda un recordatorio sin hora válida (%s)', async (hora) => {
    const { repositorio, guardar } = repositorioFalso();

    await expect(
      guardarHabito(repositorio, { ...VALIDO, recordatorioActivo: true, horaRecordatorio: hora }),
    ).rejects.toMatchObject({ claveMensaje: 'habitos.errores.horaInvalida' });
    expect(guardar).not.toHaveBeenCalled();
  });
});

describe('alternar un día', () => {
  it('marca si no estaba y devuelve true', async () => {
    const { repositorio, marcados } = repositorioFalso();

    await expect(alternarDia(repositorio, { habitoId: 'h', hoy: '2026-08-02' })).resolves.toBe(
      true,
    );
    expect(marcados.has('2026-08-02')).toBe(true);
  });

  it('desmarca si ya estaba y devuelve false', async () => {
    const { repositorio, marcados } = repositorioFalso(['2026-08-02']);

    await expect(alternarDia(repositorio, { habitoId: 'h', hoy: '2026-08-02' })).resolves.toBe(
      false,
    );
    expect(marcados.has('2026-08-02')).toBe(false);
  });

  it('uno de antes, sin tocar el de hoy', async () => {
    const { repositorio, marcados } = repositorioFalso(['2026-08-02']);

    await alternarDia(repositorio, { habitoId: 'h', fecha: '2026-07-31', hoy: '2026-08-02' });
    expect([...marcados].sort()).toEqual(['2026-07-31', '2026-08-02']);
  });

  it.each(['2026-08-03', '2026-02-30', 'ayer'])('%s no se puede anotar', async (fecha) => {
    const { repositorio, marcados } = repositorioFalso();

    await expect(
      alternarDia(repositorio, { habitoId: 'h', fecha, hoy: '2026-08-02' }),
    ).rejects.toMatchObject({ claveMensaje: 'habitos.errores.fechaInvalida' });
    expect(marcados.size).toBe(0);
  });
});

describe('contar cómo fue', () => {
  const contar = (repositorio: RepositorioHabitos, cambios: { fecha?: string; nota?: string }) =>
    anotarComoFue(repositorio, {
      habitoId: 'h',
      fecha: '2026-08-01',
      nota: ' El salmo 23. ',
      hoy: '2026-08-02',
      ...cambios,
    });

  it('se guarda con su día, sin los espacios de los lados', async () => {
    const { repositorio } = repositorioFalso(['2026-08-01']);

    await contar(repositorio, {});

    expect(repositorio.marcarCumplido).toHaveBeenCalledWith({
      habitoId: 'h',
      fecha: '2026-08-01',
      nota: 'El salmo 23.',
    });
  });

  it('ni de mañana, ni más largo de lo que cabe', async () => {
    const { repositorio } = repositorioFalso();

    await expect(contar(repositorio, { fecha: '2026-08-03' })).rejects.toMatchObject({
      claveMensaje: 'habitos.errores.fechaInvalida',
    });
    await expect(
      contar(repositorio, { nota: 'a'.repeat(LARGO_DE_LA_NOTA + 1) }),
    ).rejects.toMatchObject({ claveMensaje: 'habitos.errores.notaLarga' });
    expect(repositorio.marcarCumplido).not.toHaveBeenCalled();
  });
});

describe('resumen', () => {
  it('cuenta los días cumplidos de la ventana', async () => {
    const { repositorio } = repositorioFalso(['2026-08-02', '2026-08-01', '2026-07-30']);

    const resumen = await resumirHabito(repositorio, { habitoId: 'h', hoy: '2026-08-02' });

    expect(resumen.cumplidos).toBe(3);
    expect(resumen.cumplidoHoy).toBe(true);
    expect(resumen.ventana).toBe(30);
  });

  it('de la última semana, los días en que se hizo y ninguno más', async () => {
    const { repositorio } = repositorioFalso(['2026-08-02', '2026-07-27', '2026-07-26']);

    const { ultimos } = await resumirHabito(repositorio, { habitoId: 'h', hoy: '2026-08-02' });

    // El 26 de julio fue hace siete días: ya es de la semana anterior.
    expect(ultimos).toEqual(['2026-08-02', '2026-07-27']);
  });

  it('no expone en ningún campo los días no cumplidos', async () => {
    // No es una cuestión de redacción: el dato no se calcula. Una racha
    // punitiva no se puede construir a partir de este resumen.
    const { repositorio } = repositorioFalso(['2026-08-02']);

    const resumen = await resumirHabito(repositorio, { habitoId: 'h', hoy: '2026-08-02' });

    expect(Object.keys(resumen).sort()).toEqual(['cumplidoHoy', 'cumplidos', 'ultimos', 'ventana']);
    expect(JSON.stringify(resumen)).not.toMatch(/fallad|perdid|racha|streak/i);
  });

  it('un hábito recién creado no arrastra ninguna deuda', async () => {
    const { repositorio } = repositorioFalso();

    const resumen = await resumirHabito(repositorio, { habitoId: 'h', hoy: '2026-08-02' });

    expect(resumen.cumplidos).toBe(0);
    expect(resumen.cumplidoHoy).toBe(false);
  });
});

describe('recuento de la ventana', () => {
  it('deja fuera lo anterior a la ventana', () => {
    const dias = ['2026-08-02', '2026-07-04', '2026-06-01'];

    expect(cumplidosRecientes(dias, '2026-08-02', 30)).toBe(2);
  });

  it('no cuenta días futuros', () => {
    expect(cumplidosRecientes(['2026-09-01'], '2026-08-02', 30)).toBe(0);
  });

  it('incluye el propio día de hoy', () => {
    expect(cumplidosRecientes(['2026-08-02'], '2026-08-02', 1)).toBe(1);
  });
});
