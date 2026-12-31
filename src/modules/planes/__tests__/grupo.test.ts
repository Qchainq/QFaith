// Por dónde va una lectura en grupo.
//
// Todos los teléfonos tienen que decir lo mismo sin preguntarse nada, así que lo que se
// comprueba con más ganas es la cuenta: contra otra hecha día a día, que tarda más y no se
// puede equivocar.
import { readFileSync } from 'node:fs';

import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';

import { contarDiasDeLectura, tocaLeer } from '../models/calendarioDelPlan';
import {
  comoAcabo,
  conDescanso,
  cuandoTerminaElGrupo,
  diaDeLaLectura,
  diaDeMirarla,
  dondeVaElGrupo,
  DIAS_POR_DELANTE,
  lecturasDelGrupoEntre,
  librosDelGrupo,
  librosQueTerminaElGrupo,
  llegaronA,
  voyConElGrupo,
  yaSeCuenta,
  type CalendarioDelGrupo,
} from '../models/grupo';
import {
  FORMA_DE_UNA_LECTURA,
  LARGO_DE_UNA_LECTURA,
  LARGO_DEL_NOMBRE,
  MAXIMO_DE_LECTURAS,
  TODOS_LOS_DIAS,
  type Descanso,
} from '../models/planPropio';
import { RUT_Y_JUDAS, azarCon } from './planesDePrueba';

const DE_LUNES_A_VIERNES = [1, 2, 3, 4, 5];

/** Rut y Judas, de lunes a viernes, desde el lunes 4 de enero de 2027. Acaba el viernes 8. */
const CALENDARIO: CalendarioDelGrupo = {
  empieza: '2027-01-04',
  dias: DE_LUNES_A_VIERNES,
  descansos: [],
  lecturas: RUT_Y_JUDAS,
};
const conDescansos = (...descansos: readonly Descanso[]): CalendarioDelGrupo => ({
  ...CALENDARIO,
  descansos,
});
/** El miércoles y el jueves. */
const DOS_DIAS: Descanso = { desde: '2027-01-06', hasta: '2027-01-07' };

describe('desde cuándo se cuenta lo que uno se lleva', () => {
  // Una a la semana, los lunes desde el 4 de enero.
  const semanal: CalendarioDelGrupo = { ...CALENDARIO, dias: [1] };

  it('de la de hoy, de las que ya pasaron y de las que vienen pronto', () => {
    const hasta = (dia: string) =>
      [1, 2, 3, 4, 5].filter((numero) => yaSeCuenta(semanal, numero, dia));
    expect(hasta('2027-01-04')).toEqual([1, 2, 3]);
    expect(hasta('2027-01-10')).toEqual([1, 2, 3]);
    expect(hasta('2027-06-01')).toEqual([1, 2, 3, 4, 5]);
    // Si falta un mes para empezar, todavía ninguna.
    expect(hasta('2026-12-04')).toEqual([]);
  });

  // Los mismos casos que `supabase/tests/44_lectura_en_grupo_a_prueba.sql`: la aplicación no
  // puede ofrecer algo que el servidor vaya a rechazar.
  it.each([
    ['2027-01-03', 0],
    ['2027-01-04', 1],
    ['2027-01-05', 1],
    ['2027-01-06', 1],
    ['2027-01-08', 2],
    ['2027-01-10', 2],
    ['2027-01-11', 3],
  ])('el %s el servidor cuenta %i, y aquí también', (dia, cuantas) => {
    const calendario = { ...conDescansos(DOS_DIAS), dias: [1, 3, 5] };
    expect(llegaronA(dondeVaElGrupo(calendario, dia))).toBe(cuantas);
  });

  it('el servidor deja un día más que la aplicación, por los husos', () => {
    const sql = readFileSync('supabase/migrations/0044_lectura_en_grupo_a_prueba.sql', 'utf8');
    const [, dias] = /c_dias_por_delante constant integer := (\d+)/.exec(sql) ?? [];
    expect(Number(dias)).toBe(DIAS_POR_DELANTE + 1);
  });
});

describe('cómo acabó', () => {
  // Un miércoles por la tarde: iban por la tercera de las cinco.
  const CERRADA = { cerrada: true, terminadaEn: '2027-01-06T17:00:00.000Z' };
  const MESES_DESPUES = '2027-04-10';
  const acabo = (dia: string) => {
    const donde = dondeVaElGrupo(CALENDARIO, dia);
    return [comoAcabo(CALENDARIO.lecturas, donde), llegaronA(donde)];
  };

  it('la que se cerró se queda en el día en que se cerró, aunque se mire meses después', () => {
    expect(diaDeMirarla(CERRADA, MESES_DESPUES)).toBe('2027-01-06');
    expect(acabo(diaDeMirarla(CERRADA, MESES_DESPUES))).toEqual(['aMedias', 3]);
  });

  it('la que sigue su calendario se mira hoy', () => {
    expect(diaDeMirarla({ cerrada: false, terminadaEn: null }, MESES_DESPUES)).toBe(MESES_DESPUES);
    expect(acabo(MESES_DESPUES)).toEqual(['entera', 5]);
  });

  it('cerrada el día de la última la leyeron entera, y antes de la primera, ninguna', () => {
    expect(acabo('2027-01-08')).toEqual(['entera', 5]);
    expect(acabo('2027-01-02')).toEqual(['sinEmpezar', 0]);
  });
});

