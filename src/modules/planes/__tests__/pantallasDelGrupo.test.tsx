// Las pantallas de la lectura en grupo, cada una en sus momentos. Aquí no hay nada detrás: con el
// servidor, el cifrado y lo guardado se prueban en `lecturaEnGrupoContenedor.test.tsx`.
//
// Lo que se vigila es lo que se dice de los demás: quién la ha leído, y nunca quién falta.
import { act, fireEvent, screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { PantallaDescansosDelGrupo } from '../screens/PantallaDescansosDelGrupo';
import { PantallaNombreDelGrupo } from '../screens/PantallaNombreDelGrupo';
import { PantallaPensamientoDelGrupo } from '../screens/PantallaPensamientoDelGrupo';
import { PantallaUnaDelGrupo } from '../screens/PantallaUnaDelGrupo';
import { PantallaUnirseAlGrupo } from '../screens/PantallaUnirseAlGrupo';
import { HOY } from './grupoDePrueba';
import {
  delServidor,
  deUna,
  LaLectura,
  LaPuerta,
  lecturaDePrueba,
  loDePrueba,
  PANTALLAS_DEL_GRUPO,
} from './pantallasDelGrupo';

const { grupo } = es.planes;
const nada = () => undefined;

const tocar = async (nombre: string | RegExp) => {
  const boton = screen.getByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(boton));
};
const loQueDice = (): string =>
  screen
    .getAllByText(/./)
    .map((uno) => [uno.props.children].flat().join(''))
    .join(' · ');

it.each(PANTALLAS_DEL_GRUPO)(
  '«%s» no señala a nadie ni cuenta lo que falta',
  async (_nombre, pantalla) => {
    renderizar(pantalla());
    await act(async () => undefined);
    // «Nunca verán cuáles te faltan» y «Falta que te contesten» no hablan de nadie más.
    const dicho = loQueDice().replace(grupo.compartir.explicacion, '');
    expect(dicho).not.toMatch(/%|racha|atrasad|falta|debes|pendiente|no ha leído|no han leído/i);
    expect(dicho).not.toMatch(/\d+ de \d+/);
  },
);

describe('la puerta', () => {
  it('sin iglesia explica qué es, y lleva a Iglesia', async () => {
    const alIrALaIglesia = jest.fn();
    renderizar(<LaPuerta lo={{ sitios: [] }} alIrALaIglesia={alIrALaIglesia} />);
    expect(screen.getByText(grupo.sinIglesia.mensaje)).toBeTruthy();
    expect(screen.queryByText(grupo.proponer.titulo)).toBeNull();
    await tocar(grupo.sinIglesia.ir);
    expect(alIrALaIglesia).toHaveBeenCalled();
  });

  it('a quien espera que le acepten le dice en cuál, y no que se una', () => {
    renderizar(<LaPuerta lo={{ sitios: [], esperando: 'El Olivo' }} />);
    expect(screen.getByText(/Has pedido entrar en El Olivo/)).toBeTruthy();
    expect(screen.queryByText(grupo.sinIglesia.mensaje)).toBeNull();
  });

  it('sin ninguna invita a proponer, o a escribir un código', async () => {
    const alProponer = jest.fn();
    const alEscribirCodigo = jest.fn();
    renderizar(<LaPuerta alProponer={alProponer} alEscribirCodigo={alEscribirCodigo} />);
    expect(screen.getByText(grupo.vacia.mensaje)).toBeTruthy();
    await tocar(grupo.proponer.titulo);
    await tocar(grupo.codigo.titulo);
    expect(alProponer).toHaveBeenCalled();
    expect(alEscribirCodigo).toHaveBeenCalled();
  });

  it('con el servidor sin actualizar lo dice con calma, sin nada que pulsar', () => {
    renderizar(<LaPuerta lo={null} />);
    expect(screen.getByText(grupo.noDisponible.mensaje)).toBeTruthy();
    expect(screen.queryByText(grupo.proponer.titulo)).toBeNull();
  });

  it('separa en las que leo, las que puedo y las que ya leímos', async () => {
    const alAbrir = jest.fn();
    renderizar(
      <LaPuerta
        alAbrir={alAbrir}
        lo={{
          lecturas: [
            lecturaDePrueba(),
            lecturaDePrueba({ id: 'l2', titulo: 'Proverbios', participo: false }),
            lecturaDePrueba({ id: 'l3', titulo: 'Filipenses', cerrada: true }),
          ],
        }}
      />,
    );
    expect(screen.getByText(grupo.mias)).toBeTruthy();
    expect(screen.getByText(grupo.porUnirse)).toBeTruthy();
    expect(screen.getByText(grupo.terminadas)).toBeTruthy();
    expect(screen.getByText('Hoy: Rut 3')).toBeTruthy();
    await tocar('Proverbios');
    expect(alAbrir).toHaveBeenCalledWith(expect.objectContaining({ id: 'l2' }));
  });

  it('de la que acabó por su calendario dice que la leyeron juntos, y no cuándo empezó', () => {
    renderizar(<LaPuerta lo={{ lecturas: [lecturaDePrueba({ empieza: '2026-12-01' })] }} />);
    expect(screen.getByText(grupo.final.titulo)).toBeTruthy();
  });
});

