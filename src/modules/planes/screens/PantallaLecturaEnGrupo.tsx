// Una lectura en grupo por dentro: qué se lee hoy, por dónde va cada cual, quién la ha leído y
// qué se lleva. Pantalla pura.
//
// Nunca se dice quién falta por leer, ni a quien la organiza: lo que no se ha contado, no está.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase, type PropsPantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';

import { FinalDelGrupo } from '../components/FinalDelGrupo';
import { HoyDelGrupo, MiSitioEnElGrupo, type MiSitio } from '../components/HoyDelGrupo';
import { LibrosDelGrupo } from '../components/LibrosDelGrupo';
import { LoDeUnaDelGrupo, type PropsLoDeUnaDelGrupo } from '../components/LoDeUnaDelGrupo';
import { SemanaDelGrupo } from '../components/SemanaDelGrupo';
import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import type { DondeVaElGrupo } from '../models/grupo';
import type { LecturaDelGrupo } from '../models/loDelGrupo';

const NINGUNA: ReadonlySet<number> = new Set();

export interface PropsPantallaLecturaEnGrupo {
  readonly lectura: LecturaDelGrupo;
  readonly hoy: string;
  readonly donde: DondeVaElGrupo;
  /** `null` si no hay plan, o si aún se está leyendo. */
  readonly mio: MiSitio | null;
  /** Se participa, y el plan no está en este teléfono. */
  readonly faltaElPlan: boolean;
  readonly deAntes: boolean;
  readonly alReintentar: () => void;
  /** Lo que se acaba de hacer, ya traducido. */
  readonly hecho: string | null;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly trabajando: boolean;
  readonly menu: readonly AccionDeMenu[];
  /** Lo que se pregunta o se elige desde abajo. */
  readonly hoja?: PropsPantallaBase['pie'];
  readonly sitio?: Sitio;
  /** Lo que se vive alrededor de la de hoy, o de la última. */
  readonly deUna: Omit<PropsLoDeUnaDelGrupo, 'hoy' | 'trabajando'>;
  readonly alLeer: (numero: number) => void;
  readonly alAbrirUna: (numero: number) => void;
  readonly alIrConElGrupo: (numero: number) => void;
  readonly alPonerEnMarcha: () => void;
  readonly alCompartir: (comparto: boolean) => void;
  readonly alVerQuienes: () => void;
  readonly alPrepararReunion: () => void;
  /** Solo en las de invitación. */
  readonly alInvitar: (() => void) | null;
  readonly alProponerOtra: () => void;
  readonly alVolver: () => void;
}

export function PantallaLecturaEnGrupo({
  lectura,
  hoy,
  donde,
  mio,
  faltaElPlan,
  deAntes,
  alReintentar,
  hecho,
  fallo,
  trabajando,
  menu,
  hoja,
  sitio,
  deUna,
  alLeer,
  alAbrirUna,
  alIrConElGrupo,
  alPonerEnMarcha,
  alCompartir,
  alVerQuienes,
  alPrepararReunion,
  alInvitar,
  alProponerOtra,
  alVolver,
}: PropsPantallaLecturaEnGrupo) {
  const { t } = useTranslation();
  const frases = useFrasesDelGrupo(hoy);
  const { lecturas, cerrada } = lectura;
  const leidas = mio?.leidas ?? NINGUNA;
  const acabada = cerrada || donde.clase === 'terminado';
  return (
    <PantallaBase
      titulo={lectura.titulo}
      descripcion={frases.conQuien(lectura)}
      cabeceraSeVa
      alVolver={alVolver}
      menu={menu}
      fallo={fallo}
      sinPestanas={hoja !== undefined}
      pie={hoja}
    >
      <Desplazable separacion="xl" sitio={sitio}>
        {hecho === null ? null : <Aviso clase="hecho" texto={hecho} />}
        {deAntes ? (
          <AvisoDeCarga
            carga={{ error: 'errores.cargar', alReintentar }}
            texto={t('planes.grupo.deAntes')}
          />
        ) : null}
        {faltaElPlan && !acabada ? (
          <Aviso tinte="oliva" icono="planes" texto={t('planes.grupo.sinPlan.texto')}>
            <Boton
              compacto
              variante="secundario"
              etiqueta={t('planes.grupo.sinPlan.poner')}
              onPress={alPonerEnMarcha}
            />
          </Aviso>
        ) : null}

        {acabada ? (
          <FinalDelGrupo
            lectura={lectura}
            leidaEntera={donde.clase === 'terminado'}
            actual={mio?.actual ?? null}
            hoy={hoy}
            alSeguir={alLeer}
            alProponerOtra={alProponerOtra}
          />
        ) : (
          <>
            <HoyDelGrupo
              lecturas={lecturas}
              donde={donde}
              hoy={hoy}
              leidas={leidas}
              alAbrir={alLeer}
            />
            {mio === null ? null : (
              <MiSitioEnElGrupo
                lecturas={lecturas}
                donde={donde}
                mio={mio}
                trabajando={trabajando}
                alIrConElGrupo={alIrConElGrupo}
                alSeguir={alLeer}
              />
            )}
            <LibrosDelGrupo calendario={lectura} hoy={hoy} />
          </>
        )}

        {/* Antes de empezar todavía no hay nada que contarse. */}
        {donde.clase === 'porEmpezar' ? null : (
          <LoDeUnaDelGrupo {...deUna} hoy={hoy} trabajando={trabajando} sinHuecos={acabada} />
        )}

        <SemanaDelGrupo calendario={lectura} hoy={hoy} leidas={leidas} alAbrir={alAbrirUna} />

        <Seccion titulo={t('planes.grupo.grupo.titulo')}>
          <GrupoFilas>
            <Fila
              icono="iglesia"
              tinte="oliva"
              titulo={t('planes.grupo.grupo.quienes')}
              detalle={t('planes.grupo.personas', { count: lectura.personas })}
              alPulsar={alVerQuienes}
            />
            {alInvitar === null || cerrada ? null : (
              <Fila
                icono="compartir"
                tinte="azul"
                titulo={t('planes.grupo.grupo.invitar')}
                detalle={lectura.codigo ?? ''}
                alPulsar={alInvitar}
              />
            )}
            <Fila
              icono="calendario"
              tinte="dorado"
              titulo={t('planes.grupo.grupo.reunion')}
              detalle={t('planes.grupo.grupo.reunionDetalle')}
              alPulsar={alPrepararReunion}
            />
          </GrupoFilas>
        </Seccion>

        {/* En una terminada solo queda poder quitar lo que se compartió. */}
        {cerrada && !lectura.comparto ? null : (
          <GrupoFilas>
            <Interruptor
              icono="ver"
              tinte="neutro"
              etiqueta={t('planes.grupo.compartir.etiqueta')}
              explicacion={t('planes.grupo.compartir.explicacion')}
              valor={lectura.comparto}
              alCambiar={(comparto) => {
                if (!trabajando) alCompartir(comparto);
              }}
            />
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
