// A quién se podría buscar esta semana, y por qué. De un toque se propone una cita o se queda
// apuntado llamarle o escribirle.
//
// El porqué es lo que se quiere con esa persona. **Nunca cuánto hace**: no es la cuenta de a
// quién se ha dejado de lado (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Pareja } from '@shared/components/Pareja';
import { useTema } from '@shared/theme/ProveedorTema';

import type { RecienApuntada } from '../hooks/useBuscarle';
import type { Persona } from '../models/persona';
import type { PorAcompanar } from '../use-cases/acompanar';
import { SIN_VERSE, type SinVerse } from '../use-cases/buscarle';
import { useLoQueSeDice } from './aspecto';
import { FilaDePersona } from './FilaDePersona';
import { Primeras } from './Primeras';

/** Pocas: debajo va la lista, que es a lo que se suele venir. */
const DE_ENTRADA = 2;
/** De quien pide hablar o a quien se quiere cuidar más, alguna más. */
const DE_ENTRADA_LO_PRIMERO = 4;

export interface PropsParaBuscar {
  /** Las primeras, por las que tienen día. */
  readonly propuestas: readonly PorAcompanar[];
  /** Lo que se acaba de apuntar, para decirlo y poder deshacerlo. */
  readonly recien: RecienApuntada | null;
  readonly trabajando: boolean;
  readonly alProponerCita: (nombre: string) => void;
  readonly alApuntar: (persona: Persona, como: SinVerse, lugar: number) => void;
  readonly alDeshacer: () => void;
  readonly alAbrirTarea: (id: string) => void;
  /** Sin esto no se pueden ocultar: solo queda quien ha pedido hablar. */
  readonly alOcultar?: (() => void) | undefined;
}

export function ParaBuscar({
  propuestas,
  recien,
  trabajando,
  hoy,
  alProponerCita,
  alApuntar,
  alDeshacer,
  alAbrirTarea,
  alOcultar,
  alAbrir,
}: PropsParaBuscar & {
  readonly hoy: string;
  readonly alAbrir: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const porque = usePorque(hoy);
  // De quien se acaba de apuntar algo ya habla el aviso.
  const quedan = propuestas.filter(
    ({ persona, conAlgo }) => !conAlgo || persona.nombre !== recien?.nombre,
  );
  const loPrimero = quedan.filter(
    (una) => una.porque === 'pidioHablar' || una.porque === 'atencion',
  );
  const aviso =
    recien === null ? null : (
      <Aviso
        clase="hecho"
        texto={t(`personas.paraBuscar.apuntado.${recien.como}`, { nombre: recien.nombre })}
      >
        <Pareja>
          <Boton
            variante="texto"
            compacto
            etiqueta={t('personas.paraBuscar.abrirla')}
            deshabilitado={trabajando}
            onPress={() => alAbrirTarea(recien.id)}
          />
          <Boton
            variante="texto"
            compacto
            etiqueta={t('personas.paraBuscar.deshacer')}
            cargando={trabajando}
            onPress={alDeshacer}
          />
        </Pareja>
      </Aviso>
    );
  if (quedan.length === 0) return aviso;
  return (
    <Primeras
      titulo={t('personas.paraBuscar.titulo')}
      accion={
        alOcultar === undefined
          ? undefined
          : {
              etiqueta: t('personas.paraBuscar.ocultar'),
              nombre: t('personas.paraBuscar.ocultarNombre'),
              alPulsar: alOcultar,
            }
      }
      todas={quedan}
      deEntrada={Math.max(DE_ENTRADA, Math.min(DE_ENTRADA_LO_PRIMERO, loPrimero.length))}
      enSuLugar={
        recien === null
          ? undefined
          : {
              lugar: recien.lugar,
              aviso: (
                <View key="recien" style={{ paddingVertical: espaciado.sm + espaciado.xs }}>
                  {aviso}
                </View>
              ),
            }
      }
      pintar={(una) => {
        const { id, nombre } = una.persona;
        return (
          <View key={id} style={{ paddingBottom: espaciado.sm + espaciado.xs }}>
            <FilaDePersona
              nombre={nombre}
              nombreParaLeer={t('personas.paraBuscar.abrir', { nombre })}
              linea={porque(una)}
              alAbrir={() => alAbrir(id)}
            />
            {una.conAlgo ? null : (
              <Fichas>
                <Ficha
                  accion
                  etiqueta={t('personas.paraBuscar.cita')}
                  nombre={t('personas.paraBuscar.queHace.cita', { nombre })}
                  deshabilitada={trabajando}
                  alPulsar={() => alProponerCita(nombre)}
                />
                {SIN_VERSE.map((como) => (
                  <Ficha
                    key={como}
                    accion
                    etiqueta={t(`personas.paraBuscar.${como}`)}
                    nombre={t(`personas.paraBuscar.queHace.${como}`, { nombre })}
                    deshabilitada={trabajando}
                    alPulsar={() => alApuntar(una.persona, como, quedan.indexOf(una))}
                  />
                ))}
              </Fichas>
            )}
          </View>
        );
      }}
    />
  );
}

function usePorque(hoy: string): (una: PorAcompanar) => string {
  const { t } = useTranslation();
  const decir = useLoQueSeDice(hoy);
  return ({ persona: { cadaCuanto }, porque, dia, conAlgo }) => {
    if (porque === 'cumple') return decir({ que: 'cumple', dia: dia ?? hoy });
    // A quien «toca» siempre se le ha dicho cada cuánto.
    if (porque === 'toca') return t(`personas.paraBuscar.toca.${cadaCuanto ?? 'mes'}`);
    const escrito = t(`personas.paraBuscar.${porque}`);
    return conAlgo ? t('personas.paraBuscar.conAlgo', { porque: escrito }) : escrito;
  };
}
