// A quién se nombra en las citas y en las oraciones y no tiene ficha: un toque y la tiene.
//
// Son pocos, van al final y se pueden quitar de en medio. Hay a quien se nombra y no se
// acompaña.
import { useTranslation } from 'react-i18next';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Seccion } from '@shared/components/Seccion';

export interface PropsSeNombran {
  readonly nombres: readonly string[];
  /** Se está añadiendo a alguien. */
  readonly trabajando: boolean;
  readonly alAnadir: (nombre: string) => void;
  readonly alOcultar: () => void;
}

export function SeNombran({ nombres, trabajando, alAnadir, alOcultar }: PropsSeNombran) {
  const { t } = useTranslation();
  return (
    <Seccion
      titulo={t('personas.seNombran.titulo')}
      descripcion={t('personas.seNombran.texto')}
      accion={{
        etiqueta: t('personas.seNombran.ocultar'),
        nombre: t('personas.seNombran.ocultarNombre'),
        alPulsar: alOcultar,
      }}
    >
      <Fichas>
        {nombres.map((nombre) => (
          <Ficha
            key={nombre}
            accion
            icono="anadir"
            etiqueta={nombre}
            nombre={t('personas.seNombran.anadir', { nombre })}
            deshabilitada={trabajando}
            alPulsar={() => alAnadir(nombre)}
          />
        ))}
      </Fichas>
    </Seccion>
  );
}
