// «¿Qué tiempo vas a dedicar a Dios?»: orar y estudiar, cada uno con sus días, su momento y su
// rato. Encender uno ya basta: viene con lo que suele valer, y se cambia lo que se quiera.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoHora } from '@shared/components/CampoHora';
import { Tramo } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { RatoConDios } from '../../use-cases/organizar/formularioSemana';
import { MOMENTOS, type Momento } from '../../use-cases/organizar/huecos';
import type { RatoPuesto } from '../../use-cases/organizar/paraLaSemana';
import { enMinutos } from '../../use-cases/organizar/ratos';
import { CampoDeMinutos } from '../organizar/CampoDeMinutos';
import { ICONO_DE_BLOQUE, TINTE_DE_BLOQUE } from '../organizar/aspecto';
import { useYaPuesto, type PropsPregunta } from './comun';
import { DiasParaElegir } from './DiasParaElegir';

export interface PropsPreguntaDios extends PropsPregunta {
  /** Los ratos que ya están en la agenda esa semana. */
  readonly yaPuesto: Readonly<Record<'oracion' | 'estudio', readonly RatoPuesto[]>>;
  /** Los minutos que van de hoy. */
  readonly ahora: number;
}

const MEDIDAS = [10, 15, 30, 45, 60, 90];
const DE_LUNES_A_VIERNES = 5;
/** A la que se empieza al pedir una hora concreta. Es solo para no dar un campo vacío. */
const HORA_DE: Readonly<Record<Momento, string>> = {
  manana: '07:00',
  tarde: '15:00',
  noche: '21:00',
};
const A_UNA_HORA = 'hora';

export function PreguntaDios({ valores, cambiar, dias, hoy, ahora, yaPuesto }: PropsPreguntaDios) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  // Si hoy ya ha empezado, se empieza mañana: contando hoy, todos los días serían a media mañana.
  const porEmpezar = dias.filter((dia) => dia !== hoy || ahora < enMinutos(HORA_DE.manana));
  return (
    <>
      <Texto tono="secundario">{t('agenda.organizar.semana.dios.empieza')}</Texto>
      <View style={{ gap: espaciado.md }}>
        {(['oracion', 'estudio'] as const).map((cual) => (
          <UnRato
            key={cual}
            icono={ICONO_DE_BLOQUE[cual]}
            tinte={TINTE_DE_BLOQUE[cual]}
            nombre={t(`agenda.organizar.semana.dios.${cual}`)}
            rato={valores[cual]}
            dias={dias}
            porEmpezar={porEmpezar.length === 0 ? dias : porEmpezar}
            cadaSemana={valores.diosCadaSemana}
            puestos={yaPuesto[cual]}
            // Orar es de cada día; para estudiar, un par de ratos largos ya es mucho.
            deEntrada={cual === 'oracion' ? { minutos: 30 } : { minutos: 60, comoMucho: 2 }}
            alCambiar={(rato) => cambiar({ [cual]: rato })}
          />
        ))}
      </View>
      {valores.oracion === null && valores.estudio === null ? null : (
        <GrupoFilas>
          <Interruptor
            icono="repetir"
            tinte="azul"
            etiqueta={t('agenda.organizar.semana.cadaSemana')}
            detalle={t('agenda.organizar.semana.cadaSemanaDetalle')}
            valor={valores.diosCadaSemana}
            alCambiar={(diosCadaSemana) => cambiar({ diosCadaSemana })}
          />
        </GrupoFilas>
      )}
    </>
  );
}

function UnRato({
  icono,
  tinte,
  nombre,
  rato,
  dias,
  porEmpezar,
  cadaSemana,
  puestos,
  deEntrada: { minutos, comoMucho = 7 },
  alCambiar,
}: {
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  readonly nombre: string;
  readonly rato: RatoConDios | null;
  readonly dias: readonly string[];
  /** Entre los que se eligen al encenderlo. */
  readonly porEmpezar: readonly string[];
  readonly cadaSemana: boolean;
  readonly puestos: readonly RatoPuesto[];
  readonly deEntrada: { readonly minutos: number; readonly comoMucho?: number };
  readonly alCambiar: (rato: RatoConDios | null) => void;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const comoEsta = useYaPuesto()(puestos);

  const encender = (): void => {
    const conRato = new Set(puestos.flatMap((uno) => uno.dias));
    const libres = porEmpezar.filter((dia) => !conRato.has(dia)).map(diaDeLaSemanaDe);
    const entreSemana = libres.filter((dia) => dia <= DE_LUNES_A_VIERNES);
    const cuales = entreSemana.length === 0 ? libres : entreSemana;
    alCambiar({
      // Dos ratos de estudio, separados: el martes y el jueves mejor que el lunes y el martes.
      dias:
        comoMucho >= cuales.length
          ? cuales
          : cuales.filter((_, i) => i % 2 === (cuales.length > 3 ? 1 : 0)).slice(0, comoMucho),
      hora: '',
      momento: 'manana',
      minutos,
    });
  };

  return (
    <Superficie relleno="md">
      <View style={{ marginVertical: -espaciado.sm }}>
        <Interruptor
          icono={icono}
          tinte={tinte}
          etiqueta={nombre}
          {...(comoEsta === null ? {} : { detalle: comoEsta })}
          valor={rato !== null}
          alCambiar={(encendido) => {
            if (encendido) encender();
            else alCambiar(null);
          }}
        />
        {rato === null ? null : (
          <Tramo
            style={{
              gap: espaciado.md,
              paddingTop: espaciado.xs,
              paddingBottom: espaciado.sm + espaciado.xs,
            }}
          >
            <DiasParaElegir
              titulo={t('agenda.organizar.semana.queDias')}
              dias={dias}
              cadaSemana={cadaSemana}
              elegidos={rato.dias}
              alElegir={(elegidos) => alCambiar({ ...rato, dias: elegidos })}
            />
            <Opciones<Momento | typeof A_UNA_HORA>
              titulo={t('agenda.organizar.semana.queMomento')}
              opciones={[
                ...MOMENTOS.map((valor) => ({
                  valor,
                  etiqueta: t(`agenda.organizar.semana.momentos.${valor}`),
                })),
                { valor: A_UNA_HORA, etiqueta: t('agenda.organizar.semana.momentos.hora') },
              ]}
              valor={rato.hora === '' ? rato.momento : A_UNA_HORA}
              alElegir={(elegido) =>
                alCambiar(
                  elegido === A_UNA_HORA
                    ? { ...rato, hora: rato.hora === '' ? HORA_DE[rato.momento] : rato.hora }
                    : { ...rato, momento: elegido, hora: '' },
                )
              }
            />
            {rato.hora === '' ? null : (
              <CampoHora
                conAyuda
                etiqueta={t('agenda.organizar.semana.hora')}
                valor={rato.hora}
                // Borrarla entera no es dejar de querer una: se está escribiendo otra.
                alCambiar={(hora) => alCambiar({ ...rato, hora: hora === '' ? ' ' : hora })}
              />
            )}
            <CampoDeMinutos
              titulo={t('agenda.organizar.semana.cuantoRato')}
              medidas={MEDIDAS}
              valor={rato.minutos}
              alElegir={(cuantos) => {
                if (cuantos !== null) alCambiar({ ...rato, minutos: cuantos });
              }}
            />
          </Tramo>
        )}
      </View>
    </Superficie>
  );
}