describe('cuál lee hoy', () => {
  it('antes de empezar dice cuál es la primera y qué día', () => {
    expect(dondeVaElGrupo(CALENDARIO, '2026-12-30')).toEqual({
      clase: 'porEmpezar',
      pasadas: 0,
      numero: 1,
      dia: '2027-01-04',
    });
  });

  it('el día en que empieza, la primera; y cada día de lectura, la suya', () => {
    expect(dondeVaElGrupo(CALENDARIO, '2027-01-04')).toEqual({
      clase: 'hoy',
      pasadas: 0,
      numero: 1,
    });
    expect(dondeVaElGrupo(CALENDARIO, '2027-01-07')).toEqual({
      clase: 'hoy',
      pasadas: 3,
      numero: 4,
    });
  });

  it('si empieza un día en que no se lee, todavía está por empezar', () => {
    // El sábado 2: la primera es el lunes.
    const calendario = { ...CALENDARIO, empieza: '2027-01-02' };
    expect(dondeVaElGrupo(calendario, '2027-01-03')).toEqual({
      clase: 'porEmpezar',
      pasadas: 0,
      numero: 1,
      dia: '2027-01-04',
    });
  });

  it('un fin de semana dice la siguiente y cuándo es', () => {
    const calendario = { ...CALENDARIO, empieza: '2027-01-06' };
    expect(dondeVaElGrupo(calendario, '2027-01-09')).toEqual({
      clase: 'otroDia',
      pasadas: 3,
      numero: 4,
      dia: '2027-01-11',
      descanso: null,
    });
  });

  it('en un descanso dice cuál es, y con qué se vuelve', () => {
    expect(dondeVaElGrupo(conDescansos(DOS_DIAS), '2027-01-06')).toEqual({
      clase: 'otroDia',
      pasadas: 2,
      numero: 3,
      dia: '2027-01-08',
      descanso: DOS_DIAS,
    });
  });

  it('el último día todavía se lee, y al siguiente se ha terminado', () => {
    expect(dondeVaElGrupo(CALENDARIO, '2027-01-08')).toMatchObject({ clase: 'hoy', numero: 5 });
    const terminado = { clase: 'terminado', pasadas: 5, dia: '2027-01-08' };
    expect(dondeVaElGrupo(CALENDARIO, '2027-01-09')).toEqual(terminado);
    expect(dondeVaElGrupo(CALENDARIO, '2030-01-01')).toEqual(terminado);
  });
});

describe('los descansos', () => {
  it('mueven el calendario de todos lo que duran los días de lectura que tapan', () => {
    expect(cuandoTerminaElGrupo(CALENDARIO)).toBe('2027-01-08');
    // Dos días de lectura: del viernes 8 al martes 12.
    expect(cuandoTerminaElGrupo(conDescansos(DOS_DIAS))).toBe('2027-01-12');
  });

  it('uno de fin de semana no mueve nada', () => {
    const finde = { desde: '2027-01-09', hasta: '2027-01-10' };
    const calendario = { ...conDescansos(finde), empieza: '2027-01-06' };
    expect(cuandoTerminaElGrupo(calendario)).toBe(
      cuandoTerminaElGrupo({ ...calendario, descansos: [] }),
    );
  });

  it('puesto después de que pasara, lo de ese día vuelve a tocar', () => {
    // El jueves iban por la cuarta. Se dice que el martes no se leyó: hoy es la tercera.
    const elMartes = { desde: '2027-01-05', hasta: '2027-01-05' };
    expect(dondeVaElGrupo(CALENDARIO, '2027-01-07')).toMatchObject({ numero: 4 });
    expect(dondeVaElGrupo(conDescansos(elMartes), '2027-01-07')).toMatchObject({ numero: 3 });
  });

  it('antes de decidirlo se ve cómo quedaría, y los que se pisan se juntan', () => {
    const uno = { desde: '2027-03-22', hasta: '2027-03-28' };
    const verano = { desde: '2027-08-01', hasta: '2027-08-15' };
    expect(conDescanso([verano], uno)).toEqual([uno, verano]);
    expect(conDescanso([uno, verano], uno)).toEqual([uno, verano]);
    expect(conDescanso([uno, verano], { desde: '2027-03-28', hasta: '2027-04-02' })).toEqual([
      { desde: '2027-03-22', hasta: '2027-04-02' },
      verano,
    ]);
    expect(conDescanso([uno, verano], { desde: '2027-03-25', hasta: '2027-08-01' })).toEqual([
      { desde: '2027-03-22', hasta: '2027-08-15' },
    ]);
    // Seguidos no es pisarse: son dos, y se quitan por separado.
    expect(conDescanso([uno], { desde: '2027-03-29', hasta: '2027-03-30' })).toHaveLength(2);
  });
});

