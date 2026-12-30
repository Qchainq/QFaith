// Las traducciones que sirve API.Bible, en pantalla: aparecen solas, se leen, y se dice de
// quién son y a quién se le pide el texto.
import { screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import es from '@shared/i18n/locales/es.json';

import { abrirLibro, boton, elTexto, esperarBoton, montar, pulsar } from './pestanaBiblia';
import { fuera, pedidos, traduccion } from './servidorDeBiblias';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));

const { biblia, comun } = es;
const { traducciones } = biblia;
const cambiarDe = (nombre: string) => traducciones.cambiar.replace('{{nombre}}', nombre);
const deFuera = (id: string) =>
  traduccion(id, {
    code: '1111111111111111-01',
    publisher: `© Editorial ${id}, todos los derechos`,
    license_reference: `Permiso de ${id}`,
  });
const lasDelCatalogo = () => pedidos.filter((uno) => uno === 'fuera: catalogo');

it('quien no tenía ninguna las encuentra al entrar', async () => {
  fuera.traducciones = [];
  fuera.porPoner = [deFuera('f1')];
  montar();
  await abrirLibro('Abdías');
  expect(await screen.findByText(/Texto de fuera f1 OBA 1/)).toBeTruthy();
  // El aviso de derechos, al pie de lo que se lee.
  expect(screen.getByText(/© Editorial f1, todos los derechos/)).toBeTruthy();
});

it('las nuevas salen al ir a elegir, y no antes', async () => {
  fuera.porPoner = [deFuera('f2')];
  montar();
  await pulsar(cambiarDe('Traducción t1'));
  expect(await screen.findByRole('radio', { name: 'Traducción f2' })).toBeTruthy();
  expect(lasDelCatalogo()).toHaveLength(1);
  // Su aviso de derechos es largo: no va en la línea con la que se elige.
  expect(screen.queryByText(/© Editorial f2/)).toBeNull();

  await pulsar('Traducción f2', 'radio');
  await abrirLibro('Abdías');
  expect(await screen.findByText(/Texto de fuera f2 OBA 1/)).toBeTruthy();
});

it('entrar a leer lo de siempre no pregunta fuera', async () => {
  montar();
  await abrirLibro('Abdías');
  await elTexto('t1 OBA 1');
  expect(pedidos.filter((uno) => uno.startsWith('fuera'))).toEqual([]);
});

it('si no contesta, se elige entre las que había, sin ningún aviso', async () => {
  montar();
  await esperarBoton(cambiarDe('Traducción t1'));
  fuera.averiado = true;
  await pulsar(cambiarDe('Traducción t1'));
  await waitFor(() => expect(lasDelCatalogo()).toHaveLength(1));
  expect(await screen.findByRole('radio', { name: 'Traducción t1' })).toBeTruthy();
  expect(screen.queryByText(biblia.noContesta)).toBeNull();
});

it('cuando no se puede leer, dice qué hacer y no gasta más consultas', async () => {
  fuera.traducciones = [deFuera('f3')];
  fuera.sinTexto = ['f3'];
  montar();
  await abrirLibro('Abdías');
  expect(await screen.findByText(biblia.noContesta)).toBeTruthy();
  expect(pedidos.filter((uno) => uno === 'fuera: f3 OBA 1')).toHaveLength(1);
});

describe('de quién es', () => {
  it('la que se lee cuenta sus derechos y su permiso, y se abre API.Bible', async () => {
    fuera.traducciones = [deFuera('f4')];
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    montar();
    await pulsar(cambiarDe('Traducción f4'));
    expect(await screen.findByText('Sobre Traducción f4')).toBeTruthy();
    expect(screen.getByText('© Editorial f4, todos los derechos')).toBeTruthy();
    expect(screen.getByText('Permiso de f4')).toBeTruthy();

    await pulsar(traducciones.apiBible);
    expect(abrir).toHaveBeenCalledWith('https://api.bible');
  });

  it('si no se puede abrir, lo dice, y al volver ya no', async () => {
    fuera.traducciones = [deFuera('f5')];
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('sin navegador'));
    montar();
    await pulsar(cambiarDe('Traducción f5'));
    await pulsar(traducciones.apiBible);
    expect(await screen.findByText(traducciones.sinAbrir)).toBeTruthy();
    await pulsar(comun.volver);
    await pulsar(cambiarDe('Traducción f5'));
    expect(await boton(traducciones.apiBible)).toBeTruthy();
    expect(screen.queryByText(traducciones.sinAbrir)).toBeNull();
  });

  it('sin ninguna de allí, no se nombra', async () => {
    montar();
    await pulsar(cambiarDe('Traducción t1'));
    expect(await screen.findByRole('radio', { name: 'Traducción t1' })).toBeTruthy();
    expect(screen.queryByText(traducciones.apiBible)).toBeNull();
  });
});
