// Primera parada: elegir el pasaje, leerlo aquí mismo y ver lo que ya se tiene de él.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';

import { CampoDePasaje } from '@modules/biblia/components/CampoDePasaje';
import { pasajesAlGuardar } from '@modules/biblia/use-cases/enlazarPasajes';
import { useLetraAlLeer } from '@modules/biblia/hooks/useLetraAlLeer';
import { Desplazable } from '@shared/components/Desplazable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { claveDeReferencia, type Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import type { PropsDeParada } from '../components/deParada';
import { LoQueYaTienesDelPasaje } from '../components/LoQueYaTienesDelPasaje';
import type { AlgoTuyo } from '../components/loQueSeLleva';
import type { Guardandose } from '../components/MarcoQueSeGuarda';
import { MarcoDeParada } from '../components/MarcoDeParada';
import { PasajesQueSeLeen } from '../components/PasajesQueSeLeen';
import { useParteDelTaller } from '../hooks/useParteDelTaller';
import { estaEnLosApuntes, llevarALosApuntes, sacarDeLosApuntes } from '../use-cases/estudio';

export function PantallaPasaje({ predicacion, alTocar, alLeer, alIr, alVolver }: PropsDeParada) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [letra] = useLetraAlLeer();
  const parte = useParteDelTaller(predicacion, 'pasaje');
  const { valores, cambiar } = parte;
  const { pasajes, estudio } = valores;
  /** El que se escribe, mientras no se sabe cuál es. */
  const [pasaje, setPasaje] = useState('');
  const [sinReconocer, setSinReconocer] = useState(false);

  // El que se escribió sin llegar a añadirlo también es suyo: se añade al irse. Si no se
  // sabe cuál es, se dice en vez de tirarlo.
  const guardado: Guardandose = {
    ...parte,
    error: sinReconocer ? 'biblia.enlazar.sinReconocer' : parte.error,
    sinGuardar: sinReconocer || parte.sinGuardar,
    asentar: () => {
      if (pasaje.trim() !== '') {
        try {
          cambiar({ pasajes: pasajesAlGuardar(t, { pasajes, pasaje }) });
        } catch {
          setSinReconocer(true);
          return Promise.resolve(false);
        }
        setPasaje('');
      }
      return parte.asentar();
    },
    descartar: () => {
      setPasaje('');
      setSinReconocer(false);
      parte.descartar();
    },
  };

  const escribir = (cambio: { pasajes?: Referencia[]; pasaje?: string }): void => {
    setSinReconocer(false);
    if (cambio.pasaje !== undefined) setPasaje(cambio.pasaje);
    if (cambio.pasajes !== undefined) cambiar({ pasajes: cambio.pasajes });
  };
  const alternar = ({ paraLosApuntes }: AlgoTuyo): void => {
    const estaba = estaEnLosApuntes(estudio, paraLosApuntes);
    cambiar(({ estudio: suyo }) => ({
      estudio: (estaba ? sacarDeLosApuntes : llevarALosApuntes)(suyo, paraLosApuntes),
    }));
    void parte.asentar();
    AccessibilityInfo.announceForAccessibility(
      t(estaba ? 'predicaciones.pasaje.loTuyo.sacado' : 'predicaciones.pasaje.loTuyo.llevado'),
    );
  };
  const sinPasaje = pasajes.length === 0;

  return (
    <MarcoDeParada
      parada="pasaje"
      predicacion={predicacion}
      guardado={guardado}
      alTocar={alTocar}
      alIr={alIr}
      alVolver={alVolver}
    >
      {(seguir) => (
        <Desplazable separacion="lg">
          {sinPasaje ? (
            <View style={{ gap: espaciado.md }}>
              <View style={{ gap: espaciado.xs }}>
                <Texto nivel="tituloSecundario" serif accessibilityRole="header">
                  {t('predicaciones.pasaje.cual')}
                </Texto>
                <Texto tono="secundario">{t('predicaciones.pasaje.cualAyuda')}</Texto>
              </View>
              <CampoDePasaje escritos={{ pasajes, pasaje }} alCambiar={escribir} siempreAbierto />
            </View>
          ) : (
            <>
              <View style={{ gap: espaciado.md }}>
                <Superficie>
                  <PasajesQueSeLeen
                    pasajes={pasajes}
                    letra={letra}
                    alLeer={alLeer}
                    alQuitar={(uno) => {
                      cambiar(({ pasajes: estos }) => ({
                        pasajes: estos.filter(
                          (otro) => claveDeReferencia(otro) !== claveDeReferencia(uno),
                        ),
                      }));
                      void parte.asentar();
                    }}
                  />
                </Superficie>
                <CampoDePasaje escritos={{ pasajes, pasaje }} alCambiar={escribir} />
              </View>
              <LoQueYaTienesDelPasaje
                pasajes={pasajes}
                predicacionId={predicacion.id}
                estudio={estudio}
                alAlternar={alternar}
              />
            </>
          )}
          {seguir}
        </Desplazable>
      )}
    </MarcoDeParada>
  );
}