describe('las de una semana', () => {
  it('las que caen entre dos días, cada una con el suyo', () => {
    const calendario = { ...conDescansos(DOS_DIAS), empieza: '2027-01-05' };
    expect(lecturasDelGrupoEntre(calendario, '2027-01-04', '2027-01-10')).toEqual([
      { numero: 1, dia: '2027-01-05' },
      { numero: 2, dia: '2027-01-08' },
    ]);
    expect(lecturasDelGrupoEntre(calendario, '2027-01-11', '2027-01-17')).toEqual([
      { numero: 3, dia: '2027-01-11' },
      { numero: 4, dia: '2027-01-12' },
      { numero: 5, dia: '2027-01-13' },
    ]);
  });

  it('ninguna antes de empezar, después de acabar o en una semana de descanso', () => {
    expect(lecturasDelGrupoEntre(CALENDARIO, '2026-12-28', '2027-01-03')).toEqual([]);
    expect(lecturasDelGrupoEntre(CALENDARIO, '2027-01-11', '2027-01-17')).toEqual([]);
    const semana = { desde: '2027-01-04', hasta: '2027-01-10' };
    expect(lecturasDelGrupoEntre(conDescansos(semana), semana.desde, semana.hasta)).toEqual([]);
  });
});

describe('¿voy con el grupo?', () => {
  const hoy = dondeVaElGrupo(CALENDARIO, '2027-01-06');
  const yo = (actual: number | null, ...leidas: number[]) => ({ actual, leidas: new Set(leidas) });

  it('sí, si me toca la suya o ya la he leído', () => {
    expect(voyConElGrupo(hoy, yo(3, 1, 2))).toBe(true);
    expect(voyConElGrupo(hoy, yo(4, 1, 2, 3))).toBe(true);
    // Lo saltado no cuenta: se ha ido con el grupo, que es lo que se ofrece.
    expect(voyConElGrupo(hoy, yo(3))).toBe(true);
  });

  it('no, si voy por otra, y da igual hacia qué lado', () => {
    expect(voyConElGrupo(hoy, yo(2, 1))).toBe(false);
    expect(voyConElGrupo(hoy, yo(5))).toBe(false);
  });

  it('un día sin lectura cuenta la siguiente', () => {
    const sabado = dondeVaElGrupo({ ...CALENDARIO, empieza: '2027-01-06' }, '2027-01-09');
    expect(voyConElGrupo(sabado, yo(4, 1, 2, 3))).toBe(true);
    expect(voyConElGrupo(sabado, yo(3, 1, 2))).toBe(false);
  });

  it('al terminar, si también he terminado', () => {
    const terminado = dondeVaElGrupo(CALENDARIO, '2027-02-01');
    expect(voyConElGrupo(terminado, yo(null, 1, 2, 3, 4, 5))).toBe(true);
    expect(voyConElGrupo(terminado, yo(5, 1, 2, 3, 4))).toBe(false);
  });
});

describe('por qué libro va', () => {
  it('cada libro, en el orden en que se empieza, con lo que lleva', () => {
    expect(librosDelGrupo(RUT_Y_JUDAS, 3)).toEqual([
      { libro: 'RUT', capitulos: 4, pasados: 3 },
      { libro: 'JUD', capitulos: 1, pasados: 0 },
    ]);
  });

  it('un capítulo que se lee dos veces es uno', () => {
    expect(librosDelGrupo(['PSA 23', 'JUD 1|PSA 23', 'PSA 24'], 2)).toEqual([
      { libro: 'PSA', capitulos: 2, pasados: 1 },
      { libro: 'JUD', capitulos: 1, pasados: 1 },
    ]);
  });

  it('dice cuál se termina, y solo el día en que se termina', () => {
    expect(RUT_Y_JUDAS.map((_, i) => librosQueTerminaElGrupo(RUT_Y_JUDAS, i + 1))).toEqual([
      [],
      [],
      [],
      ['RUT'],
      ['JUD'],
    ]);
    // Volver a leer uno ya terminado no lo termina otra vez.
    expect(librosQueTerminaElGrupo(['JUD 1', 'JUD 1'], 2)).toEqual([]);
    // Dos a la vez.
    expect(librosQueTerminaElGrupo(['RUT 1-3', 'RUT 4|JUD 1'], 2)).toEqual(['RUT', 'JUD']);
  });

  it('de unos capítulos sueltos no dice que se haya terminado el libro', () => {
    expect(librosQueTerminaElGrupo(['PSA 1-10', 'PSA 11-20'], 2)).toEqual([]);
  });
});

