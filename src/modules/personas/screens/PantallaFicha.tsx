// La ficha de alguien, en tres partes: lo que hace falta antes de verle, lo que se ha vivido con
// él, y lo suyo que no cambia de un día para otro. Pantalla pura.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { HojaDeQuienEsAcompanado } from '@modules/acompanamiento/models/hojas';
import type { PideHablar } from '@modules/acompanamiento/use-cases/loQuePide';
import type { ComoParticipa } from '@modules/acompanamiento/use-cases/participar';
import type { LoDeUnaPersona } from '@modules/acompanamiento/use-cases/reunir';
import type { Apunte } from '@modules/agenda/models/apunte';
import { Desplazable } from '@shared/components/Desplazable';
import { Monograma } from '@shared/components/Monograma';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';

import { Ahora, type LoQueSeHaceAhora } from '../components/ficha/Ahora';
import { DE_UNA_VEZ, SuHistoria } from '../components/ficha/SuHistoria';
import { Sobre } from '../components/ficha/Sobre';
import type { Persona } from '../models/persona';
import { compromisosCon } from '../use-cases/compromisosCon';
import { historiaDe, type ParteDeLaHistoria } from '../use-cases/historia';
import type { Momento } from '../use-cases/loQueViene';
import type { LoSuyo } from '../use-cases/repartir';

export const PARTES_DE_LA_FICHA = ['ahora', 'historia', 'sobre'] as const;
export type ParteDeLaFicha = (typeof PARTES_DE_LA_FICHA)[number];

/** Lo que se está mirando. Lo guarda quien se queda montado: al abrir algo, la ficha se cierra. */
export interface LoQueSeMira {
  readonly parte: ParteDeLaFicha;
  readonly solo: ParteDeLaHistoria | null;
  readonly cuantas: number;
}

export const AL_ABRIRLA: LoQueSeMira = { parte: 'ahora', solo: null, cuantas: DE_UNA_VEZ };

/** Con más letras, el nombre no cabe al lado de las otras dos partes. */
const NOMBRE_CORTO = 9;

const dePila = (nombre: string): string => nombre.trim().split(/\s+/)[0] ?? '';

export interface PropsPantallaFicha extends LoQueSeHaceAhora {
  readonly persona: Persona;
  readonly suyo: LoSuyo;
  /** Todo lo de la agenda: lo que uno se llevó de una charla no nombra a nadie. */
  readonly apuntes: readonly Apunte[];
  readonly lo: LoDeUnaPersona;
  readonly participa: ComoParticipa;
  readonly pide: PideHablar | null;
  readonly haContado: boolean;
  /** Ha compartido una oración, y todavía no se está orando por ella. */
  readonly pideOracion?: boolean;
  readonly momento: Momento;
  readonly faltaAlgo?: CargaFallida | null;
  readonly sinProceso?: CargaFallida | null;
  readonly fallo?: string | null;
  readonly trabajando?: boolean;
  readonly mira: LoQueSeMira;
  readonly sitio?: Sitio;
  readonly alMirar: (cambio: Partial<LoQueSeMira>) => void;
  readonly alEditar: () => void;
  readonly alQuitar: () => void;
  readonly alTerminarYQuitar: () => void;
  readonly alVolver: () => void;
}

/** Lo que ella enseña, si participa y se puede abrir. */
const hojaDe = (participa: ComoParticipa): HojaDeQuienEsAcompanado | null =>
  participa.que === 'participa' ? (participa.el?.hoja ?? null) : null;

export function PantallaFicha({
  persona,
  suyo,
  apuntes,
  lo,
  participa,
  pide,
  haContado,
  pideOracion = false,
  momento,
  faltaAlgo = null,
  sinProceso = null,
  fallo = null,
  trabajando = false,
  mira: { parte, solo, cuantas },
  sitio,
  alMirar,
  alEditar,
  alQuitar,
  alTerminarYQuitar,
  alVolver,
  ...hacer
}: PropsPantallaFicha) {
  const { t } = useTranslation();
  const { nombre } = persona;
  const hoja = hojaDe(participa);
  const compromisos = useMemo(
    () => compromisosCon(suyo, apuntes, hoja?.hechos ?? [], momento.hoy),
    [suyo, apuntes, hoja, momento.hoy],
  );
  const historia = useMemo(
    // Solo la que se mira: con años de charlas, juntarla cuesta.
    () => (parte === 'historia' ? historiaDe({ suyo, lo, hoja, apuntes, momento }) : []),
    [parte, suyo, lo, hoja, apuntes, momento],
  );
  const corto = dePila(nombre);
  const sobre = t('personas.ficha.partes.sobre', { nombre: corto });
  const etiquetaDe = (una: ParteDeLaFicha): string => {
    if (una !== 'sobre') return t(`personas.ficha.partes.${una}`);
    return corto.length > NOMBRE_CORTO ? t('personas.ficha.partes.susDatos') : sobre;
  };

  const cuerpos: Readonly<Record<ParteDeLaFicha, () => React.JSX.Element>> = {
    ahora: () => (
      <Ahora
        persona={persona}
        suyo={suyo}
        lo={lo}
        hoja={hoja}
        pide={pide}
        haContado={haContado}
        pideOracion={pideOracion}
        participa={participa.que === 'participa'}
        compromisos={compromisos}
        momento={momento}
        faltaAlgo={faltaAlgo}
        sinProceso={sinProceso}
        trabajando={trabajando}
        {...hacer}
      />
    ),
    historia: () => (
      <SuHistoria
        nombre={nombre}
        historia={historia}
        solo={solo}
        cuantas={cuantas}
        faltaAlgo={faltaAlgo}
        sinProceso={sinProceso}
        alVerSolo={(otra) => alMirar({ solo: otra, cuantas: DE_UNA_VEZ })}
        alVerMas={() => alMirar({ cuantas: cuantas + DE_UNA_VEZ })}
        alAbrir={hacer.alAbrir}
        alAbrirDeLaAgenda={hacer.alAbrirDeLaAgenda}
        alAbrirOracion={hacer.alAbrirOracion}
      />
    ),
    sobre: () => (
      <Sobre
        persona={persona}
        lo={lo}
        participa={participa}
        hoy={momento.hoy}
        alAbrir={hacer.alAbrir}
        alQuitar={alQuitar}
        alTerminarYQuitar={alTerminarYQuitar}
      />
    ),
  };

  return (
    <PantallaBase
      titulo={nombre}
      junto={<Monograma nombre={nombre} tamano="grande" enBlanco />}
      alVolver={alVolver}
      cabeceraSeVa
      fallo={fallo}
      botones={[{ icono: 'editar', etiqueta: t('personas.editar'), alPulsar: alEditar }]}
      bajoElTitulo={
        <Segmentos
          nombre={t('personas.ficha.partes.titulo')}
          opciones={PARTES_DE_LA_FICHA.map((valor) => ({
            valor,
            etiqueta: etiquetaDe(valor),
            ...(valor === 'sobre' ? { nombre: sobre } : {}),
          }))}
          valor={parte}
          alElegir={(otra) => alMirar({ parte: otra })}
        />
      }
    >
      {/* Otra parte empieza por arriba, donde están las tres. */}
      <Desplazable key={parte} separacion="lg" sitio={sitio}>
        {cuerpos[parte]()}
      </Desplazable>
    </PantallaBase>
  );
}
