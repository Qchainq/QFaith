// Una persona de la iglesia: su encargo, y sacarla. Pantalla pura.
//
// De cada encargo se dice qué se puede hacer con él y, a la vez, lo que no se verá nunca: es
// lo que se pregunta quien lo da y quien lo recibe.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import type { PersonaDeIglesia as Persona } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { HojaConPregunta } from '../components/HojaConPregunta';
import type { EncargoQueSeDa } from '../models/organizar';

export interface PropsPantallaPersona {
  readonly persona: Persona;
  readonly soyYo: boolean;
  /** «Desde el 3 de marzo de 2026», ya escrito. */
  readonly desde: string | null;
  /** Los que le puede dar quien mira. Vacío si ninguno. */
  readonly encargos: readonly EncargoQueSeDa[];
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo: string | null;
  /** Lo último que se pulsó ha salido bien. */
  readonly hecho: boolean;
  readonly alDarEncargo: (encargo: EncargoQueSeDa) => void;
  /** Falta si no le toca. */
  readonly alSacar?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaPersona({
  persona: { nombre, encargo: elDeAhora },
  soyYo,
  desde,
  encargos,
  trabajando,
  fallo,
  hecho,
  alDarEncargo,
  alSacar,
  alVolver,
}: PropsPantallaPersona) {
  const { t } = useTranslation();
  const suyo = elDeAhora === 'visitor' ? 'member' : elDeAhora;
  const [elegido, setElegido] = useState<EncargoQueSeDa>(suyo);
  const [sacando, setSacando] = useState(false);
  const quienEs = nombre ?? t('iglesia.sinNombre');

  return (
    <PantallaBase
      titulo={quienEs}
      descripcion={[t(`iglesia.roles.${elDeAhora}`), desde].filter(Boolean).join(' · ')}
      fallo={fallo}
      alVolver={alVolver}
      volverInactivo={trabajando}
      sinPestanas={sacando}
      pie={
        sacando && alSacar !== undefined ? (
          <HojaConPregunta
            titulo={t('iglesia.persona.sacar')}
            quePasa={t('iglesia.persona.sacarQuePasa')}
            confirmar={t('iglesia.persona.sacarSi')}
            trabajando={trabajando}
            alConfirmar={() => {
              setSacando(false);
              alSacar();
            }}
            alCerrar={() => setSacando(false)}
          />
        ) : elegido === suyo ? (
          hecho && !trabajando ? (
            <Aviso clase="hecho" texto={t('iglesia.persona.hecho')} />
          ) : undefined
        ) : (
          <Boton
            etiqueta={t(
              elegido === 'member' ? 'iglesia.persona.quitar' : 'iglesia.persona.darEncargo',
              { encargo: t(`iglesia.roles.${elegido}`) },
            )}
            cargando={trabajando}
            onPress={() => alDarEncargo(elegido)}
          />
        )
      }
    >
      <Desplazable separacion="lg">
        {encargos.length === 0 ? (
          <Texto tono="secundario">{t(`iglesia.persona.puede.${suyo}`)}</Texto>
        ) : (
          <Elecciones
            titulo={t(soyYo ? 'iglesia.persona.tuEncargo' : 'iglesia.persona.encargo')}
            opciones={encargos.map((valor) => ({
              valor,
              titulo: t(valor === 'member' ? 'iglesia.persona.ninguno' : `iglesia.roles.${valor}`),
              detalle: t(`iglesia.persona.puede.${valor}`),
            }))}
            valor={elegido}
            alElegir={setElegido}
            deshabilitado={trabajando}
          />
        )}
        <NotaPrivada alineada="inicio" texto={t('iglesia.persona.nuncaVe')} />
        {alSacar === undefined ? null : (
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('iglesia.persona.sacar')}
            onPress={() => setSacando(true)}
            deshabilitado={trabajando}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
