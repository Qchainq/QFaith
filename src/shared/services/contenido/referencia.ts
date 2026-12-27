/** Cómo se escribe una referencia bíblica para mostrarla: «Juan 3:16» o «Juan 3». */
export function formatearReferencia(
  libro: string,
  referencia: {
    readonly capitulo: number;
    readonly versiculoInicio: number | null;
    readonly versiculoFin: number | null;
  },
): string {
  if (referencia.versiculoInicio === null) {
    return `${libro} ${referencia.capitulo}`;
  }
  const fin =
    referencia.versiculoFin === null || referencia.versiculoFin === referencia.versiculoInicio
      ? ''
      : `-${referencia.versiculoFin}`;
  return `${libro} ${referencia.capitulo}:${referencia.versiculoInicio}${fin}`;
}
