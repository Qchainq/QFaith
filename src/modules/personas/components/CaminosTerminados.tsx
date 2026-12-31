// Quien ya terminó su camino. Plegado, porque ya no hay nada que hacer con ello, y a mano,
// porque es de lo que más se agradece volver a ver.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Renglon } from '@shared/components/Renglon';
import { useTema } from '@shared/theme/ProveedorTema';

import type { CaminoTerminado } from '../use-cases/porEtapa';
import { FilaDePersona } from './FilaDePersona';

/** Las que se añaden cada vez: pintar cien de golpe se notaría. */
const DE_UNA_VEZ = 20;

export interface PropsCaminosTerminados {
  readonly terminados: readonly CaminoTerminado[];
  /** Lo guarda quien llama: al cerrar una ficha sigue abierto. */
  readonly abierto: boolean;
  readonly alAlternar: () => void;
  readonly alAbrir: (id: string) => void;
}

/** Sin ninguno, no se pinta. */
export function CaminosTerminados({
  terminados,
  abierto,
  alAlternar,
  alAbrir,
}: PropsCaminosTerminados) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const [cuantos, setCuantos] = useState(DE_UNA_VEZ);
  if (terminados.length === 0) return null;
  const titulo = t('personas.lista.terminados.titulo');
  return (
    <GrupoFilas>
      <Pulsable
        onPress={alAlternar}
        accessibilityLabel={titulo}
        accessibilityHint={t('personas.lista.terminados.texto')}
        accessibilityState={{ expanded: abierto }}
      >
        <Renglon
          icono="bandera"
          tinte="arcilla"
          titulo={titulo}
          detalle={t('personas.lista.terminados.texto')}
          fin={
            <Icono
              nombre={abierto ? 'plegar' : 'desplegar'}
              color={colores.textoTenue}
              tamano={20}
            />
          }
        />
      </Pulsable>
      {(abierto ? terminados.slice(0, cuantos) : []).map(({ persona: { id, nombre }, motivo }) => (
        <FilaDePersona
          key={id}
          nombre={nombre}
          linea={t(`acompanamiento.cierres.${motivo}`)}
          alAbrir={() => alAbrir(id)}
        />
      ))}
      {!abierto || terminados.length <= cuantos ? null : (
        <Boton
          variante="texto"
          etiqueta={t('personas.verMas')}
          accessibilityLabel={t('personas.verMasDe', { que: titulo })}
          onPress={() => setCuantos((antes) => antes + DE_UNA_VEZ)}
        />
      )}
    </GrupoFilas>
  );
}
