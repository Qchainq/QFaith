// El tema y el idioma elegidos, aplicados antes de enseñar nada.
import * as AlmacenSeguro from 'expo-secure-store';

import { guardarCopia } from '@shared/database/copiaDeCuenta';
import i18n, { inicializarI18n } from '@shared/i18n';
import { useEstadoApariencia } from '@shared/state/estadoApariencia';

import { AJUSTES_DE_PARTIDA, PERFIL_DE_PARTIDA } from '../repositories/repositorioCuenta';
import {
  aplicarPreferenciasGuardadas,
  olvidarPreferencias,
} from '../use-cases/aplicarPreferencias';

const ANA = 'ana';
const puesto = () => [useEstadoApariencia.getState().tema, i18n.language];

beforeAll(() => inicializarI18n());
beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  await olvidarPreferencias();
});

it('pone lo que se eligió, también lo que aún no ha llegado al servidor', async () => {
  await guardarCopia('ajustes', ANA, {
    fila: { user_id: ANA, ...AJUSTES_DE_PARTIDA, theme: 'light' },
    cambios: { theme: { antes: 'light', ahora: 'dark' } },
  });
  await guardarCopia('perfil', ANA, {
    fila: { id: ANA, ...PERFIL_DE_PARTIDA },
    cambios: { language_code: { antes: 'es', ahora: 'en' } },
  });
  await aplicarPreferenciasGuardadas(ANA);
  expect(puesto()).toEqual(['dark', 'en']);

  await olvidarPreferencias();
  expect(puesto()).toEqual(['system', 'es']);
});

it('sin copia de esta cuenta se queda con lo del teléfono, sea quien sea quien la tenga', async () => {
  await guardarCopia('ajustes', 'otra', {
    fila: { user_id: 'otra', ...AJUSTES_DE_PARTIDA, theme: 'dark' },
    cambios: {},
  });
  await aplicarPreferenciasGuardadas(ANA);
  expect(puesto()).toEqual(['system', 'es']);
});

it('que el almacén no responda no impide abrir', async () => {
  jest.mocked(AlmacenSeguro.getItemAsync).mockRejectedValueOnce(new Error('bloqueado'));
  await expect(aplicarPreferenciasGuardadas(ANA)).resolves.toBeUndefined();
  expect(puesto()).toEqual(['system', 'es']);
});
