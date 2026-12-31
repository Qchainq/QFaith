// Los accesos rápidos de Inicio, a gusto de cada quien. Pantalla pura.
//
// Todo se guarda al tocarlo, y arriba se ve como va a quedar: elegir sin verlo obliga a ir y volver.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ACCESOS_A_LA_VISTA, RAPIDOS_A_LA_VISTA } from '@modules/agenda/models/organizacion';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { MuestraDeAccesos } from '../components/Accesos';
import {
  ASPECTO_DE_CREABLE,
  ASPECTO_DE_MODULO,
  claveDelNombre,
} from '../components/aspectoDeModulos';
import type { CambioDeMiInicio } from '../hooks/useMiExperiencia';
import type { Creable } from '../models/creables';
import { porCategorias, puedeSerAcceso, type Modulo } from '../models/modulos';
import { alternarAcceso, alternarRapido } from '../use-cases/experienciaDe';

export interface PropsPantallaAccesos {
  readonly accesos: readonly Modulo[];
  readonly hay: readonly Modulo[];
  readonly rapidos: readonly Creable[];
  readonly seApunta: readonly Creable[];
  /** Lleva aquí sus cuentas. Si no, se dice qué más habrá cuando las lleve. */
  readonly llevaCuentas: boolean;
  /** Ha elegido algo: puede volver a lo que se le propone. */
  readonly suyos: boolean;
  readonly alCambiar: (cambio: CambioDeMiInicio) => void;
  readonly cargando?: boolean;
  readonly sinCargar?: CargaFallida | null;
  /** Clave de i18n de lo último que se tocó y no se pudo guardar. */
  readonly fallo?: string | null;
}

export function PantallaAccesos({
  accesos,
  hay,
  rapidos,
  seApunta,
  llevaCuentas,
  suyos,
  alCambiar,
  cargando = false,
  sinCargar = null,
  fallo = null,
}: PropsPantallaAccesos) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const base = {
    titulo: t('inicio.accesos.titulo'),
    descripcion: t('misAccesos.descripcion'),
    fallo,
  };
  if (cargando) return <PantallaBase {...base} mensajeCargando={t('comun.cargando')} />;
  if (sinCargar !== null) {
    // Sin saber lo que eligió no se le puede enseñar otra cosa como si fuera lo suyo.
    return (
      <PantallaBase {...base}>
        <AvisoDeCarga carga={sinCargar} />
      </PantallaBase>
    );
  }
  const noCabenMasSitios = accesos.length >= ACCESOS_A_LA_VISTA;
  const noCabenMasApuntes = rapidos.length >= RAPIDOS_A_LA_VISTA;

  return (
    <PantallaBase {...base} cabeceraSeVa>
      <Desplazable separacion="xl">
        <View style={{ gap: espaciado.sm }}>
          <MuestraDeAccesos accesos={accesos} rapidos={rapidos} />
          <Texto nivel="nota" tono="secundario">
            {t('misAccesos.orden')}
          </Texto>
        </View>

        <Seccion
          titulo={t('misAccesos.apuntar.titulo')}
          descripcion={t('misAccesos.apuntar.descripcion')}
        >
          <Superficie separacion="md">
            <Fichas>
              {seApunta.map((que) => {
                const puesto = rapidos.includes(que);
                return (
                  <Ficha
                    key={que}
                    icono={ASPECTO_DE_CREABLE[que].icono}
                    etiqueta={t(`crear.${que}.corto`)}
                    nombre={t(`crear.${que}.titulo`)}
                    elegida={puesto}
                    deshabilitada={noCabenMasApuntes && !puesto}
                    alPulsar={() => alCambiar({ rapidos: [...alternarRapido(rapidos, que)] })}
                  />
                );
              })}
            </Fichas>
          </Superficie>
          {noCabenMasApuntes ? <Nota texto={t('misAccesos.llenos')} /> : null}
          {llevaCuentas ? null : <Nota texto={t('misAccesos.apuntar.sinCuentas')} />}
        </Seccion>

        <Seccion titulo={t('misAccesos.ir.titulo')} descripcion={t('misAccesos.ir.descripcion')}>
          <Superficie separacion="md">
            {porCategorias(hay.filter(puedeSerAcceso)).map(({ categoria, modulos }) => (
              <View key={categoria} style={{ gap: espaciado.sm }}>
                <Rotulo texto={t(`explorar.categorias.${categoria}.titulo`)} />
                <Fichas>
                  {modulos.map((modulo) => {
                    const puesto = accesos.includes(modulo);
                    return (
                      <Ficha
                        key={modulo}
                        icono={ASPECTO_DE_MODULO[modulo].icono}
                        etiqueta={t(`inicio.accesos.${modulo}`)}
                        nombre={t(claveDelNombre(modulo))}
                        elegida={puesto}
                        deshabilitada={noCabenMasSitios && !puesto}
                        alPulsar={() =>
                          alCambiar({ accesos: [...alternarAcceso(accesos, modulo)] })
                        }
                      />
                    );
                  })}
                </Fichas>
              </View>
            ))}
          </Superficie>
          {noCabenMasSitios ? (
            <Nota texto={t('misAccesos.llenos')} />
          ) : accesos.length === 1 ? (
            <Nota texto={t('misAccesos.ir.alMenosUno')} />
          ) : null}
        </Seccion>

        {suyos ? (
          <Boton
            compacto
            variante="texto"
            etiqueta={t('misAccesos.volver')}
            onPress={() => alCambiar({ accesos: null, rapidos: null })}
          />
        ) : null}

        <NotaPrivada texto={t('miInicio.privado')} />
      </Desplazable>
    </PantallaBase>
  );
}

/** Lo que pasa con lo que se acaba de tocar: se dice también a quien no lo ve cambiar. */
const Nota = ({ texto }: { readonly texto: string }) => (
  <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
    {texto}
  </Texto>
);
