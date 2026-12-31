// Lo que dice la fila de «Avisos» en Configuración. Se lee sin entrar: si promete uno que no
// va a llegar, nadie va a mirar por qué.
import { screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { CATEGORIAS_QUE_AVISAN } from '@shared/services/notificaciones/politica';
import { renderizar } from '@shared/testing/renderizar';

import type { Ajustes } from '../models/perfil';
import { PantallaConfiguracion } from '../screens/PantallaConfiguracion';
import { AJUSTES_POR_DEFECTO } from '../use-cases/gestionPerfil';

const { avisos: textos } = es.perfil.resumen;
const TODOS = CATEGORIAS_QUE_AVISAN;
const soloCon = (...cuales: readonly string[]) => TODOS.filter((tipo) => !cuales.includes(tipo));
const con = (texto: string, count: number) => texto.replace('{{count}}', String(count));

function dice(cambio: Partial<Ajustes>): string {
  renderizar(
    <PantallaConfiguracion
      ajustes={{ ...AJUSTES_POR_DEFECTO, ...cambio }}
      puedeIdentificarse
      alAbrir={jest.fn()}
      alCambiar={jest.fn()}
      alVolver={jest.fn()}
    />,
  );
  return screen.getByRole('button', { name: es.perfil.ajustes.titulo }).props.accessibilityHint;
}

it.each<[string, Partial<Ajustes>, string]>([
  ['con todos, cuántos como mucho', {}, con(textos.hasta_other, 3)],
  ['con uno al día', { maxEspiritualesAlDia: 1 }, textos.hasta_one],
  [
    'sin horas de silencio, no habla de la noche',
    { silencioDesde: 0, silencioHasta: 0 },
    con(textos.cualquierHora_other, 3),
  ],
  ['con el general apagado', { notificaciones: false }, textos.apagados],
  ['con todos los tipos apagados', { avisosApagados: TODOS }, textos.apagados],
  [
    'con el máximo en ninguno, y sin la agenda ni los pagos',
    { maxEspiritualesAlDia: 0, avisosApagados: ['agenda', 'finanzas'] },
    textos.apagados,
  ],
  ['con el máximo en ninguno', { maxEspiritualesAlDia: 0 }, textos.soloAgendaYPagos],
  ['con la agenda y nada más', { avisosApagados: soloCon('agenda') }, textos.soloAgenda],
  ['con los pagos y nada más', { avisosApagados: soloCon('finanzas') }, textos.soloPagos],
  ['sin la agenda', { avisosApagados: ['agenda'] }, con(textos.sinAgenda_other, 3)],
  [
    'sin la agenda y uno al día',
    { avisosApagados: ['agenda'], maxEspiritualesAlDia: 1 },
    textos.sinAgenda_one,
  ],
  ['con alguno de los demás apagado', { avisosApagados: ['habito'] }, con(textos.hasta_other, 3)],
])('%s', (_cuando, cambio, texto) => {
  expect(dice(cambio)).toBe(texto);
});
