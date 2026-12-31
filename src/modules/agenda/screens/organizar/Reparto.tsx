// En qué se va el tiempo de una semana, por partes de la vida.
//
// Es para verlo. **Aquí no se dice si es mucho o poco**, ni se compara con otra semana ni con
// nadie, ni hay una meta: lo que haga falta lo sabe quien lo mira (invariante 12). Las partes van
// siempre en el mismo orden, y no de más a menos: ponerlas en fila ya sería una clasificación.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';
import { diaYMesCorto } from '@shared/i18n/fechas';
import { AMBITOS, type Ambito, type ClaseDeBloque } from '@shared/services/contenido/agenda';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  ICONO_DE_AMBITO,
  TINTE_DE_AMBITO,
  useDuracionLegible,
} from '../../components/organizar/aspecto';
import { BarraDeUnaParte } from '../../components/ver/BarraDeUnaParte';
import { DecirDeQue } from '../../components/ver/DecirDeQue';
import { UnaParte } from '../../components/ver/UnaParte';
import { useDecirDeQueEs, useDonde } from '../../hooks/useOrganizar';
import { DIAS_DE_LA_SEMANA, lunesDe } from '../../models/organizacion';
import type { Renglon } from '../../models/renglon';
import type { Hueco } from '../../use-cases/organizar/huecos';
import { repartoDeHoras } from '../../use-cases/organizar/reparto';
import { porDecir } from '../../use-cases/ver/deQueEs';
import { sinDecirDeQue } from '../../use-cases/ver/filtro';
import { loQueHayDetras } from '../../use-cases/ver/semanaPorPartes';
import type { PropsHerramienta } from './herramienta';

/** Con qué se empieza a apartar un rato de cada parte. En el formulario se cambia de un toque. */
const RATO_DE: Readonly<Record<Ambito, ClaseDeBloque>> = {
  ministerio: 'pendientes',
  familia: 'familia',
  personal: 'descanso',
  trabajo: 'pendientes',
};
const NINGUNO: readonly Renglon[] = [];

