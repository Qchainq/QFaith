// El final de una lectura en grupo. Se celebra haberla leído juntos; a quien no ha acabado su
// plan se le dice que ahí sigue, y nada más.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Ilustracion } from '@shared/components/Ilustracion';
import { Nombres } from '@shared/components/Nombres';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaLegible } from '@shared/i18n/fechas';
import { nombreDeLibro } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { dondeVaElGrupo, librosDelGrupo } from '../models/grupo';
import { capitulosDelLibro, textoDeLectura } from '../models/lectura';
import type { LecturaDelGrupo } from '../models/loDelGrupo';

/** Con más, la lista ocuparía media pantalla. */
const CABEN = 12;

export interface PropsFinalDelGrupo {
  readonly lectura: LecturaDelGrupo;
  /** Llegó a la última. Si no, la cerró antes quien la organizaba. */
  readonly leidaEntera: boolean;
  readonly hoy: string;
  /** La que me toca a mí, si mi plan sigue en marcha. */
  readonly actual: number | null;
  readonly alSeguir: (numero: number) => void;
  readonly alProponerOtra: () => void;
}

export function FinalDelGrupo({
  lectura,
  leidaEntera,
  hoy,
  actual,
  alSeguir,
  alProponerOtra,
}: PropsFinalDelGrupo) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { lecturas, empieza } = lectura;
  const { pasadas } = dondeVaElGrupo(lectura, hoy);
  // Solo los que se leyeron enteros.
  const libros = librosDelGrupo(lecturas, pasadas)
    .filter(({ libro, pasados }) => pasados === capitulosDelLibro(libro))
    .map(({ libro }) => nombreDeLibro(t, libro));
  return (
    <Superficie separacion="lg">
      <View style={{ alignItems: 'center', gap: espaciado.md }}>
        <Ilustracion icono="luz" tinte="dorado" vivo />
        <Texto
          nivel="tituloSecundario"
          serif
          accessibilityRole="header"
          style={{ textAlign: 'center' }}
        >
          {t('planes.grupo.final.titulo')}
        </Texto>
        <Texto tono="secundario" style={{ textAlign: 'center' }}>
          {leidaEntera
            ? t('planes.grupo.final.texto', {
                count: lecturas.length,
                dia: fechaLegible(empieza, i18n.language),
              })
            : t('planes.grupo.final.cerrada')}
        </Texto>
      </View>
      {libros.length === 0 || libros.length > CABEN ? null : (
        <View style={{ alignItems: 'center', gap: espaciado.sm }}>
          <Texto nivel="etiqueta">{t('planes.grupo.final.libros')}</Texto>
          <Nombres nombres={libros} centrados />
        </View>
      )}
      <View style={{ gap: espaciado.sm }}>
        {actual === null ? null : (
          <>
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('planes.grupo.final.tuPlan', {
                lectura: textoDeLectura(t, lecturas[actual - 1] ?? ''),
              })}
            </Texto>
            <Boton etiqueta={t('planes.grupo.final.seguir')} onPress={() => alSeguir(actual)} />
          </>
        )}
        <Boton
          variante={actual === null ? 'primario' : 'secundario'}
          etiqueta={t('planes.grupo.final.otra')}
          onPress={alProponerOtra}
        />
      </View>
    </Superficie>
  );
}