// ── La cuenta, contra otra hecha día a día ───────────────────────────────

function calendarioAlAzar(semilla: number): CalendarioDelGrupo {
  const azar = azarCon(semilla);
  const empieza = moverDia('2027-01-01', azar.entero(0, 800));
  let descansos: readonly Descanso[] = [];
  for (let i = azar.entero(0, 12); i > 0; i -= 1) {
    // Alguno empieza antes que la lectura, y varios se pisan.
    const desde = moverDia(empieza, azar.entero(-10, 250));
    descansos = conDescanso(descansos, { desde, hasta: moverDia(desde, azar.entero(0, 40)) });
  }
  return {
    empieza,
    dias: azar.algunas(TODOS_LOS_DIAS),
    descansos,
    lecturas: Array.from({ length: azar.entero(1, 90) }, (_, i) => `PSA ${i + 1}`),
  };
}

it.each(Array.from({ length: 150 }, (_, semilla) => semilla))(
  'cualquier calendario cuadra con el de ir día a día (%i)',
  (semilla) => {
    const calendario = calendarioAlAzar(semilla);
    const total = calendario.lecturas.length;

    const aMano: string[] = [];
    for (let dia = calendario.empieza; aMano.length < total; dia = moverDia(dia, 1)) {
      if (tocaLeer(dia, calendario)) aMano.push(dia);
    }
    expect(aMano.map((_, i) => diaDeLaLectura(calendario, i + 1))).toEqual(aMano);

    const ultimo = aMano.at(-1) ?? '';
    expect(cuandoTerminaElGrupo(calendario)).toBe(ultimo);
    expect(
      lecturasDelGrupoEntre(calendario, moverDia(calendario.empieza, -5), moverDia(ultimo, 5)),
    ).toEqual(aMano.map((dia, i) => ({ numero: i + 1, dia })));

    for (
      let dia = moverDia(calendario.empieza, -9);
      dia <= moverDia(ultimo, 9);
      dia = moverDia(dia, 1)
    ) {
      const donde = dondeVaElGrupo(calendario, dia);
      const suya = aMano.indexOf(dia);
      expect(donde.pasadas).toBe(aMano.filter((uno) => uno < dia).length);
      expect(donde.clase === 'hoy' ? donde.numero : 0).toBe(suya + 1);
      if (donde.clase === 'porEmpezar' || donde.clase === 'otroDia') {
        expect(donde.dia).toBe(aMano[donde.numero - 1]);
        expect(donde.dia > dia).toBe(true);
      }
      expect(donde.clase === 'terminado').toBe(dia > ultimo);
    }
  },
);

it('toda la Biblia los sábados, y cada día del año, no se hacen esperar', () => {
  const lecturas = Array.from({ length: MAXIMO_DE_LECTURAS }, () => 'PSA 1');
  const calendario = { empieza: '2027-01-02', dias: [6], descansos: [DOS_DIAS], lecturas };
  const termina = cuandoTerminaElGrupo(calendario);

  expect(diaDeLaSemanaDe(termina)).toBe(6);
  expect(contarDiasDeLectura(calendario.empieza, termina, calendario)).toBe(MAXIMO_DE_LECTURAS);
  expect(dondeVaElGrupo(calendario, moverDia(termina, 1))).toEqual({
    clase: 'terminado',
    pasadas: MAXIMO_DE_LECTURAS,
    dia: termina,
  });
});

it('lo que cabe en un plan a medida es lo que admite la base de datos', () => {
  // Si una de las dos cambia sola, hay planes que se hacen y no se pueden proponer al grupo.
  const sql = readFileSync('supabase/migrations/0038_lectura_en_grupo.sql', 'utf8');
  const enSql = FORMA_DE_UNA_LECTURA.source.replaceAll('\\d', '[0-9]');

  expect(sql).toContain(`una ~ '${enSql}'`);
  expect(sql).toContain(`length(una) <= ${LARGO_DE_UNA_LECTURA}`);
  expect(sql).toContain(`cardinality(readings) between 1 and ${MAXIMO_DE_LECTURAS}`);
  expect(sql).toContain(`length(trim(title)) between 1 and ${LARGO_DEL_NOMBRE}`);
});