export function Reparto({
  agenda: { hay },
  organizado: { horario },
  cuando,
  pedida,
  alVolver,
  alAbrir,
  alEscribir,
}: PropsHerramienta) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { hoy } = cuando;
  const duracion = useDuracionLegible();
  const decir = useDecirDeQueEs();
  const estaSemana = lunesDe(hoy);
  const [lunes, setLunes] = useState(pedida ?? estaSemana);
  const [abierta, setAbierta] = useState<Ambito | 'sinDecir' | null>(null);

  const domingo = moverDia(lunes, DIAS_DE_LA_SEMANA - 1);
  const donde = useDonde(hay, horario, cuando, { desde: lunes, hasta: domingo });
  const { minutos, sinDecir, detras } = useMemo(() => {
    const siete = Array.from({ length: DIAS_DE_LA_SEMANA }, (_, i) => moverDia(lunes, i));
    return {
      ...repartoDeHoras(donde.dias, siete),
      detras: loQueHayDetras(donde.dias, siete),
    };
  }, [donde.dias, lunes]);
  const laMasLarga = Math.max(sinDecir, ...AMBITOS.map((ambito) => minutos[ambito]));
  const cerrar = (): void => setAbierta(null);

  const corto = (dia: string): string => diaYMesCorto(dia, i18n.language);
  const suSemana = t('agenda.organizar.reparto.semana', {
    desde: corto(lunes),
    hasta: corto(domingo),
  });
  const apartar = (ambito: Ambito, hueco: Hueco | undefined): void =>
    alEscribir({
      clase: 'cita',
      ambito,
      bloque: RATO_DE[ambito],
      // Sin un hueco a la vista se abre igual, y la hora se pone en el formulario.
      ...(hueco === undefined
        ? {}
        : { fecha: hueco.dia, hora: hueco.hora, horaFin: hueco.horaFin }),
    });

  const encima =
    abierta === null
      ? null
      : abierta === 'sinDecir'
        ? {
            titulo: t('agenda.ver.deQue.titulo'),
            comoHoja: true,
            alCerrar: cerrar,
            contenido: (
              <DecirDeQue
                porDecir={porDecir(hay.apuntes, sinDecirDeQue(detras.get(null) ?? NINGUNO))}
                hoy={hoy}
                fallo={falloDeLoUltimo([decir, 'errores.guardar'])}
                alDecir={(ids, ambito) => decir.mutate({ ids, ambito })}
                alAcabar={cerrar}
              />
            ),
          }
        : {
            titulo: t('agenda.organizar.reparto.deCadaParte', {
              parte: t(`agenda.ambitos.${abierta}`),
              cuanto: duracion(minutos[abierta]),
            }),
            comoHoja: true,
            alCerrar: cerrar,
            contenido: (
              <UnaParte
                ambito={abierta}
                renglones={detras.get(abierta) ?? NINGUNO}
                desde={lunes > hoy ? lunes : hoy}
                hay={hay}
                horario={horario}
                cuando={cuando}
                alAbrir={alAbrir}
                alApartar={(hueco) => apartar(abierta, hueco)}
              />
            ),
          };

  return (
    <PantallaBase
      titulo={t('agenda.organizar.reparto.titulo')}
      alVolver={alVolver}
      fallo={falloDeLoUltimo([decir, 'errores.guardar'])}
      encima={encima}
    >
      <Desplazable separacion="lg">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
          <BotonDeIcono
            icono="volver"
            etiqueta={t('agenda.organizar.reparto.anterior')}
            alPulsar={() => setLunes(moverDia(lunes, -DIAS_DE_LA_SEMANA))}
          />
          <View style={{ flex: 1 }} accessible accessibilityLiveRegion="polite">
            <Texto nivel="boton" style={{ textAlign: 'center' }}>
              {suSemana}
            </Texto>
            {lunes === estaSemana ? (
              <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
                {t('agenda.organizar.reparto.estaSemana')}
              </Texto>
            ) : null}
          </View>
          <BotonDeIcono
            icono="seguir"
            etiqueta={t('agenda.organizar.reparto.siguiente')}
            alPulsar={() => setLunes(moverDia(lunes, DIAS_DE_LA_SEMANA))}
          />
        </View>
        {laMasLarga === 0 ? (
          <EstadoVacio
            loTuyo
            icono="medir"
            titulo={t('agenda.organizar.reparto.vacio.titulo')}
            mensaje={t('agenda.organizar.reparto.vacio.texto')}
          />
        ) : (
          <>
            <GrupoFilas>
              {AMBITOS.map((ambito) => {
                const titulo = t(`agenda.ambitos.${ambito}`);
                const cuanto =
                  minutos[ambito] === 0
                    ? t('agenda.organizar.reparto.nada')
                    : duracion(minutos[ambito]);
                return (
                  <BarraDeUnaParte
                    key={ambito}
                    icono={ICONO_DE_AMBITO[ambito]}
                    tinte={TINTE_DE_AMBITO[ambito]}
                    titulo={titulo}
                    cuanto={cuanto}
                    parte={minutos[ambito] / laMasLarga}
                    nombre={t('agenda.organizar.reparto.deCadaParte', { parte: titulo, cuanto })}
                    alPulsar={() => setAbierta(ambito)}
                  />
                );
              })}
              {sinDecir === 0 ? null : (
                <BarraDeUnaParte
                  icono="etiqueta"
                  tinte="neutro"
                  titulo={t('agenda.organizar.reparto.sinDecir')}
                  cuanto={duracion(sinDecir)}
                  parte={sinDecir / laMasLarga}
                  nombre={t('agenda.organizar.reparto.deCadaParte', {
                    parte: t('agenda.organizar.reparto.sinDecir'),
                    cuanto: duracion(sinDecir),
                  })}
                  alPulsar={() => setAbierta('sinDecir')}
                />
              )}
            </GrupoFilas>
            <Texto nivel="nota" tono="secundario">
              {t('agenda.organizar.reparto.comoSeCuenta')}
            </Texto>
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