describe('la ficha, antes de unirse', () => {
  const montar = (extra: Partial<Parameters<typeof PantallaUnirseAlGrupo>[0]> = {}) => {
    const alUnirse = jest.fn();
    renderizar(
      <PantallaUnirseAlGrupo
        lectura={lecturaDePrueba({ participo: false, comparto: false })}
        hoy={HOY}
        trabajando={false}
        fallo={null}
        menu={[]}
        alUnirse={alUnirse}
        alVolver={nada}
        {...extra}
      />,
    );
    return alUnirse;
  };

  it('dice qué se lee, cuánto, desde cuándo y con quién, y qué verán de mí', () => {
    montar();
    expect(screen.getByText('Empezaron el lunes')).toBeTruthy();
    expect(screen.getByText('Luis')).toBeTruthy();
    expect(screen.getByText('3 personas')).toBeTruthy();
    expect(screen.getByText('Tu nombre en Iglesia de prueba')).toBeTruthy();
    expect(screen.getByText(grupo.queVeran.avance)).toBeTruthy();
    expect(screen.getByText(grupo.queVeran.nunca)).toBeTruthy();
  });

  it('si no se toca nada, se entra con el grupo y sin compartir', async () => {
    const alUnirse = montar();
    await tocar(grupo.ficha.unirme);
    expect(alUnirse).toHaveBeenCalledWith({ comparto: false, desde: 'conElGrupo' });
  });

  it('se puede empezar desde el principio, y compartir', async () => {
    const alUnirse = montar();
    await act(async () => void fireEvent.press(screen.getByText(grupo.ficha.principio)));
    await act(async () => void fireEvent(screen.getByRole('switch'), 'valueChange', true));
    await tocar(grupo.ficha.unirme);
    expect(alUnirse).toHaveBeenCalledWith({ comparto: true, desde: 'principio' });
  });

  it('antes de que empiece no pregunta por dónde: solo hay un sitio', () => {
    montar({ lectura: lecturaDePrueba({ participo: false, empieza: '2027-01-04' }) });
    expect(screen.queryByText(grupo.ficha.porDonde)).toBeNull();
    expect(screen.getByText('Empiezan el lunes')).toBeTruthy();
  });

  it('si no sale, lo dice y deja probar otra vez', () => {
    montar({ fallo: 'planes.grupo.errores.noCabe' });
    expect(screen.getByText(grupo.errores.noCabe)).toBeTruthy();
    expect(screen.getByRole('button', { name: grupo.ficha.unirme })).toBeTruthy();
  });
});

