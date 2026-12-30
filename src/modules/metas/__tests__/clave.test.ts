import { CLASES_DE_META } from '../models/meta';
import { claveDeSugerida, leerSugerida } from '../models/clave';

it('la clave de una sugerencia lleva la clase con la que se empieza', () => {
  for (const clase of CLASES_DE_META) expect(leerSugerida(claveDeSugerida(clase))).toBe(clase);
});

it('la de una que ya está, o una cualquiera, no es una sugerencia', () => {
  for (const clave of ['nuevo', '7d2f0c1e-0000-4000-8000-000000000001', 'nueva:volar', 'nueva:']) {
    expect(leerSugerida(clave)).toBeNull();
  }
});
