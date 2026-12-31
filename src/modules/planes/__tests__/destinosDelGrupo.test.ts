// Cómo se nombra cada sitio de la lectura en grupo, para llegar desde Iglesia o desde lo que
// se dejó a medias.
import {
  animoConocido,
  escribirDestino,
  leerDestino,
  type DestinoDelGrupo,
} from '../models/loDelGrupo';

it('lo que se escribe se vuelve a leer igual', () => {
  const destinos: readonly DestinoDelGrupo[] = [
    { que: 'puerta' },
    { que: 'codigo' },
    { que: 'proponer', grupoId: null },
    { que: 'proponer', grupoId: 'g1' },
    { que: 'proponer', grupoId: null, guia: 19 },
    { que: 'proponer', grupoId: 'g1', guia: 19 },
    { que: 'lectura', id: 'a' },
    { que: 'reunion', id: 'a' },
    { que: 'escribir', id: 'a', numero: 12 },
  ];
  expect(destinos.map(escribirDestino).map(leerDestino)).toEqual(destinos);
});

it('lo que no se entiende abre la puerta, y no una lectura que no existe', () => {
  for (const raro of ['', 'lectura', 'lectura:', 'escribir:a', 'escribir:a:cero', 'otra-cosa']) {
    expect(leerDestino(raro)).toEqual({ que: 'puerta' });
  }
});

it('un ánimo de otra versión no se enseña ni se manda', () => {
  expect(animoConocido('amen')).toBe('amen');
  expect(animoConocido('uno-nuevo')).toBeNull();
  expect(animoConocido(null)).toBeNull();
});
