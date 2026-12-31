// Elegir libros de la Biblia, con sus partes: sesenta y seis seguidos no se buscan.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { porPartes } from '@modules/biblia/models/libros';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { Seccion } from '@shared/components/Seccion';
import { nombreDeLibro } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { LIBROS_DE, ponerEnOrden } from '../models/reparto';

const TESTAMENTOS = (['antiguo', 'nuevo'] as const).map((testamento) => ({
  testamento,
  partes: porPartes(LIBROS_DE[testamento].map((codigo) => ({ codigo }))),
}));

export interface PropsLibrosParaLeer {
  readonly elegidos: readonly string[];
  /** Siempre en el orden de la Biblia. */
  readonly alElegir: (libros: string[]) => void;
}

export function LibrosParaLeer({ elegidos, alElegir }: PropsLibrosParaLeer) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const puestos = new Set(elegidos);
  const cambiar = (libros: readonly string[], poner: boolean): void => {
    const quedan = elegidos.filter((libro) => !libros.includes(libro));
    alElegir([...ponerEnOrden(poner ? [...quedan, ...libros] : quedan)]);
  };

  return (
    <View style={{ gap: espaciado.xl }}>
      {TESTAMENTOS.map(({ testamento, partes }) => (
        <Seccion key={testamento} titulo={t(`planes.queLeer.${testamento}`)}>
          <View style={{ gap: espaciado.ml }}>
            {partes.map(({ parte, libros }) => {
              const codigos = libros.map(({ codigo }) => codigo);
              const todos = codigos.every((codigo) => puestos.has(codigo));
              const nombre = t(`biblia.partes.${parte}`);
              return (
                <View key={parte} style={{ gap: espaciado.sm }}>
                  <Rotulo texto={nombre} />
                  <Fichas>
                    {/* En una parte de un solo libro, «todos» sería él. */}
                    {codigos.length < 2 ? null : (
                      <Ficha
                        etiqueta={t('planes.propio.crear.todos')}
                        nombre={t('planes.propio.crear.todosLosDe', { parte: nombre })}
                        elegida={todos}
                        alPulsar={() => cambiar(codigos, !todos)}
                      />
                    )}
                    {codigos.map((codigo) => (
                      <Ficha
                        key={codigo}
                        etiqueta={nombreDeLibro(t, codigo)}
                        elegida={puestos.has(codigo)}
                        alPulsar={() => cambiar([codigo], !puestos.has(codigo))}
                      />
                    ))}
                  </Fichas>
                </View>
              );
            })}
          </View>
        </Seccion>
      ))}
    </View>
  );
}
