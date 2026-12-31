// Lo que toca leer hoy de los planes, en una línea. Un toque y se está leyendo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Renglon } from '@modules/agenda/models/renglon';
import { CALLADO } from '@shared/components/dibujos/adornos';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

/** Quien sigue más de dos planes a la vez los tiene todos en Planes. */
const EN_INICIO = 2;

export interface PropsLecturaDeHoy {
  /** De la agenda de hoy, las de origen `lectura`. Al menos una. */
  readonly lecturas: readonly Renglon[];
  /** La abre en la Biblia, por donde se iba. */
  readonly alLeer: (lectura: Renglon) => void;
  /** Abre su plan. */
  readonly alVer: (lectura: Renglon) => void;
  readonly alVerPlanes: () => void;
}

export function LecturaDeHoy({ lecturas, alLeer, alVer, alVerPlanes }: PropsLecturaDeHoy) {
  const { t } = useTranslation();
  const [primera] = lecturas;
  if (primera === undefined) return null;
  // Lo que queda por leer, antes: si alguna no cabe, que sea de las que ya están.
  const enOrden = [...lecturas].sort((a, b) => Number(a.hecho) - Number(b.hecho));
  return (
    <Seccion
      titulo={t('inicio.lecturaDeHoy.titulo')}
      accion={
        lecturas.length === 1
          ? { etiqueta: t('inicio.lecturaDeHoy.verPlan'), alPulsar: () => alVer(primera) }
          : { etiqueta: t('inicio.lecturaDeHoy.verPlanes'), alPulsar: alVerPlanes }
      }
    >
      <GrupoFilas>
        {enOrden.slice(0, EN_INICIO).map((lectura) => (
          <Fila
            key={lectura.id}
            icono={lectura.hecho === true ? 'hecho' : 'biblia'}
            tinte="oliva"
            titulo={lectura.titulo}
            {...(lectura.deQue === undefined ? {} : { detalle: lectura.deQue })}
            {...(lectura.hecho === true ? { valor: t('inicio.lecturaDeHoy.leida') } : {})}
            alPulsar={() => (lectura.hecho === true ? alVer(lectura) : alLeer(lectura))}
          />
        ))}
      </GrupoFilas>
    </Seccion>
  );
}

const UNA_CUALQUIERA: Renglon = {
  de: 'lectura',
  id: '',
  dia: '',
  titulo: ' ',
  deQue: ' ',
  hora: null,
  horaFin: null,
  lugar: '',
  encargadaA: '',
  hecho: false,
  tramo: null,
  deCadaDia: false,
};

/**
 * El sitio de la línea, mientras se averigua qué toca. Es ella misma sin verse: ocupa lo mismo
 * con cualquier letra, y lo de debajo no salta al llegar.
 */
export function SitioDeLaLectura() {
  const nada = (): void => undefined;
  return (
    <View {...CALLADO} style={{ opacity: 0, pointerEvents: 'none' }}>
      <LecturaDeHoy lecturas={[UNA_CUALQUIERA]} alLeer={nada} alVer={nada} alVerPlanes={nada} />
    </View>
  );
}
