// Sermones y notas. Pantalla pura.
//
// Quién puede leer las notas va arriba y siempre a la vista: es lo que permite escribir con
// libertad durante una predicación, y quien no lo sepa no lo hará.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Casilla } from '@shared/components/Casilla';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { diaDe, diaDeLaSemanaLegible, fechaBreve } from '@shared/i18n/fechas';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { TarjetaDeSermon } from '../components/TarjetaDeSermon';
import { useCuandoEs } from '../hooks/useCuandoEs';
import { rotuloDeNota, type AccionSermon, type NotaSermon, type Sermon } from '../models/sermon';
import type { SermonConNotas } from '../use-cases/gestionSermones';

export interface PropsPantallaSermones {
  readonly sermones: readonly SermonConNotas[];
  /** El nombre de cada iglesia, si se está en más de una. */
  readonly deQueIglesia?: ReadonlyMap<string, string>;
  readonly notas: readonly NotaSermon[];
  /** Por hacer. */
  readonly acciones: readonly AccionSermon[];
  /** Lo de esta semana, con lo pendiente. */
  readonly recientes: readonly AccionSermon[];
  /** Lo que se hizo antes. Se enseña si se pide. */
  readonly anteriores: readonly AccionSermon[];
  readonly ilegibles: number;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Lo que publica la iglesia necesita Internet; las notas propias, no. */
  readonly sinSermones?: CargaFallida | null;
  readonly sinAcciones?: CargaFallida | null;
  readonly cargando?: boolean;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alEscribirNota: (sermonId: string | null) => void;
  readonly alAbrirNota: (nota: NotaSermon) => void;
  readonly alNuevaAccion: () => void;
  readonly alAbrirAccion: (accion: AccionSermon) => void;
  readonly alAlternarHecha: (id: string) => void;
  /** Abre el vídeo o el audio de un sermón, fuera de la aplicación. */
  readonly alAbrirFuera: (enlace: string) => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alBuscar?: (() => void) | undefined;
  /** De un abuso, en algo que ha publicado una iglesia. */
  readonly alAvisar: (sermonId: string) => void;
}

const DE_UNA_VEZ = 5;

