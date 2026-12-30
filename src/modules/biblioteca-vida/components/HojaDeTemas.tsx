// Decir de qué trata algo. Lo que se elige aquí manda sobre lo que se reconoció solo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';

import { TEMAS, type Tema } from '../models/biblioteca';

export interface PropsHojaDeTemas {
  /** De qué texto son. */
  readonly titulo: string;
  readonly temas: readonly Tema[];
  /** Los puso alguien, y se puede volver a los que salen solos. */
  readonly aMano: boolean;
  readonly guardando: boolean;
  /** `null`, que se vuelvan a poner solos. */
  readonly alGuardar: (temas: readonly Tema[] | null) => void;
  readonly alCerrar: () => void;
}

export function HojaDeTemas({
  titulo,
  temas,
  aMano,
  guardando,
  alGuardar,
  alCerrar,
}: PropsHojaDeTemas) {
  const { t } = useTranslation();
  const [elegidos, setElegidos] = useState(temas);
  return (
    <HojaInferior titulo={t('biblioteca.corregir.titulo')} alCerrar={alCerrar}>
      <Texto nivel="texto" serif numberOfLines={2} style={{ textAlign: 'center' }}>
        {titulo}
      </Texto>
      <Fichas>
        {TEMAS.map((tema) => {
          const elegida = elegidos.includes(tema);
          return (
            <Ficha
              key={tema}
              etiqueta={t(`biblioteca.temas.${tema}`)}
              elegida={elegida}
              alPulsar={() =>
                setElegidos(elegida ? elegidos.filter((uno) => uno !== tema) : [...elegidos, tema])
              }
            />
          );
        })}
      </Fichas>
      <Texto nivel="nota" tono="secundario">
        {t('biblioteca.corregir.ayuda')}
      </Texto>
      <Boton
        etiqueta={t('biblioteca.corregir.guardar')}
        cargando={guardando}
        onPress={() => alGuardar(TEMAS.filter((tema) => elegidos.includes(tema)))}
      />
      {aMano ? (
        <Boton
          variante="texto"
          etiqueta={t('biblioteca.corregir.volver')}
          deshabilitado={guardando}
          onPress={() => alGuardar(null)}
        />
      ) : null}
    </HojaInferior>
  );
}
