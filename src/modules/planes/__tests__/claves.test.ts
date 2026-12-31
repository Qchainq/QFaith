// Qué se abre con cada clave.
import {
  claveDeAjustes,
  claveDeLaFicha,
  claveDelGrupo,
  inscripcionDeAjustes,
  leerClave,
} from '../models/clave';

describe('la clave con que se llega', () => {
  it('dice qué se abre', () => {
    expect(leerClave('nuevo')).toEqual({ que: 'crear' });
    expect(leerClave('i-1')).toEqual({ que: 'plan', inscripcionId: 'i-1' });
    expect(leerClave('i-1:12')).toEqual({ que: 'dia', inscripcionId: 'i-1', numero: 12 });
    expect(leerClave(claveDelGrupo())).toEqual({ que: 'grupo', destino: '' });
    expect(leerClave(claveDelGrupo('l-1:4'))).toEqual({ que: 'grupo', destino: 'l-1:4' });
    expect(leerClave(claveDeLaFicha(19))).toEqual({ que: 'ficha', numero: 19 });
  });

  it('la de ajustar vuelve al plan del que salió', () => {
    const clave = claveDeAjustes('i-1');
    expect(leerClave(clave)).toEqual({ que: 'ajustar', inscripcionId: 'i-1' });
    expect(inscripcionDeAjustes(clave)).toBe('i-1');
  });
});