export function PantallaSermones({
  sermones,
  deQueIglesia,
  notas,
  acciones,
  recientes,
  anteriores,
  ilegibles,
  fallo = null,
  sinSermones = null,
  sinAcciones = null,
  cargando = false,
  sitio,
  alEscribirNota,
  alAbrirNota,
  alNuevaAccion,
  alAbrirAccion,
  alAlternarHecha,
  alAbrirFuera,
  alLeer,
  alBuscar,
  alAvisar,
}: PropsPantallaSermones) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const cuandoEs = useCuandoEs();
  const [conAnteriores, setConAnteriores] = useState(false);
  const [cuantas, setCuantas] = useState(DE_UNA_VEZ);
  /** Del que se han abierto las opciones. */
  const [conOpciones, setConOpciones] = useState<Sermon | null>(null);

  const comunes = {
    titulo: t('sermones.titulo'),
    descripcion: t('sermones.descripcion'),
    conCandado: true,
  };
  if (cargando) return <PantallaBase {...comunes} mensajeCargando={t('sermones.cargando')} />;

  const hoy = diaDe(new Date().toISOString());
  const escribirDia = (cuando: string): string => {
    const dia = diaDe(cuando);
    return dia.slice(0, 4) === hoy.slice(0, 4)
      ? diaDeLaSemanaLegible(dia, i18n.language)
      : fechaBreve(dia, i18n.language, hoy);
  };
  const filaDeNota = (nota: NotaSermon) => {
    const delSermon = sermones.find(({ sermon }) => sermon.id === nota.sermonId)?.sermon.titulo;
    const titulo = rotuloDeNota(nota, delSermon ?? null);
    const dia = escribirDia(nota.creadaEn);
    return (
      <Fila
        key={nota.id}
        icono="sermones"
        titulo={titulo}
        detalle={
          delSermon === undefined || delSermon === null || delSermon === titulo
            ? dia
            : t('sermones.deUnSermon', { titulo: delSermon, fecha: dia })
        }
        alPulsar={() => alAbrirNota(nota)}
      />
    );
  };
  const casillaDe = (accion: AccionSermon) => {
    const detalle = cuandoEs(accion);
    return (
      <Casilla
        key={accion.id}
        etiqueta={accion.texto}
        {...(detalle === null ? {} : { detalle })}
        marcada={accion.completadaEn !== null}
        alCambiar={() => alAlternarHecha(accion.id)}
        alAbrir={() => alAbrirAccion(accion)}
      />
    );
  };
  const propuesto = [...acciones, ...recientes];

  return (
    <PantallaBase
      {...comunes}
      fallo={fallo}
      sinPestanas={conOpciones !== null}
      pie={
        conOpciones === null ? undefined : (
          <HojaInferior
            titulo={conOpciones.titulo ?? t('sermones.enlace.sinTitulo')}
            alCerrar={() => setConOpciones(null)}
          >
            <Fila
              icono="bandera"
              tinte="error"
              tono="error"
              titulo={t('iglesia.avisar.titulo')}
              detalle={t('iglesia.avisar.detalle')}
              alPulsar={() => alAvisar(conOpciones.id)}
            />
          </HojaInferior>
        )
      }
      botones={
        alBuscar === undefined
          ? []
          : [{ icono: 'buscar', etiqueta: t('sermones.buscar'), alPulsar: alBuscar }]
      }
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {ilegibles > 0 ? <Aviso texto={t('sermones.ilegibles', { count: ilegibles })} /> : null}

        <Seccion
          titulo={t('sermones.notasPropias')}
          accion={{
            icono: 'anadir',
            etiqueta: t('sermones.unaNota'),
            nombre: t('sermones.nuevaNota'),
            alPulsar: () => alEscribirNota(null),
          }}
        >
          {notas.length === 0 ? (
            <CajaPunteada texto={t('sermones.sinNotas')} />
          ) : (
            <GrupoFilas>{notas.slice(0, cuantas).map(filaDeNota)}</GrupoFilas>
          )}
          {notas.length <= cuantas ? null : (
            <Boton
              variante="texto"
              compacto
              etiqueta={t('sermones.verTodas', { count: notas.length })}
              onPress={() => setCuantas(notas.length)}
            />
          )}
        </Seccion>

        <Seccion
          titulo={t('sermones.acciones.titulo')}
          accion={{
            icono: 'anadir',
            etiqueta: t('sermones.acciones.uno'),
            nombre: t('sermones.acciones.nueva'),
            alPulsar: alNuevaAccion,
          }}
        >
          {sinAcciones !== null ? (
            <AvisoDeCarga carga={sinAcciones} />
          ) : propuesto.length === 0 ? (
            <CajaPunteada texto={t('sermones.acciones.sinAcciones')} />
          ) : (
            <GrupoFilas>{propuesto.map(casillaDe)}</GrupoFilas>
          )}
          {anteriores.length === 0 ? null : (
            <View style={{ gap: espaciado.sm }}>
              <Boton
                variante="texto"
                compacto
                etiqueta={
                  conAnteriores
                    ? t('sermones.acciones.ocultarHechas')
                    : t('sermones.acciones.verHechas', { count: anteriores.length })
                }
                onPress={() => setConAnteriores(!conAnteriores)}
              />
              {conAnteriores ? <GrupoFilas>{anteriores.map(casillaDe)}</GrupoFilas> : null}
            </View>
          )}
        </Seccion>

        <Seccion titulo={t('sermones.deTuIglesia')}>
          {sinSermones !== null ? (
            <AvisoDeCarga carga={sinSermones} />
          ) : sermones.length === 0 ? (
            <CajaPunteada texto={t('sermones.sinSermones')} />
          ) : (
            sermones.map((uno) => (
              <TarjetaDeSermon
                key={uno.sermon.id}
                {...uno}
                fecha={uno.sermon.fecha === null ? null : escribirDia(uno.sermon.fecha)}
                iglesia={deQueIglesia?.get(uno.sermon.iglesiaId ?? '') ?? null}
                alAbrirFuera={alAbrirFuera}
                alLeer={alLeer}
                alEscribirNota={() => alEscribirNota(uno.sermon.id)}
                alAbrirNota={alAbrirNota}
                alAbrirOpciones={() => setConOpciones(uno.sermon)}
              />
            ))
          )}
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