describe('la lectura, por dentro', () => {
  it('nombra a quien la ha leído y su ánimo, y no a quien no', () => {
    renderizar(<LaLectura />);
    expect(screen.getByRole('button', { name: /Hoy el grupo lee: Rut 3/ })).toBeTruthy();
    expect(screen.getByText('Luis y 1 persona más ya leyeron la de hoy')).toBeTruthy();
    expect(screen.getAllByText('Amén')).toBeTruthy();
  });

  it('si nadie lo ha contado, invita sin contar a nadie', () => {
    renderizar(
      <LaLectura
        deUna={deUna({ lo: delServidor({ hanLeido: [], pensamientos: [], ilegibles: 0 }) })}
      />,
    );
    expect(screen.getByText(grupo.quienes.nadie)).toBeTruthy();
    expect(screen.getByText(grupo.llevo.invitacion)).toBeTruthy();
  });

  it('si solo la he leído yo, no me nombra ni dice que nadie más', () => {
    renderizar(
      <LaLectura
        deUna={deUna({
          lo: delServidor({
            hanLeido: loDePrueba.hanLeido.filter(({ soyYo }) => soyYo),
            pensamientos: [],
            ilegibles: 0,
          }),
        })}
      />,
    );
    expect(screen.getByText(grupo.quienes.soloTu)).toBeTruthy();
  });

  it('a otra altura, dos caminos: con el grupo o a mi ritmo', async () => {
    const alIrConElGrupo = jest.fn();
    const alLeer = jest.fn();
    renderizar(<LaLectura alIrConElGrupo={alIrConElGrupo} alLeer={alLeer} />);
    expect(screen.getByText('Tú vas por Rut 1')).toBeTruthy();
    await tocar(grupo.miSitio.conElGrupo);
    expect(alIrConElGrupo).toHaveBeenCalledWith(3);
    await tocar(grupo.miSitio.aMiRitmo);
    expect(alLeer).toHaveBeenCalledWith(1);
  });

  it.each([
    ['va por la misma', { actual: 3, leidas: new Set([1, 2]) }],
    ['ya la ha leído', { actual: 4, leidas: new Set([1, 2, 3]) }],
  ])('a quien %s no se le ofrece moverse', (_cual, mio) => {
    renderizar(<LaLectura mio={mio} />);
    expect(screen.queryByText(grupo.miSitio.conElGrupo)).toBeNull();
  });

  it('la de hoy, leída, lo dice en vez de cuánto se tarda', () => {
    renderizar(<LaLectura mio={{ actual: 4, leidas: new Set([1, 2, 3]) }} />);
    expect(screen.getByText(grupo.hoy.leida)).toBeTruthy();
  });

  it('en una semana de descanso dice hasta cuándo, y qué viene', () => {
    renderizar(
      <LaLectura
        lectura={lecturaDePrueba({ descansos: [{ desde: '2026-12-29', hasta: '2027-01-02' }] })}
      />,
    );
    expect(screen.getByText('El grupo descansa hasta el sábado.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /El domingo el grupo lee: Rut 2/ })).toBeTruthy();
  });

  it('antes de empezar no hay nada que contarse todavía', () => {
    renderizar(<LaLectura lectura={lecturaDePrueba({ empieza: '2027-01-04' })} />);
    expect(screen.getByRole('button', { name: /El lunes empiezan con: Rut 1/ })).toBeTruthy();
    expect(screen.queryByText(grupo.quienes.titulo)).toBeNull();
    expect(screen.queryByText(grupo.llevo.titulo)).toBeNull();
  });

  it('el día que se acaba un libro, se celebra', () => {
    renderizar(<LaLectura lectura={lecturaDePrueba({ empieza: '2026-12-27' })} />);
    expect(screen.getByText('Hoy el grupo termina Rut')).toBeTruthy();
    expect(screen.getByText(grupo.libros.nota)).toBeTruthy();
  });

  it('al final celebra lo leído, y a quien va más atrás le dice que su plan sigue ahí', async () => {
    const alLeer = jest.fn();
    const alProponerOtra = jest.fn();
    renderizar(
      <LaLectura
        lectura={lecturaDePrueba({ empieza: '2026-12-01' })}
        alLeer={alLeer}
        alProponerOtra={alProponerOtra}
      />,
    );
    expect(screen.getByRole('header', { name: grupo.final.titulo })).toBeTruthy();
    expect(screen.getByText(/5 lecturas, desde el 1 de diciembre de 2026/)).toBeTruthy();
    expect(screen.getByText('Judas')).toBeTruthy();
    expect(screen.getByText('Tu plan sigue por Rut 1, sin prisa.')).toBeTruthy();
    await tocar(grupo.final.seguir);
    expect(alLeer).toHaveBeenCalledWith(1);
    await tocar(grupo.final.otra);
    expect(alProponerOtra).toHaveBeenCalled();
  });

  it('una terminada no enseña huecos vacíos ni deja empezar a compartir', () => {
    renderizar(
      <LaLectura
        lectura={lecturaDePrueba({ cerrada: true, comparto: false })}
        mio={null}
        deUna={deUna({
          lo: delServidor({ hanLeido: [], pensamientos: [], ilegibles: 0 }),
          sePuedeEscribir: false,
          animo: null,
        })}
      />,
    );
    expect(screen.getByText(grupo.final.cerrada)).toBeTruthy();
    expect(screen.queryByText(grupo.quienes.titulo)).toBeNull();
    expect(screen.queryByText(grupo.llevo.titulo)).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('se puede ir a otra semana, y la mía dice cuáles he leído', async () => {
    const alAbrirUna = jest.fn();
    // Los lunes, y el 4 de enero descansan.
    const lectura = lecturaDePrueba({
      dias: [1],
      descansos: [{ desde: '2027-01-04', hasta: '2027-01-04' }],
    });
    renderizar(
      <LaLectura
        lectura={lectura}
        mio={{ actual: 2, leidas: new Set([1]) }}
        alAbrirUna={alAbrirUna}
      />,
    );
    expect(screen.getByText('Lunes, 28 de diciembre · leída')).toBeTruthy();
    await tocar('Rut 1');
    expect(alAbrirUna).toHaveBeenCalledWith(1);
    await tocar(grupo.semana.siguiente);
    expect(screen.getByText('Del 4 ene al 10 ene')).toBeTruthy();
    expect(screen.getByText(grupo.semana.sinLecturas)).toBeTruthy();
  });

  it('en inglés también se entiende', async () => {
    await usarIdioma('en');
    renderizar(<LaLectura />);
    expect(screen.getByText('Luis and 1 other person have read today’s')).toBeTruthy();
    await act(async () => usarIdioma('es'));
  });
});

describe('una de sus lecturas', () => {
  it('sin el plan en este teléfono se ve lo del grupo, y no un botón que no hace nada', () => {
    renderizar(
      <PantallaUnaDelGrupo
        lectura="RUT 1"
        dia="2026-12-28"
        hoy={HOY}
        fallo={null}
        trabajando={false}
        deUna={deUna({ esLaDeHoy: false })}
        alLeer={null}
        alVolver={nada}
      />,
    );
    expect(screen.getByText('Luis y 1 persona más la leyeron')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Leer Rut 1' })).toBeNull();
  });
});

describe('lo que alguien se lleva', () => {
  it('dice cuánto cabe cuando queda poco, y no se envía vacío', async () => {
    const alEnviar = jest.fn(async () => undefined);
    renderizar(
      <PantallaPensamientoDelGrupo
        lectura="Rut 1"
        escrito=""
        alEnviar={alEnviar}
        alVolver={nada}
      />,
    );
    const campo = screen.getByLabelText(grupo.llevo.campo);
    expect(campo.props.maxLength).toBe(280);
    await act(async () => void fireEvent.changeText(campo, 'a'.repeat(270)));
    expect(screen.getByText('Caben 10 letras más.')).toBeTruthy();
    await act(async () => void fireEvent.changeText(campo, '   '));
    await tocar(grupo.llevo.enviar);
    expect(alEnviar).not.toHaveBeenCalled();

    await act(async () => void fireEvent.changeText(campo, '  Rut se quedó.  '));
    await tocar(grupo.llevo.enviar);
    expect(alEnviar).toHaveBeenCalledWith('Rut se quedó.');
  });

  it('si no sale, lo escrito sigue ahí', async () => {
    renderizar(
      <PantallaPensamientoDelGrupo
        lectura="Rut 1"
        escrito="Rut se quedó."
        alEnviar={async () => {
          throw new Error('no');
        }}
        alVolver={nada}
      />,
    );
    await act(
      async () =>
        void fireEvent.changeText(screen.getByLabelText(grupo.llevo.campo), 'Y Noemí también.'),
    );
    await tocar(grupo.llevo.enviar);
    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    expect(screen.getByDisplayValue('Y Noemí también.')).toBeTruthy();
  });
});

describe('las semanas de descanso', () => {
  const montar = (extra: Partial<Parameters<typeof PantallaDescansosDelGrupo>[0]> = {}) => {
    const alPoner = jest.fn();
    const alQuitar = jest.fn();
    renderizar(
      <PantallaDescansosDelGrupo
        calendario={lecturaDePrueba({ descansos: [{ desde: '2026-12-31', hasta: '2027-01-02' }] })}
        hoy={HOY}
        trabajando={false}
        fallo={null}
        alPoner={alPoner}
        alQuitar={alQuitar}
        alVolver={nada}
        {...extra}
      />,
    );
    return { alPoner, alQuitar };
  };

  it('propone una semana después de lo que ya hay, y dice cuándo se acabaría', async () => {
    const { alPoner } = montar();
    expect(
      screen.getByText(
        'El grupo terminaría hacia el 11 de enero de 2027. Ahora termina hacia el 4 de enero de 2027.',
      ),
    ).toBeTruthy();
    await tocar(grupo.descansos.poner);
    expect(alPoner).toHaveBeenCalledWith({ desde: '2027-01-03', hasta: '2027-01-09' });
  });

  it('los que hay se quitan, diciendo cuál', async () => {
    const { alQuitar } = montar();
    await tocar('Quitar el descanso: Del 31 dic al 2 ene');
    expect(alQuitar).toHaveBeenCalledWith('2026-12-31');
  });

  it('sin ninguno, lo dice', () => {
    montar({ calendario: lecturaDePrueba() });
    expect(screen.getByText(grupo.descansos.ninguno)).toBeTruthy();
  });
});

it('el nombre no se queda vacío', async () => {
  const alGuardar = jest.fn(async () => undefined);
  renderizar(<PantallaNombreDelGrupo titulo="Rut" alGuardar={alGuardar} alVolver={nada} />);
  const campo = screen.getByLabelText(grupo.renombrar.campo);
  await act(async () => void fireEvent.changeText(campo, '   '));
  const guardar = screen.getByRole('button', { name: es.comun.guardar });
  await act(async () => void fireEvent.press(guardar));
  expect(alGuardar).not.toHaveBeenCalled();
  await act(async () => void fireEvent.changeText(campo, ' Rut, sin prisa '));
  await act(async () => void fireEvent.press(guardar));
  expect(alGuardar).toHaveBeenCalledWith('Rut, sin prisa');
});
