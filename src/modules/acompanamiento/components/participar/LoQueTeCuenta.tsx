// Lo que ha contado quien participa: qué contesta, qué propone y cómo le va. Se lee entero, que
// es a lo que se ha venido.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Insignia } from '@shared/components/Insignia';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { hayCrisis } from '@shared/services/ia/deteccionCrisis';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDiaDicho } from '../../hooks/useDeDos';
import type { LoQueCuenta } from '../../use-cases/participar';

/** Los que se ven sin pedir más. */
const PRIMEROS = 5;

interface PropsDeUna {
  readonly nombre: string;
  /** Donde está el teléfono. */
  readonly hoy: string;
  readonly trabajando: boolean;
  /** Falta si no hay ningún proceso en marcha donde ponerlo. */
  readonly alAcoger?: ((propuesto: { id: string; texto: string }) => void) | undefined;
  readonly alAbrirGuia: () => void;
}

export function LoQueTeCuenta({
  contado,
  ...props
}: PropsDeUna & { readonly contado: readonly LoQueCuenta[] }) {
  const { t } = useTranslation();
  const [todos, setTodos] = useState(false);
  // Lo nuevo no se queda escondido detrás de «Ver todo».
  const ultimoNuevo = contado.reduce((va, { nuevo }, i) => (nuevo ? i + 1 : va), 0);
  const seVen = todos ? contado : contado.slice(0, Math.max(PRIMEROS, ultimoNuevo));
  return (
    <Seccion titulo={t('acompanamiento.participar.cuenta.titulo')}>
      {contado.length === 0 ? (
        <CajaPunteada texto={t('acompanamiento.participar.cuenta.nada')} />
      ) : null}
      {seVen.map((lo) => (
        <UnaCosa key={lo.id} lo={lo} {...props} />
      ))}
      {seVen.length === contado.length ? null : (
        <Boton
          variante="texto"
          compacto
          etiqueta={t('acompanamiento.participar.cuenta.verMas')}
          onPress={() => setTodos(true)}
        />
      )}
    </Seccion>
  );
}

function UnaCosa({
  lo: { id, que, dia, texto, objetivo, nuevo, acogido },
  nombre,
  hoy,
  trabajando,
  alAcoger,
  alAbrirGuia,
}: PropsDeUna & { readonly lo: LoQueCuenta }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const dicho = useDiaDicho(hoy);
  return (
    <Superficie relleno="md" separacion="sm">
      <View accessible style={{ gap: espaciado.xs }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: espaciado.sm,
          }}
        >
          <Texto nivel="boton" style={{ flexShrink: 1 }}>
            {t(`acompanamiento.participar.cuenta.${que}`)}
          </Texto>
          {nuevo ? (
            <Insignia tinte="arcilla" texto={t('acompanamiento.participar.cuenta.nuevo')} />
          ) : null}
        </View>
        {objetivo === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('acompanamiento.participar.cuenta.deObjetivo', { objetivo })}
          </Texto>
        )}
        {texto === '' ? null : <Texto>{texto}</Texto>}
        {dia === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {dicho(dia)}
          </Texto>
        )}
      </View>
      {/* Solo aquí, al lado de lo que ha escrito: ni en la lista, ni en avisos, ni guardado. */}
      {hayCrisis(texto) ? (
        <Aviso tinte="arcilla" texto={t('acompanamiento.participar.cuenta.preocupa', { nombre })}>
          <Boton
            variante="secundario"
            compacto
            etiqueta={t('acompanamiento.participar.cuenta.cuandoPedirAyuda')}
            onPress={alAbrirGuia}
          />
        </Aviso>
      ) : null}
      {que !== 'propone' ? null : acogido ? (
        <Texto nivel="nota" tono="secundario">
          {t('acompanamiento.participar.cuenta.yaAcordado')}
        </Texto>
      ) : alAcoger === undefined ? null : (
        <Boton
          variante="secundario"
          compacto
          etiqueta={t('acompanamiento.participar.cuenta.acordar')}
          deshabilitado={trabajando}
          onPress={() => alAcoger({ id, texto })}
        />
      )}
    </Superficie>
  );
}
