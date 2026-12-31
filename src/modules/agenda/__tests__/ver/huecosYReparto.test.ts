import { inicializarI18n } from '@shared/i18n';

import { cuandoPuedo } from '../../use-cases/organizar/cuandoPuedo';
import { textoDeLosHuecos } from '../../use-cases/ver/compartirHuecos';
import { loQueHayDetras } from '../../use-cases/ver/semanaPorPartes';
import { dondeCon, enSusDias, LUNES, MARTES, MIERCOLES, renglon } from '../organizar/deEjemplo';

const i18n = inicializarI18n();
const { t } = i18n;
const tal = (hora: string) => hora;
afterEach(() => i18n.changeLanguage('es'));

it('de los ratos libres, solo los de la parte del día que se pide', () => {
  const donde = dondeCon([renglon({ hora: '10:00', horaFin: '16:00' })]);
  const entre = { desde: LUNES, hasta: LUNES, minutos: 60 };
  const [todo] = cuandoPuedo(donde, entre);
  const [tarde] = cuandoPuedo(donde, { ...entre, momento: 'tarde' });
  expect(todo?.ratos.length).toBeGreaterThan(1);
  expect(tarde?.ratos.every(({ desde, hasta }) => desde >= '16:00' && hasta <= '19:00')).toBe(true);
});

it('lo que se manda dice días y horas, y nada de lo apuntado', async () => {
  const dias = [
    { dia: MARTES, ratos: [{ desde: '10:00', hasta: '12:00' }] },
    {
      dia: MIERCOLES,
      ratos: [
        { desde: '09:00', hasta: '10:00' },
        { desde: '16:00', hasta: '18:00' },
      ],
    },
  ];
  expect(textoDeLosHuecos(t, 'es', tal, [])).toBe('');
  expect(textoDeLosHuecos(t, 'es', tal, dias.slice(0, 1))).toBe(
    'Puedo el martes 5 de enero, de 10:00 a 12:00.',
  );
  expect(textoDeLosHuecos(t, 'es', tal, dias)).toBe(
    [
      'Puedo estos días:',
      'Martes 5 de enero: de 10:00 a 12:00',
      'Miércoles 6 de enero: de 09:00 a 10:00 y de 16:00 a 18:00',
    ].join('\n'),
  );
  await i18n.changeLanguage('en');
  expect(textoDeLosHuecos(t, 'en', tal, dias.slice(0, 1))).toBe(
    'I’m free on Tuesday, January 5, from 10:00 to 12:00.',
  );
});

it('detrás de cada parte está lo suyo, una vez cada cosa y en orden', () => {
  const dias = enSusDias(
    renglon({ titulo: 'Vigilia', hora: '22:00', horaFin: '02:00', ambito: 'ministerio' }),
    renglon({ titulo: 'Desayuno', hora: '08:00', ambito: 'ministerio' }),
    renglon({ titulo: 'Sin decir', hora: '12:00' }),
    // Sin hora no suma nada: no está detrás de ninguna barra.
    renglon({ titulo: 'Sin hora', ambito: 'familia' }),
    renglon({ titulo: 'Cena', dia: MARTES, hora: '20:00', ambito: 'familia' }),
  );
  const detras = loQueHayDetras(dias, [LUNES, MARTES]);
  const titulos = (parte: Parameters<typeof detras.get>[0]) =>
    detras.get(parte)?.map(({ titulo }) => titulo);
  expect(titulos('ministerio')).toEqual(['Desayuno', 'Vigilia']);
  expect(titulos('familia')).toEqual(['Cena']);
  expect(titulos(null)).toEqual(['Sin decir']);
  expect(titulos('trabajo')).toBeUndefined();
});
