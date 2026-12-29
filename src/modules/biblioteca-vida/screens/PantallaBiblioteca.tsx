// Lo que se ha escrito, por temas. Pantalla pura.
//
// Aquí no se lee nada: cada ficha lleva a su original.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { SOBRESALE, TarjetaDeTema } from '../components/TarjetaDeTema';
import type { ElementoBiblioteca, Origen, Tema } from '../models/biblioteca';
import type { TemaConTextos } from '../use-cases/organizarBiblioteca';

export interface PropsPantallaBiblioteca {
  /** Los del tema elegido, o todos. */
  readonly elementos: readonly ElementoBiblioteca[];
  readonly temas: readonly TemaConTextos[];
  readonly temaActivo: Tema | null;
  /** Lo escrito que todavía no está aquí. */
  readonly porOrganizar: number;
  readonly ilegibles: number;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly cargando?: boolean;
  readonly organizando?: boolean;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alElegirTema: (tema: Tema | null) => void;
  readonly alOrganizar: () => void;
  readonly alAbrir?: ((elemento: ElementoBiblioteca) => void) | undefined;
  readonly alBuscar?: (() => void) | undefined;
}

const ASPECTO: Readonly<Record<Origen, { icono: NombreIcono; tinte: NombreTinte }>> = {
  diario: { icono: 'diario', tinte: 'acento' },
  oracion: { icono: 'oracion', tinte: 'arcilla' },
  habito: { icono: 'habitos', tinte: 'oliva' },
  notaBiblica: { icono: 'biblia', tinte: 'acento' },
};

const TEMAS_A_LA_VISTA = 4;
const DE_UNA_VEZ = 20;

export function PantallaBiblioteca({
  elementos,
  temas,
  temaActivo,
  porOrganizar,
  ilegibles,
  fallo = null,
  cargando = false,
  organizando = false,
  sitio,
  alElegirTema,
  alOrganizar,
  alAbrir,
  alBuscar,
}: PropsPantallaBiblioteca) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const [todosLosTemas, setTodosLosTemas] = useState(false);
  const [cuantos, setCuantos] = useState(DE_UNA_VEZ);

  const comunes = {
    titulo: t('biblioteca.titulo'),
    descripcion: t('biblioteca.descripcion'),
    conCandado: true,
  };
  if (cargando) return <PantallaBase {...comunes} mensajeCargando={t('biblioteca.cargando')} />;

  const hoy = diaDe(new Date().toISOString());
  const elegido = temas.findIndex(({ tema }) => tema === temaActivo);
  // El elegido no puede quedarse detrás de «Ver más temas»: no se sabría cuál es.
  const plegados = !todosLosTemas && elegido < TEMAS_A_LA_VISTA;
  const elegirTema = (tema: Tema | null): void => {
    setCuantos(DE_UNA_VEZ);
    alElegirTema(tema);
  };
  const boton = (
    <Boton
      variante={porOrganizar > 0 ? 'primario' : 'secundario'}
      etiqueta={t(
        organizando
          ? 'biblioteca.organizando'
          : porOrganizar > 0
            ? 'biblioteca.organizar'
            : 'biblioteca.organizarOtraVez',
      )}
      cargando={organizando}
      onPress={alOrganizar}
    />
  );

  return (
    <PantallaBase
      {...comunes}
      fallo={fallo}
      botones={
        alBuscar === undefined
          ? []
          : [{ icono: 'buscar', etiqueta: t('biblioteca.buscar'), alPulsar: alBuscar }]
      }
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {ilegibles > 0 ? <Aviso texto={t('biblioteca.ilegibles', { count: ilegibles })} /> : null}
        {elementos.length === 0 ? (
          <EstadoVacio
            icono="biblioteca"
            tinte="dorado"
            titulo={t(porOrganizar > 0 ? 'biblioteca.porEmpezarTitulo' : 'biblioteca.vaciaTitulo')}
            mensaje={
              porOrganizar > 0
                ? t('biblioteca.porEmpezar', { count: porOrganizar })
                : t('biblioteca.sinElementos')
            }
          >
            {porOrganizar > 0 ? boton : null}
          </EstadoVacio>
        ) : (
          <>
            {temas.length === 0 ? null : (
              <View style={{ gap: espaciado.sm }}>
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    marginHorizontal: -SOBRESALE,
                    marginTop: -SOBRESALE,
                  }}
                >
                  {(plegados ? temas.slice(0, TEMAS_A_LA_VISTA) : temas).map((uno) => (
                    <TarjetaDeTema
                      key={uno.tema}
                      {...uno}
                      elegido={uno.tema === temaActivo}
                      alPulsar={() => elegirTema(uno.tema === temaActivo ? null : uno.tema)}
                    />
                  ))}
                </View>
                {temas.length <= TEMAS_A_LA_VISTA || elegido >= TEMAS_A_LA_VISTA ? null : (
                  <Boton
                    variante="texto"
                    compacto
                    etiqueta={t(plegados ? 'biblioteca.verMasTemas' : 'biblioteca.verMenosTemas')}
                    onPress={() => setTodosLosTemas(plegados)}
                  />
                )}
              </View>
            )}
            <Seccion
              titulo={t(temaActivo === null ? 'biblioteca.todo' : `biblioteca.temas.${temaActivo}`)}
              {...(temaActivo === null
                ? {}
                : {
                    accion: {
                      etiqueta: t('biblioteca.verTodo'),
                      alPulsar: () => elegirTema(null),
                    },
                  })}
            >
              <GrupoFilas>
                {elementos.slice(0, cuantos).map((elemento) => {
                  const origen = t(`biblioteca.origenes.${elemento.origen}`);
                  return (
                    <Fila
                      key={elemento.id}
                      {...ASPECTO[elemento.origen]}
                      titulo={elemento.titulo === '' ? elemento.resumen : elemento.titulo}
                      detalle={
                        elemento.ocurridoEn === null
                          ? origen
                          : t('biblioteca.deDonde', {
                              origen,
                              fecha: fechaBreve(diaDe(elemento.ocurridoEn), i18n.language, hoy),
                            })
                      }
                      {...(alAbrir === undefined ? {} : { alPulsar: () => alAbrir(elemento) })}
                    />
                  );
                })}
              </GrupoFilas>
              {elementos.length <= cuantos ? null : (
                <Boton
                  variante="texto"
                  etiqueta={t('biblioteca.verMas')}
                  onPress={() => setCuantos(cuantos + DE_UNA_VEZ)}
                />
              )}
            </Seccion>
            {boton}
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
