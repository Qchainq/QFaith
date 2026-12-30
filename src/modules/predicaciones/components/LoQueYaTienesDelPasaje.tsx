// «Lo que ya tienes de este pasaje»: tus notas, lo que marcaste, lo que oíste y lo que ya
// preparaste. Tocar algo lo lleva a los apuntes, y tocarlo otra vez lo saca.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTextosDe } from '@modules/biblia/hooks/useBiblia';
import type { Lugar } from '@modules/biblia/models/biblia';
import type { PasajeGuardado } from '@modules/biblia/models/guardado';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Cargando } from '@shared/components/Cargando';
import { Emblema } from '@shared/components/Emblema';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { Estudio } from '@shared/services/contenido/predicacion';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { useLoQueYaTienes } from '../hooks/useLoQueYaTienes';
import { estaEnLosApuntes } from '../use-cases/estudio';
import { ASPECTO_DE_LO_TUYO, loTuyo, type AlgoTuyo } from './loQueSeLleva';

/** Con más, el camino hacia «Seguir» se haría largo. El resto está a un toque. */
const DE_UN_VISTAZO = 5;
/** Para saber qué es. Entero se lee en los apuntes, o donde esté. */
const RENGLONES = 3;

const lugarDe = ({ traduccionId, libro, capitulo }: PasajeGuardado): Lugar | null =>
  traduccionId === null ? null : { traduccionId, libro, capitulo };

export interface PropsLoQueYaTienesDelPasaje {
  readonly pasajes: readonly Referencia[];
  /** La que se prepara, que no se encuentra a sí misma. */
  readonly predicacionId: string;
  readonly estudio: Estudio;
  readonly alAlternar: (algo: AlgoTuyo) => void;
}

export function LoQueYaTienesDelPasaje({
  pasajes,
  predicacionId,
  estudio,
  alAlternar,
}: PropsLoQueYaTienesDelPasaje) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [todo, setTodo] = useState(false);
  const loQueHay = useLoQueYaTienes(pasajes, predicacionId);
  const { marcados, buscando, sinCargar } = loQueHay;
  const lugares = useMemo(
    () => marcados.map(lugarDe).filter((lugar) => lugar !== null),
    [marcados],
  );
  const { textoDe, estadoDe } = useTextosDe(lugares);
  const cosas = loTuyo(t, loQueHay, (marcado) => {
    const lugar = lugarDe(marcado);
    return lugar === null
      ? { versiculos: [], llegando: false }
      : { versiculos: textoDe(lugar), llegando: estadoDe(lugar) === 'llegando' };
  });
  const seVen = todo ? cosas : cosas.slice(0, DE_UN_VISTAZO);
  const hayAlgunaEnLosApuntes = cosas.some(({ paraLosApuntes }) =>
    estaEnLosApuntes(estudio, paraLosApuntes),
  );

  return (
    <Seccion
      titulo={t('predicaciones.pasaje.loTuyo.titulo')}
      {...(cosas.length === 0 ? {} : { descripcion: t('predicaciones.pasaje.loTuyo.ayuda') })}
    >
      <AvisoDeCarga carga={sinCargar} />
      {cosas.length === 0 ? (
        buscando ? (
          <Cargando mensaje={t('predicaciones.pasaje.loTuyo.buscando')} />
        ) : sinCargar === null ? (
          <CajaPunteada texto={t('predicaciones.pasaje.loTuyo.vacio')} />
        ) : null
      ) : (
        <View style={{ gap: espaciado.sm }}>
          <GrupoFilas>
            {seVen.map((algo) => (
              <FilaDeLoTuyo
                key={`${algo.deDonde} ${algo.clave}`}
                algo={algo}
                enLosApuntes={estaEnLosApuntes(estudio, algo.paraLosApuntes)}
                alPulsar={() => alAlternar(algo)}
              />
            ))}
          </GrupoFilas>
          {seVen.length === cosas.length ? null : (
            <Boton
              variante="texto"
              compacto
              etiqueta={t('predicaciones.pasaje.loTuyo.verTodo', { count: cosas.length })}
              onPress={() => setTodo(true)}
            />
          )}
          {hayAlgunaEnLosApuntes ? (
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('predicaciones.pasaje.loTuyo.dondeEsta')}
            </Texto>
          ) : null}
        </View>
      )}
    </Seccion>
  );
}

function FilaDeLoTuyo({
  algo: { deDonde, titulo, texto, llegando = false },
  enLosApuntes,
  alPulsar,
}: {
  readonly algo: AlgoTuyo;
  readonly enLosApuntes: boolean;
  readonly alPulsar: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const deQue = t(`predicaciones.pasaje.loTuyo.deDonde.${deDonde}`, { titulo });
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={llegando}
      accessibilityRole="checkbox"
      accessibilityLabel={texto === '' ? deQue : `${deQue}. ${texto}`}
      accessibilityHint={t(
        enLosApuntes ? 'predicaciones.pasaje.loTuyo.sacar' : 'predicaciones.pasaje.loTuyo.llevar',
      )}
      accessibilityState={{ checked: enLosApuntes, disabled: llegando }}
      estiloInterior={{
        flexDirection: 'row',
        gap: espaciado.sm + espaciado.xs,
        paddingVertical: espaciado.md - 2,
      }}
    >
      <Emblema {...ASPECTO_DE_LO_TUYO[deDonde]} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto nivel="pie" tono="secundario">
          {deQue}
        </Texto>
        {texto === '' ? null : (
          <Texto nivel="nota" numberOfLines={RENGLONES}>
            {texto}
          </Texto>
        )}
      </View>
      <View style={{ alignSelf: 'center' }}>
        <Icono
          nombre={enLosApuntes ? 'hecho' : 'anadir'}
          color={enLosApuntes ? colores.exito : colores.acento}
          tamano={22}
        />
      </View>
    </Pulsable>
  );
}
