// Un plan que se puede empezar, en una línea. Al tocarla enseña de qué va, con sus primeros
// días, y el botón de empezarlo: dieciocho tarjetas enteras seguidas no se miran.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { Insignia } from '@shared/components/Insignia';
import { Texto } from '@shared/components/Texto';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import { detalleDeLectura, nombreDeLectura } from '../models/nombreDeLectura';
import type { DiaPlan, Plan } from '../models/plan';

export interface PropsTarjetaDePlanNuevo {
  readonly plan: Plan;
  /** Los primeros, si se saben. */
  readonly dias: readonly DiaPlan[];
  readonly abierta: boolean;
  readonly empezando: boolean;
  readonly alAlternar: () => void;
  readonly alEmpezar: () => void;
}

/** Va en un `GrupoFilas`. */
export function TarjetaDePlanNuevo({
  plan,
  dias,
  abierta,
  empezando,
  alAlternar,
  alEmpezar,
}: PropsTarjetaDePlanNuevo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <FilaDesplegable
      icono="planes"
      nombre={plan.titulo}
      valor={plan.titulo}
      detalle={t('planes.duracion', { count: plan.dias })}
      abierta={abierta}
      alAlternar={alAlternar}
    >
      <View style={{ gap: espaciado.sm }}>
        {plan.esDePago ? <Insignia tinte="dorado" texto={t('planes.dePago')} /> : null}
        {plan.descripcion === '' ? null : <Texto tono="secundario">{plan.descripcion}</Texto>}
      </View>
      {dias.length === 0 ? null : (
        <View>
          {dias.map((dia, i) => (
            <PrimerDia key={dia.numero} dia={dia} primero={i === 0} />
          ))}
        </View>
      )}
      <Boton
        etiqueta={t(empezando ? 'planes.empezando' : 'planes.empezar')}
        deshabilitado={empezando}
        onPress={alEmpezar}
      />
    </FilaDesplegable>
  );
}

function PrimerDia({ dia, primero }: { readonly dia: DiaPlan; readonly primero: boolean }) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  // Con la letra grande no caben los dos en el mismo renglón: la cita se quedaba cortada.
  const debajo = esLetraGrande(useWindowDimensions().fontScale);
  const nombre = nombreDeLectura(t, i18n.language, dia);
  const lectura = detalleDeLectura(t, i18n.language, dia);
  return (
    <View
      accessible
      accessibilityLabel={[t('planes.posicion.sinTotal', { dia: dia.numero }), nombre, lectura]
        .filter((parte) => parte !== '')
        .join(', ')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.md,
        paddingVertical: espaciado.sm + espaciado.xs,
        ...(primero ? {} : { borderTopWidth: 1, borderTopColor: colores.separador }),
      }}
    >
      <Texto
        nivel="lectura"
        serif
        style={{ minWidth: 18, color: colores.tintes.oliva.color, fontWeight: '600' }}
      >
        {dia.numero}
      </Texto>
      <View
        style={{
          flex: 1,
          flexDirection: debajo ? 'column' : 'row',
          alignItems: debajo ? 'flex-start' : 'center',
          gap: debajo ? 2 : espaciado.md,
        }}
      >
        <Texto nivel="boton" {...(debajo ? {} : { style: { flex: 1 } })}>
          {nombre}
        </Texto>
        {lectura === '' ? null : (
          <Texto
            nivel="nota"
            tono="secundario"
            {...(debajo ? {} : { style: { flexShrink: 1, textAlign: 'right' } })}
          >
            {lectura}
          </Texto>
        )}
      </View>
    </View>
  );
}
