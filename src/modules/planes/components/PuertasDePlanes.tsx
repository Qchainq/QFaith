// Las dos maneras de leer la Biblia que no salen de ningún catálogo: a la medida de cada cual, y
// con otros. Van arriba del todo, también sin conexión y sin un solo plan que enseñar.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Pareja } from '@shared/components/Pareja';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPuertasDePlanes {
  readonly alCrear: () => void;
  readonly alLeerEnGrupo: () => void;
}

export function PuertasDePlanes({ alCrear, alLeerEnGrupo }: PropsPuertasDePlanes) {
  const { t } = useTranslation();
  return (
    <Pareja>
      <Puerta
        icono="lectura"
        titulo={t('planes.propio.puertas.crear')}
        detalle={t('planes.propio.puertas.crearDetalle')}
        alPulsar={alCrear}
      />
      <Puerta
        icono="iglesia"
        titulo={t('planes.propio.puertas.grupo')}
        detalle={t('planes.propio.puertas.grupoDetalle')}
        alPulsar={alLeerEnGrupo}
      />
    </Pareja>
  );
}

function Puerta({
  icono,
  titulo,
  detalle,
  alPulsar,
}: {
  readonly icono: NombreIcono;
  readonly titulo: string;
  readonly detalle: string;
  readonly alPulsar: () => void;
}) {
  const { espaciado } = useTema();
  return (
    <TarjetaPulsable etiqueta={titulo} pista={detalle} relleno="md" alPulsar={alPulsar}>
      <Emblema icono={icono} tinte="oliva" />
      <View style={{ marginTop: espaciado.xs, gap: 2 }}>
        <Texto nivel="boton">{titulo}</Texto>
        <Texto nivel="nota" tono="secundario">
          {detalle}
        </Texto>
      </View>
    </TarjetaPulsable>
  );
}
