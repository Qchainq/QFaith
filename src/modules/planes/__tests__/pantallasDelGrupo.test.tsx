// Las pantallas de la lectura en grupo, cada una en sus momentos. Aquí no hay nada detrás: con el
// servidor, el cifrado y lo guardado se prueban en `lecturaEnGrupoContenedor.test.tsx`.
//
// Lo que se vigila es lo que se dice de los demás: quién la ha leído, y nunca quién falta.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { Insignia } from '@shared/components/Insignia';
import es from '@shared/i18n/locales/es.json';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { OpcionesDeUnPensamiento } from '../components/LoQueSeLlevan';
import { QuienesLeen } from '../components/QuienesLeen';
import { planDeLaCasa } from '../contenido/planesDeLaCasa';
import { PantallaCodigoDelGrupo } from '../screens/PantallaCodigoDelGrupo';
import { PantallaConQuienLeer } from '../screens/PantallaConQuienLeer';
import { PantallaDescansosDelGrupo } from '../screens/PantallaDescansosDelGrupo';
import { PantallaObjetivosDelGrupo } from '../screens/PantallaObjetivosDelGrupo';
import { PantallaPonerObjetivo } from '../screens/PantallaPonerObjetivo';
import { PantallaProponerGuiado } from '../screens/PantallaProponerGuiado';
import { PantallaNombreDelGrupo } from '../screens/PantallaNombreDelGrupo';
import { PantallaPensamientoDelGrupo } from '../screens/PantallaPensamientoDelGrupo';
import { PantallaReunionDelGrupo } from '../screens/PantallaReunionDelGrupo';
import { PantallaUnaDelGrupo } from '../screens/PantallaUnaDelGrupo';
import { PantallaUnirseAlGrupo } from '../screens/PantallaUnirseAlGrupo';
import { semanaDelGrupo } from '../use-cases/guiaDelGrupo';
import { HOY } from './grupoDePrueba';
import {
  delServidor,
  deUna,
  guiadaDePrueba,
  LaLectura,
  LaPuerta,
  lecturaDePrueba,
  loDePrueba,
  PANTALLAS_DEL_GRUPO,
} from './pantallasDelGrupo';
import { AVISOS } from './pantallasDelPlan';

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
    // Y de qué va el plan lo dice el plan.
    const { descripcion } = planDeLaCasa(19, 'es')!.plan;
    const dicho = loQueDice().replace(grupo.compartir.explicacion, '').replace(descripcion!, '');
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
    expect(screen.getByText(/Pediste entrar en El Olivo/)).toBeTruthy();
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
    expect(screen.getByText(grupo.final.entera.titulo)).toBeTruthy();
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
        miNombre="Luis"
        alNombrarme={nada}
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
    expect(screen.getByRole('button', { name: /Hoy leen juntos: Rut 3/ })).toBeTruthy();
    expect(screen.getByText('Luis y 1 persona más ya leyeron la de hoy')).toBeTruthy();
    expect(screen.getAllByText('Amén')).toBeTruthy();
  });

  it('si nadie lo ha contado, invita sin contar a nadie', () => {
    renderizar(
      <LaLectura
        deUna={deUna({
          lo: delServidor({ hanLeido: [], pensamientos: [], ilegibles: 0, hanCumplido: [] }),
        })}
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
            hanCumplido: [],
          }),
        })}
      />,
    );
    expect(screen.getByText(grupo.quienes.soloTu)).toBeTruthy();
  });

  it('a otra altura, dos caminos: con el grupo o a mi ritmo', async () => {
    const alIrConElGrupo = jest.fn();
    const alSeguirAMiRitmo = jest.fn();
    renderizar(<LaLectura alIrConElGrupo={alIrConElGrupo} alSeguirAMiRitmo={alSeguirAMiRitmo} />);
    expect(screen.getByText('Tú vas por Rut 1')).toBeTruthy();
    await tocar(grupo.miSitio.conElGrupo);
    expect(alIrConElGrupo).toHaveBeenCalledWith(3);
    await tocar(grupo.miSitio.aMiRitmo);
    expect(alSeguirAMiRitmo).toHaveBeenCalled();
  });

  it('a quien ya ha dicho que va a su ritmo no se le vuelve a preguntar', async () => {
    const alIrConElGrupo = jest.fn();
    const alLeer = jest.fn();
    renderizar(<LaLectura aMiRitmo alIrConElGrupo={alIrConElGrupo} alLeer={alLeer} />);
    expect(screen.queryByText(grupo.miSitio.nota)).toBeNull();
    expect(screen.queryByText(grupo.miSitio.aMiRitmo)).toBeNull();
    // Su lectura, a mano; y volver con el grupo, también.
    await tocar(/Tú vas por Rut 1/);
    expect(alLeer).toHaveBeenCalledWith(1);
    await tocar(grupo.miSitio.conElGrupo);
    expect(alIrConElGrupo).toHaveBeenCalledWith(3);
  });

  it('nadie recibe un aviso de una propuesta: contarlo está a mano, y más recién hecha', async () => {
    const alContar = jest.fn();
    const { rerender } = renderizar(
      <LaLectura hecho="Lista." recienPropuesta alContar={alContar} />,
    );
    expect(screen.getAllByRole('button', { name: new RegExp(grupo.contar.group) })).toHaveLength(2);
    await act(async () => void fireEvent.press(screen.getAllByText(grupo.contar.group)[0]!));
    expect(alContar).toHaveBeenCalled();
    rerender(<LaLectura alContar={null} />);
    expect(screen.queryByText(grupo.contar.group)).toBeNull();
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
    expect(screen.getByText('Descansan hasta el sábado.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /El domingo leen juntos: Rut 2/ })).toBeTruthy();
  });

  it('antes de empezar no hay nada que contarse todavía', () => {
    renderizar(<LaLectura lectura={lecturaDePrueba({ empieza: '2027-01-04' })} />);
    expect(screen.getByRole('button', { name: /El lunes empiezan con: Rut 1/ })).toBeTruthy();
    expect(screen.queryByText(grupo.quienes.titulo)).toBeNull();
    expect(screen.queryByText(grupo.llevo.titulo)).toBeNull();
  });

  it('el día que se acaba un libro, se celebra', () => {
    renderizar(<LaLectura lectura={lecturaDePrueba({ empieza: '2026-12-27' })} />);
    expect(screen.getByText('Hoy terminan Rut')).toBeTruthy();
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
    expect(screen.getByRole('header', { name: grupo.final.entera.titulo })).toBeTruthy();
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
        lectura={lecturaDePrueba({
          cerrada: true,
          terminadaEn: `${HOY}T10:00:00.000Z`,
          comparto: false,
        })}
        mio={null}
        deUna={deUna({
          lo: delServidor({ hanLeido: [], pensamientos: [], ilegibles: 0, hanCumplido: [] }),
          sePuedeEscribir: false,
          animo: null,
        })}
      />,
    );
    // Se cerró por Rut 3: no se cuentan las cinco, ni Judas, que nadie llegó a leer.
    expect(screen.getByText(grupo.final.aMedias.titulo)).toBeTruthy();
    expect(screen.getByText(/^3 lecturas, desde el 28 de diciembre/)).toBeTruthy();
    expect(screen.queryByText('Judas')).toBeNull();
    expect(screen.queryByText(grupo.quienes.titulo)).toBeNull();
    expect(screen.queryByText(grupo.llevo.titulo)).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('la que se cerró antes de empezar no dice que la leyeran', () => {
    renderizar(
      <LaLectura
        lectura={lecturaDePrueba({
          empieza: '2027-01-04',
          cerrada: true,
          terminadaEn: `${HOY}T10:00:00.000Z`,
        })}
        mio={null}
      />,
    );
    expect(screen.getByText(grupo.final.sinEmpezar.titulo)).toBeTruthy();
    expect(screen.queryByText(/Gracias por hacer el camino/)).toBeNull();
    expect(screen.queryByText(grupo.semana.titulo)).toBeNull();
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
        titulo="Rut 1"
        leer="Leer Rut 1"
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
        'Terminarían hacia el 11 de enero de 2027. Ahora terminan hacia el 4 de enero de 2027.',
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
  renderizar(<PantallaNombreDelGrupo nombre="Rut" alGuardar={alGuardar} alVolver={nada} />);
  const campo = screen.getByLabelText(grupo.renombrar.campo);
  await act(async () => void fireEvent.changeText(campo, '   '));
  const guardar = screen.getByRole('button', { name: es.comun.guardar });
  await act(async () => void fireEvent.press(guardar));
  expect(alGuardar).not.toHaveBeenCalled();
  await act(async () => void fireEvent.changeText(campo, ' Rut, sin prisa '));
  await act(async () => void fireEvent.press(guardar));
  expect(alGuardar).toHaveBeenCalledWith('Rut, sin prisa');
});

describe('preparar la reunión', () => {
  // El calendario mira el reloj del teléfono: pasado ese jueves ya no dejaría elegirlo.
  beforeEach(() => fingirHoy(`${HOY}T12:00:00.000Z`));
  afterEach(() => jest.useRealTimers());

  const montar = (alApuntar = jest.fn(async () => undefined)) => {
    const alAbrirEnLaAgenda = jest.fn();
    renderizar(
      <PantallaReunionDelGrupo
        calendario={lecturaDePrueba()}
        nombre="Los jueves en casa"
        hoy={HOY}
        id="cita-1"
        alApuntar={alApuntar}
        alAbrirEnLaAgenda={alAbrirEnLaAgenda}
        alVolver={nada}
      />,
    );
    return { alApuntar, alAbrirEnLaAgenda };
  };
  const cambiar = (de: string, a: string) =>
    act(async () => void fireEvent.changeText(screen.getByDisplayValue(de), a));

  const alJueves = async () => {
    await tocar(new RegExp(`^${grupo.reunion.dia}`));
    await tocar(/31 de diciembre de 2026/);
  };

  it('lo leído es lo de la semana del día que se elija', async () => {
    montar();
    expect(screen.getByDisplayValue('Lo que leímos: Rut 1–3')).toBeTruthy();
    await alJueves();
    expect(screen.getByDisplayValue('Lo que leímos: Rut 1–4')).toBeTruthy();
  });

  it('lo que uno haya escrito en los puntos no lo cambia elegir otro día', async () => {
    montar();
    await cambiar(grupo.reunion.pregunta1, '¿Por qué se quedó Rut?');
    await alJueves();
    expect(screen.getByDisplayValue('¿Por qué se quedó Rut?')).toBeTruthy();
    expect(screen.getByDisplayValue('Lo que leímos: Rut 1–3')).toBeTruthy();
  });

  it('una hora que no lo es no se apunta, y sin hora sí', async () => {
    const { alApuntar } = montar();
    const hora = screen.getByLabelText(new RegExp(`^${grupo.reunion.hora}`));
    await act(async () => void fireEvent.changeText(hora, '99'));
    await tocar(grupo.reunion.apuntar);
    expect(alApuntar).not.toHaveBeenCalled();
    await act(async () => void fireEvent.changeText(hora, ''));
    await tocar(grupo.reunion.apuntar);
    expect(alApuntar).toHaveBeenCalledWith(expect.objectContaining({ hora: null, dia: HOY }));
  });

  it('apuntada, dice cuándo y lleva a la Agenda, sin campos que ya no sirven', async () => {
    const { alAbrirEnLaAgenda } = montar();
    await tocar(grupo.reunion.apuntar);
    expect(
      screen.getByText('Apuntada en tu Agenda para el miércoles, 30 de diciembre.'),
    ).toBeTruthy();
    expect(screen.queryByDisplayValue(grupo.reunion.pregunta1)).toBeNull();
    await tocar(grupo.reunion.abrir);
    expect(alAbrirEnLaAgenda).toHaveBeenCalledWith('cita-1', HOY);
  });

  it('si no se puede guardar, lo dice, y nada se pierde', async () => {
    montar(
      jest.fn(async () => {
        throw new Error('sin sitio');
      }),
    );
    await cambiar(grupo.reunion.pregunta1, '¿Por qué se quedó Rut?');
    await tocar(grupo.reunion.apuntar);
    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    expect(screen.getByDisplayValue('¿Por qué se quedó Rut?')).toBeTruthy();
  });
});

it('en una lectura terminada lo mío se quita, y ya no se cambia', () => {
  const opciones = (sePuedeEscribir: boolean) =>
    renderizar(
      <OpcionesDeUnPensamiento
        pensamiento={{
          id: 'p1',
          usuarioId: 'ana',
          nombre: 'Ana',
          texto: 'Rut se quedó.',
          enviadoEn: `${HOY}T10:00:00.000Z`,
          soyYo: true,
        }}
        numero={3}
        trabajando={false}
        sePuedeEscribir={sePuedeEscribir}
        alHacer={nada}
        alEscribir={nada}
        alAvisar={nada}
        alCerrar={nada}
      />,
    );
  const enMarcha = opciones(true);
  expect(screen.getByText(grupo.llevo.cambiar)).toBeTruthy();
  enMarcha.unmount();
  opciones(false);
  expect(screen.queryByText(grupo.llevo.cambiar)).toBeNull();
  expect(screen.getByText(grupo.llevo.retirar)).toBeTruthy();
});

it('con la letra grande, quién la organiza va debajo de su nombre', () => {
  const montar = () =>
    renderizar(
      <QuienesLeen
        personas={[{ usuarioId: 'luis', nombre: 'Luis', soyYo: false }]}
        sinCargar={null}
        organizadorId="luis"
        alCerrar={nada}
      />,
    );
  const conLetra = (fontScale: number) =>
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale });
  conLetra(1);
  const normal = montar();
  expect(screen.UNSAFE_queryByType(Insignia)).toBeTruthy();
  normal.unmount();
  conLetra(1.6);
  montar();
  expect(screen.UNSAFE_queryByType(Insignia)).toBeNull();
  expect(screen.getByText(grupo.grupo.organiza)).toBeTruthy();
  jest.restoreAllMocks();
});

describe('el código', () => {
  const montar = (extra: Partial<Parameters<typeof PantallaCodigoDelGrupo>[0]> = {}) => {
    const alBuscar = jest.fn();
    renderizar(
      <PantallaCodigoDelGrupo
        buscando={false}
        fallo={null}
        resultado={null}
        alBuscar={alBuscar}
        alCambiar={nada}
        alVolver={nada}
        {...extra}
      />,
    );
    return alBuscar;
  };

  it('vale como se dicte: en minúsculas, con espacios o con guiones', async () => {
    const alBuscar = montar();
    const campo = screen.getByLabelText(grupo.codigo.campo);
    await act(async () => void fireEvent.changeText(campo, 'abcd-23'));
    await tocar(grupo.codigo.buscar);
    expect(alBuscar).not.toHaveBeenCalled();
    await act(async () => void fireEvent.changeText(campo, 'abcd-2 345'));
    await act(async () => void fireEvent(campo, 'submitEditing'));
    expect(alBuscar).toHaveBeenCalledWith('ABCD2345');
  });

  it('mientras se busca no se vuelve a pedir', async () => {
    const alBuscar = montar({ escrito: 'ABCD2345', buscando: true });
    const campo = screen.getByLabelText(grupo.codigo.campo);
    await act(async () => void fireEvent(campo, 'submitEditing'));
    expect(alBuscar).not.toHaveBeenCalled();
  });
});

it('quien no está en ningún grupo puede empezar una igual, con invitación', async () => {
  const alElegir = jest.fn();
  const invitacion = {
    alcance: 'invited',
    id: 'iglesia-1',
    nombre: 'El Olivo',
    iglesia: 'El Olivo',
  } as const;
  renderizar(<PantallaConQuienLeer sitios={[invitacion]} alElegir={alElegir} alVolver={nada} />);
  await tocar(new RegExp(`^${grupo.proponer.invited}`));
  expect(alElegir).toHaveBeenCalledWith(invitacion);
});

describe('un plan guiado en grupo', () => {
  const { plan } = planDeLaCasa(19, 'es')!;
  const OBJETIVO = plan.guia.semanas[0]!.objetivo;
  const mio = (extra = {}) => ({ cumplido: false, comparto: true, alMarcar: nada, ...extra });
  const elObjetivo = (extra: object = {}) => ({
    semana: semanaDelGrupo(guiadaDePrueba(), 1, 'es'),
    mio: mio(),
    hanCumplido: [],
    ...extra,
  });

  it('cada día se dice por su título y con lo que lleva, no por sus capítulos', () => {
    renderizar(<LaLectura lectura={guiadaDePrueba()} objetivo={elObjetivo()} />);
    // La de hoy, y la misma en su semana.
    expect(screen.getAllByRole('button', { name: /Aprender a agradecer/ })).toHaveLength(2);
    expect(screen.queryByText(/libros/)).toBeNull();
  });

  it('el objetivo se marca aquí mismo, y antes se sabe quién lo va a ver', async () => {
    const alMarcar = jest.fn();
    const { rerender } = renderizar(
      <LaLectura
        lectura={guiadaDePrueba()}
        objetivo={elObjetivo({ mio: mio({ comparto: false, alMarcar }) })}
      />,
    );
    expect(screen.getByText(grupo.objetivo.marcarSoloTu)).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox', { name: new RegExp(OBJETIVO.slice(0, 20)) }));
    expect(alMarcar).toHaveBeenCalledWith(true);
    rerender(
      <LaLectura
        lectura={guiadaDePrueba()}
        objetivo={elObjetivo({ mio: mio({ cumplido: true, alMarcar }) })}
      />,
    );
    expect(screen.getByText(grupo.objetivo.hechoElGrupo)).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox'));
    expect(alMarcar).toHaveBeenLastCalledWith(false);
  });

  it('nombra a quien lo ha dicho; si nadie más, no lo dice', () => {
    const luis = { usuarioId: 'luis', nombre: 'Luis', soyYo: false };
    const { rerender } = renderizar(
      <LaLectura
        lectura={guiadaDePrueba()}
        objetivo={elObjetivo({ hanCumplido: [luis, { ...luis, usuarioId: 'ana', soyYo: true }] })}
      />,
    );
    expect(screen.getByText('Luis ya lo hizo')).toBeTruthy();
    rerender(
      <LaLectura
        lectura={guiadaDePrueba()}
        objetivo={elObjetivo({ hanCumplido: [{ ...luis, usuarioId: 'ana', soyYo: true }] })}
      />,
    );
    expect(screen.queryByText(/ya lo hi/)).toBeNull();
    expect(screen.queryByText(/nadie/i)).toBeNull();
  });

  it('sin el plan en este teléfono se lee, y no hay casilla que no hace nada', () => {
    renderizar(
      <LaLectura lectura={guiadaDePrueba()} mio={null} objetivo={elObjetivo({ mio: null })} />,
    );
    expect(screen.getByText(OBJETIVO)).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('sin objetivo, quien organiza puede poner uno; al resto no se le dice nada', async () => {
    const alPoner = jest.fn();
    const semana = semanaDelGrupo(lecturaDePrueba(), 1, 'es');
    const { rerender } = renderizar(<LaLectura objetivo={elObjetivo({ semana, alPoner })} />);
    await tocar(new RegExp(grupo.objetivo.poner));
    expect(alPoner).toHaveBeenCalled();
    rerender(<LaLectura objetivo={elObjetivo({ semana })} />);
    expect(screen.queryByText(new RegExp(grupo.objetivo.poner))).toBeNull();
    expect(screen.queryByText(grupo.objetivo.titulo)).toBeNull();
  });

  describe('los de todas las semanas', () => {
    const Lista = (extra: Partial<Parameters<typeof PantallaObjetivosDelGrupo>[0]>) => (
      <PantallaObjetivosDelGrupo
        lectura={guiadaDePrueba()}
        hoy={HOY}
        ahora={2}
        organizo={false}
        cumplidos={[1]}
        hecho={null}
        fallo={null}
        alAbrir={nada}
        alVolver={nada}
        {...extra}
      />
    );

    it('empiezan por la de ahora, y las de antes van debajo, sin decir cuál quedó sin hacer', () => {
      renderizar(<Lista />);
      const dicho = loQueDice();
      expect(dicho.indexOf('Semana 2')).toBeLessThan(dicho.indexOf('Semana 3'));
      expect(dicho.indexOf('Semana 3')).toBeLessThan(dicho.indexOf(grupo.objetivos.antes));
      expect(dicho.indexOf(grupo.objetivos.antes)).toBeLessThan(dicho.indexOf('Semana 1'));
      expect(screen.getByText(new RegExp(grupo.objetivos.hecho))).toBeTruthy();
      expect(dicho).not.toMatch(/sin hacer|no lo hiciste|pendiente/i);
    });

    it('a la que no se ha llegado no hay nada que hacerle, salvo quien organiza', async () => {
      const alAbrir = jest.fn();
      const { rerender } = renderizar(<Lista alAbrir={alAbrir} />);
      expect(screen.queryByRole('button', { name: /Semana 3/ })).toBeNull();
      await tocar(/Semana 2/);
      rerender(<Lista alAbrir={alAbrir} organizo />);
      await tocar(/Semana 3/);
      expect(alAbrir.mock.calls.map(([{ cual }]) => cual as number)).toEqual([2, 3]);
    });

    it('por capítulos, quien participa solo ve las que tienen uno', () => {
      const lectura = lecturaDePrueba({
        dias: [1, 4],
        objetivos: [{ id: 'o1', semana: 1, texto: 'Llamar a alguien' }],
      });
      const { rerender } = renderizar(<Lista lectura={lectura} ahora={1} />);
      expect(screen.getByText('Llamar a alguien')).toBeTruthy();
      expect(screen.queryByText(grupo.objetivos.sin)).toBeNull();
      rerender(<Lista lectura={lectura} ahora={1} organizo />);
      expect(screen.getAllByText(grupo.objetivos.sin).length).toBeGreaterThan(0);
    });
  });

  describe('ponerlo', () => {
    const conOtro = guiadaDePrueba({
      objetivos: [{ id: 'o1', semana: 1, texto: 'Orar por Luis' }],
    });

    it('con una idea basta; vacío o sin cambiar no se guarda', async () => {
      const alGuardar = jest.fn(async () => undefined);
      const semana = semanaDelGrupo(guiadaDePrueba(), 1, 'es');
      renderizar(<PantallaPonerObjetivo semana={semana} alGuardar={alGuardar} alVolver={nada} />);
      const guardar = () => screen.getByRole('button', { name: es.comun.guardar });
      expect(guardar().props.accessibilityState).toMatchObject({ disabled: true });
      // Se dice cuál es el del plan, y que esto lo lee todo el grupo.
      expect(screen.getByText(new RegExp(OBJETIVO.slice(0, 20)))).toBeTruthy();
      expect(screen.getByText(grupo.ponerObjetivo.ayuda)).toBeTruthy();
      await tocar(grupo.ponerObjetivo.idea.llamar);
      await act(async () => void fireEvent.press(guardar()));
      expect(alGuardar).toHaveBeenCalledWith(grupo.ponerObjetivo.idea.llamar);
    });

    it('se vuelve al del plan preguntando antes', async () => {
      const alGuardar = jest.fn(async () => undefined);
      renderizar(
        <PantallaPonerObjetivo
          semana={semanaDelGrupo(conOtro, 1, 'es')}
          alGuardar={alGuardar}
          alVolver={nada}
        />,
      );
      await tocar(grupo.ponerObjetivo.volver);
      expect(screen.getByText(grupo.ponerObjetivo.volverPregunta)).toBeTruthy();
      expect(alGuardar).not.toHaveBeenCalled();
      const si = screen.getAllByRole('button', { name: grupo.ponerObjetivo.volver }).at(-1)!;
      await act(async () => void fireEvent.press(si));
      expect(alGuardar).toHaveBeenCalledWith(null);
    });
  });

  it('proponerlo es decir cuándo: el lunes, todos los días, y sin aviso si no se pide', async () => {
    const alProponer = jest.fn(async () => undefined);
    renderizar(
      <PantallaProponerGuiado
        plan={plan}
        lecturas={guiadaDePrueba().lecturas}
        hoy={HOY}
        avisos={AVISOS}
        conQuien={null}
        alProponer={alProponer}
        alVolver={nada}
      />,
    );
    expect(screen.getByText(plan.titulo)).toBeTruthy();
    expect(screen.getByText(/^Terminan hacia el/)).toBeTruthy();
    await tocar(grupo.proponer.enviar);
    expect(alProponer).toHaveBeenCalledWith({
      empieza: '2027-01-04',
      dias: [1, 2, 3, 4, 5, 6, 7],
      aviso: null,
    });
  });
});
