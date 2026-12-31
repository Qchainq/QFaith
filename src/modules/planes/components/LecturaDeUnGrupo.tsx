// La lectura de un grupo de la iglesia, vista desde Iglesia: por cuál va, unirse, o proponer una.
//
// Iglesia no sabe de planes: es `NavegacionRaiz` quien pone esto en su sitio. Lo que no se pueda
// traer no estorba allí: sin lista no sale nada, y en Planes ya se dice por qué.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

import { useLecturasDelGrupo } from '../hooks/useLecturaEnGrupo';
import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { dondeVaElGrupo } from '../models/grupo';
import type { DestinoDelGrupo } from '../models/loDelGrupo';

export interface PropsLecturaDeUnGrupo {
  readonly grupoId: string;
  /** Va dentro de la tarjeta de su grupo, y no como una parte de la pantalla. */
  readonly enSuTarjeta: boolean;
  readonly alAbrir: (destino: DestinoDelGrupo) => void;
}

export function LecturaDeUnGrupo({ grupoId, enSuTarjeta, alAbrir }: PropsLecturaDeUnGrupo) {
  const { t } = useTranslation();
  const hoy = elDiaDe(useAhora());
  const frases = useFrasesDelGrupo(hoy);
  const { datos } = useLecturasDelGrupo();
  if (datos === undefined) return null;

  const suyas = datos.lecturas.filter((una) => una.grupoId === grupoId && !una.cerrada);
  // Quien lo mira sin estar en él no lee con ellos, y no le toca proponerles nada.
  const puedoProponer = datos.sitios.some(
    ({ alcance, id }) => alcance === 'group' && id === grupoId,
  );
  if (suyas.length === 0 && !puedoProponer) return null;

  const filas =
    suyas.length === 0 ? (
      <Fila
        icono="planes"
        tinte="oliva"
        titulo={t('planes.grupo.enIglesia.ninguna')}
        detalle={t('planes.grupo.enIglesia.ningunaDetalle')}
        alPulsar={() => alAbrir({ que: 'proponer', grupoId })}
      />
    ) : (
      suyas.map((lectura) => (
        <Fila
          key={lectura.id}
          icono="planes"
          tinte="oliva"
          titulo={lectura.titulo}
          detalle={
            lectura.participo
              ? (frases.enCorto(lectura.lecturas, dondeVaElGrupo(lectura, hoy)) ??
                t('planes.grupo.final.titulo'))
              : t('planes.grupo.enIglesia.ver')
          }
          alPulsar={() => alAbrir({ que: 'lectura', id: lectura.id })}
        />
      ))
    );
  if (enSuTarjeta) return <View>{filas}</View>;
  return (
    <Seccion titulo={t('planes.grupo.enIglesia.titulo')}>
      <GrupoFilas>{filas}</GrupoFilas>
    </Seccion>
  );
}
