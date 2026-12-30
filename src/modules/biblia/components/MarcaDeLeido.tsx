// Dar un capítulo por leído, una vez por cada día que se lee.
//
// El que ya se leyó otro día no se queda en «Leído» para siempre: releerlo también es leer. Se
// apunta con un toque, y lo de antes no se toca.
import { useTranslation } from 'react-i18next';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { diaDe } from '@shared/i18n/fechas';

export interface PropsMarcaDeLeido {
  /** Los días en que se leyó, `AAAA-MM-DD`. */
  readonly leidoEn: readonly string[];
  readonly alMarcar: () => void;
  readonly alQuitar: () => void;
}

export function MarcaDeLeido({ leidoEn, alMarcar, alQuitar }: PropsMarcaDeLeido) {
  const { t } = useTranslation();
  // Quien se duerme con la Biblia abierta la coge por la mañana en otro día.
  const leidoHoy = leidoEn.includes(diaDe(useAhora().toISOString()));
  const comun = { enUnaLinea: true, estilo: { flex: 1 } } as const;
  if (leidoHoy) {
    return (
      <Boton
        {...comun}
        variante="secundario"
        icono="hecho"
        etiqueta={t('biblia.lectura.leido')}
        accessibilityLabel={t('biblia.lectura.quitarLeido')}
        onPress={alQuitar}
      />
    );
  }
  return leidoEn.length === 0 ? (
    <Boton
      {...comun}
      variante="primario"
      etiqueta={t('biblia.lectura.marcar')}
      onPress={alMarcar}
    />
  ) : (
    <Boton
      {...comun}
      variante="secundario"
      // Un «más» y no la señal de hecho: es lo que se puede apuntar, y no lo que ya está.
      icono="anadir"
      etiqueta={t('biblia.lectura.otraVez')}
      accessibilityLabel={t('biblia.lectura.marcarOtraVez')}
      onPress={alMarcar}
    />
  );
}

/** También se leyó otro día: quitar la marca de hoy no puede llevarse la de entonces sin decirlo. */
export function HojaQuitarLeido({
  alQuitar,
  alCerrar,
}: {
  readonly alQuitar: (cual: 'hoy' | 'todo') => void;
  readonly alCerrar: () => void;
}) {
  const { t } = useTranslation();
  const quitar = (cual: 'hoy' | 'todo') => () => {
    alQuitar(cual);
    alCerrar();
  };
  return (
    <HojaInferior titulo={t('biblia.lectura.quitarCual')} alCerrar={alCerrar}>
      <Boton
        variante="secundario"
        etiqueta={t('biblia.lectura.quitarHoy')}
        onPress={quitar('hoy')}
      />
      <Boton variante="texto" etiqueta={t('biblia.lectura.quitarTodo')} onPress={quitar('todo')} />
    </HojaInferior>
  );
}
