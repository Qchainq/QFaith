// Las últimas lecturas, por días. Pantalla pura.
//
// Ni cuenta días ni señala los que faltan: es para volver a algo, no para medirse.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

export interface CapituloLeido {
  readonly id: string;
  /** «Rut 4». */
  readonly nombre: string;
  /** Cuánto tiene y en qué traducción se leyó. Ya traducido. */
  readonly detalle?: string | undefined;
  readonly alAbrir: () => void;
}

export interface PropsPantallaHistorial {
  /** Del más reciente al más antiguo. */
  readonly dias: readonly { readonly dia: string; readonly capitulos: readonly CapituloLeido[] }[];
  readonly cargando?: boolean;
  readonly error?: boolean;
  /** Clave de i18n: borrarlas no ha salido. */
  readonly fallo?: string | null;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alBorrar: () => void;
  readonly alReintentar: () => void;
  readonly alVolver: () => void;
}

export function PantallaHistorial({
  dias,
  cargando = false,
  error = false,
  fallo = null,
  sitio,
  alBorrar,
  alReintentar,
  alVolver,
}: PropsPantallaHistorial) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();
  const base = {
    titulo: t('biblia.historial.titulo'),
    descripcion: t('biblia.historial.nota'),
    conCandado: true,
    alVolver,
  };

  if (cargando) return <PantallaBase {...base} mensajeCargando={t('comun.cargando')} />;
  if (error) {
    return (
      <PantallaBase {...base}>
        <ErrorDePantalla alReintentar={alReintentar} />
      </PantallaBase>
    );
  }

  const hoy = diaDe(new Date().toISOString());
  const nombreDelDia = (dia: string): string => {
    if (dia === hoy) return t('biblia.historial.hoy');
    return dia === moverDia(hoy, -1) ? t('biblia.historial.ayer') : legible(dia);
  };

  return (
    <PantallaBase {...base}>
      <Lista
        testID="lista-lecturas"
        separacion="lg"
        data={dias}
        sitio={sitio}
        keyExtractor={({ dia }) => dia}
        ListEmptyComponent={<EstadoVacio icono="biblia" mensaje={t('biblia.historial.ninguna')} />}
        ListFooterComponent={
          dias.length === 0 ? null : (
            <View style={{ marginTop: tema.espaciado.lg, gap: tema.espaciado.md }}>
              {fallo === null ? null : <Aviso clase="error" texto={t(fallo)} />}
              <BotonConPregunta
                etiqueta={t('biblia.historial.borrar')}
                pregunta={t('biblia.historial.preguntaBorrar')}
                confirmar={t('biblia.historial.borrarSi')}
                alConfirmar={alBorrar}
              />
            </View>
          )
        }
        renderItem={({ item: { dia, capitulos } }) => (
          <Seccion titulo={nombreDelDia(dia)}>
            <GrupoFilas>
              {capitulos.map(({ id, nombre, detalle, alAbrir }) => (
                <Fila
                  key={id}
                  icono="biblia"
                  titulo={nombre}
                  {...(detalle === undefined ? {} : { detalle })}
                  alPulsar={alAbrir}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}
      />
    </PantallaBase>
  );
}
