// Lo que se abre sobre la ficha de alguien para trabajar en su proceso.
import type { VistaDeAcompanar } from '../models/vistas';
import type { PropsVista } from './vista';
import { VistaAtencion } from './vistas/VistaAtencion';
import { VistaAvance } from './vistas/VistaAvance';
import { VistaCierre } from './vistas/VistaCierre';
import { VistaEmpezar } from './vistas/VistaEmpezar';
import { VistaEtapa } from './vistas/VistaEtapa';
import { VistaGuia } from './vistas/VistaGuia';
import { VistaNota } from './vistas/VistaNota';
import { VistaNotas } from './vistas/VistaNotas';
import { VistaObjetivo } from './vistas/VistaObjetivo';
import { VistaParticipar } from './vistas/VistaParticipar';
import { VistaTemas } from './vistas/VistaTemas';
import { VistaTerminado } from './vistas/VistaTerminado';

export function AcompanarContenedor({
  vista,
  ...props
}: PropsVista & { readonly vista: VistaDeAcompanar }) {
  switch (vista.que) {
    case 'empezar':
      return <VistaEmpezar {...props} />;
    case 'etapa':
      return <VistaEtapa {...props} />;
    case 'objetivo':
      return <VistaObjetivo {...props} id={vista.id} />;
    case 'temas':
      return <VistaTemas {...props} />;
    case 'avance':
      return <VistaAvance {...props} id={vista.id} objetivoId={vista.objetivoId} />;
    case 'cierre':
      return <VistaCierre {...props} id={vista.id} />;
    case 'terminado':
      return <VistaTerminado {...props} id={vista.id} />;
    case 'atencion':
      return <VistaAtencion {...props} />;
    case 'notas':
      return <VistaNotas {...props} />;
    case 'nota':
      return <VistaNota {...props} id={vista.id} />;
    case 'participar':
      return <VistaParticipar {...props} />;
    case 'guia':
      return <VistaGuia {...props} />;
  }
}
