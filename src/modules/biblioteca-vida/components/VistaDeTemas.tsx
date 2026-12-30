// De qué se ha escrito: los temas, y lo que hay de cada uno.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Seccion } from '@shared/components/Seccion';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Pieza, Tema } from '../models/biblioteca';
import { delTema, temasConTextos } from '../use-cases/vistas';
import { ListaDePiezas, type ConPiezas } from './ListaDePiezas';
import { SOBRESALE, TarjetaDeTema } from './TarjetaDeTema';

const TEMAS_A_LA_VISTA = 4;

export interface PropsVistaDeTemas extends ConPiezas {
  readonly piezas: readonly Pieza[];
}

export function VistaDeTemas({ piezas, ...conPiezas }: PropsVistaDeTemas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [elegido, setElegido] = useState<Tema | null>(null);
  const [todosLosTemas, setTodosLosTemas] = useState(false);

  const temas = temasConTextos(piezas);
  const donde = temas.findIndex(({ tema }) => tema === elegido);
  // Al corregir lo último que tenía se queda sin nada, y ya no habría dónde quitarlo.
  const activo = donde === -1 ? null : elegido;
  // El elegido no puede quedarse detrás de «Ver más temas»: no se sabría cuál es.
  const plegados = !todosLosTemas && donde < TEMAS_A_LA_VISTA;

  return (
    <>
      {temas.length === 0 ? null : (
        <View style={{ gap: espaciado.sm }}>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              marginHorizontal: -SOBRESALE,
              marginTop: -SOBRESALE,
            }}
          >
            {(plegados ? temas.slice(0, TEMAS_A_LA_VISTA) : temas).map((uno) => (
              <TarjetaDeTema
                key={uno.tema}
                {...uno}
                elegido={uno.tema === activo}
                alPulsar={() => setElegido(uno.tema === activo ? null : uno.tema)}
              />
            ))}
          </View>
          {temas.length <= TEMAS_A_LA_VISTA || donde >= TEMAS_A_LA_VISTA ? null : (
            <Boton
              variante="texto"
              compacto
              etiqueta={t(plegados ? 'biblioteca.verMasTemas' : 'biblioteca.verMenosTemas')}
              onPress={() => setTodosLosTemas(plegados)}
            />
          )}
        </View>
      )}
      <Seccion
        titulo={t(activo === null ? 'biblioteca.todo' : `biblioteca.temas.${activo}`)}
        {...(activo === null
          ? {}
          : { accion: { etiqueta: t('biblioteca.verTodo'), alPulsar: () => setElegido(null) } })}
      >
        {/* La de cada tema empieza por el principio. */}
        <ListaDePiezas key={activo ?? 'todo'} piezas={delTema(piezas, activo)} {...conPiezas} />
      </Seccion>
    </>
  );
}
