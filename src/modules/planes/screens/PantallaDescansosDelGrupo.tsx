// Las semanas en que el grupo no lee: Semana Santa, un campamento. Pantalla pura.
//
// Mueve el calendario de todo el mundo, así que antes de ponerlo se ve hasta cuándo quedaría.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { diasEntre } from '@modules/agenda/models/repeticion';
import { Boton } from '@shared/components/Boton';
import { CampoFecha } from '@shared/components/CampoFecha';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { moverDia } from '@shared/i18n/calendario';
import { diaYMesCorto, fechaLegible } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { conDescanso, cuandoTerminaElGrupo, type CalendarioDelGrupo } from '../models/grupo';
import type { Descanso } from '../models/planPropio';

const UNA_SEMANA = 6;
/** Lo que deja el servidor en uno solo: tres meses. */
const DIAS_DE_UN_DESCANSO = 92;

export interface PropsPantallaDescansosDelGrupo {
  readonly calendario: CalendarioDelGrupo;
  readonly hoy: string;
  readonly trabajando: boolean;
  readonly fallo: string | null;
  readonly alPoner: (descanso: Descanso) => void;
  readonly alQuitar: (desde: string) => void;
  readonly alVolver: () => void;
}

export function PantallaDescansosDelGrupo({
  calendario,
  hoy,
  trabajando,
  fallo,
  alPoner,
  alQuitar,
  alVolver,
}: PropsPantallaDescansosDelGrupo) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const idioma = i18n.language;
  // Lo que ya ha pasado no se puede descansar: se propone desde mañana, o desde que empiece. Y
  // no sobre uno que ya está puesto.
  const manana = moverDia(hoy, 1);
  const alPrincipio = calendario.descansos.reduce(
    (dia, uno) => (uno.desde <= dia && dia <= uno.hasta ? moverDia(uno.hasta, 1) : dia),
    calendario.empieza > manana ? calendario.empieza : manana,
  );
  const [desde, setDesde] = useState(alPrincipio);
  const [hasta, setHasta] = useState(moverDia(alPrincipio, UNA_SEMANA));

  const antes = cuandoTerminaElGrupo(calendario);
  const despues = cuandoTerminaElGrupo({
    ...calendario,
    descansos: conDescanso(calendario.descansos, { desde, hasta }),
  });
  const cabe = diasEntre(desde, hasta) < DIAS_DE_UN_DESCANSO;
  const escrito = (uno: Descanso): string =>
    uno.desde === uno.hasta
      ? t('planes.grupo.descansos.unDia', { dia: diaYMesCorto(uno.desde, idioma) })
      : t('planes.grupo.descansos.delAl', {
          desde: diaYMesCorto(uno.desde, idioma),
          hasta: diaYMesCorto(uno.hasta, idioma),
        });

  return (
    <PantallaBase
      forma="clara"
      titulo={t('planes.grupo.descansos.titulo')}
      descripcion={t('planes.grupo.descansos.explicacion')}
      sinPestanas
      alVolver={alVolver}
      volverInactivo={trabajando}
      fallo={fallo}
    >
      <Desplazable separacion="xl">
        <Seccion titulo={t('planes.grupo.descansos.nuevo')}>
          <Tramo style={{ gap: espaciado.md }}>
            <CampoFecha
              etiqueta={t('planes.grupo.descansos.desde')}
              valor={desde}
              alCambiar={(dia) => {
                setDesde(dia);
                // El final va detrás del principio, y conserva lo que duraba.
                if (hasta < dia) setHasta(moverDia(dia, Math.max(0, diasEntre(desde, hasta))));
              }}
              cuando="porVenir"
              obligatoria
            />
            <CampoFecha
              etiqueta={t('planes.grupo.descansos.hasta')}
              valor={hasta}
              alCambiar={setHasta}
              cuando="porVenir"
              desde={desde}
              obligatoria
            />
            <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
              {!cabe
                ? t('planes.grupo.descansos.masLargo')
                : despues === antes
                  ? t('planes.grupo.descansos.noMueve')
                  : t('planes.grupo.descansos.seMueve', {
                      dia: fechaLegible(despues, idioma),
                      antes: fechaLegible(antes, idioma),
                    })}
            </Texto>
            <Boton
              etiqueta={t('planes.grupo.descansos.poner')}
              deshabilitado={!cabe}
              cargando={trabajando}
              onPress={() => alPoner({ desde, hasta })}
            />
          </Tramo>
        </Seccion>
        <Seccion titulo={t('planes.grupo.descansos.puestos')}>
          {calendario.descansos.length === 0 ? (
            <Texto tono="secundario">{t('planes.grupo.descansos.ninguno')}</Texto>
          ) : (
            <GrupoFilas>
              {calendario.descansos.map((uno) => (
                <Fila
                  key={uno.desde}
                  icono="ocaso"
                  tinte="oliva"
                  titulo={escrito(uno)}
                  quitar={{
                    nombre: t('planes.grupo.descansos.quitar', { cual: escrito(uno) }),
                    alPulsar: () => {
                      if (!trabajando) alQuitar(uno.desde);
                    },
                  }}
                />
              ))}
            </GrupoFilas>
          )}
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
