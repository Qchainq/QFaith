// El identificador de lo que todavía no se ha guardado.
import { renderHook } from '@testing-library/react-native';

import { useConIdentificador } from '../hooks/useConIdentificador';
import type { AMedias } from '../models/borrador';

interface Valores {
  readonly id: string;
  readonly titulo: string;
}
const aMedias = (valores: Valores | null): AMedias<Valores> => ({
  contenido: valores === null ? null : { partida: { ...valores, titulo: '' }, valores },
  ilegible: false,
  anotar: async () => true,
  quitar: async () => undefined,
});
const abrir = (parametros: Parameters<typeof useConIdentificador<Valores>>[0]) =>
  renderHook((actuales: typeof parametros) => useConIdentificador(actuales), {
    initialProps: parametros,
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/;

it('lo que ya existe conserva el suyo', () => {
  const { result } = abrir({ registroId: 'entrada-1', clave: 'entrada-1', aMedias: aMedias(null) });
  expect(result.current.id).toBe('entrada-1');
});

it('lo nuevo estrena uno, y no cambia mientras se escribe', () => {
  const parametros = { registroId: undefined, clave: 'nuevo', aMedias: aMedias(null) };
  const { result, rerender } = abrir(parametros);
  const { id } = result.current;
  expect(id).toMatch(UUID);

  rerender({ ...parametros, aMedias: aMedias(null) });

  expect(result.current.id).toBe(id);
});

it('al retomar un borrador es el de antes: sus fotos cuelgan de él', () => {
  const { result } = abrir({
    registroId: undefined,
    clave: 'nuevo',
    aMedias: aMedias({ id: 'el-de-antes', titulo: 'a medias' }),
  });

  expect(result.current.id).toBe('el-de-antes');
  expect(result.current.aMedias.contenido?.valores).toEqual({
    id: 'el-de-antes',
    titulo: 'a medias',
  });
});

it.each([
  ['un borrador antiguo, que no lo llevaba', 'nuevo', ''],
  ['uno de algo que se borró mientras tanto', 'entrada-1', 'entrada-1'],
])('%s recibe uno nuevo, y nada cuenta como cambiado por eso', (_caso, clave, deAntes) => {
  const { result } = abrir({
    registroId: undefined,
    clave,
    aMedias: aMedias({ id: deAntes, titulo: 'a medias' }),
  });

  const { id, aMedias: suyo } = result.current;
  expect(id).toMatch(UUID);
  expect(id).not.toBe(deAntes);
  expect(suyo.contenido?.valores.id).toBe(id);
  expect(suyo.contenido?.partida.id).toBe(id);
});
