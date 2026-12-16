/**
 * Marcador de una foto que todavía no existe. Ocupa el mismo tamaño y la
 * misma proporción que tendrá la imagen real, pero se ve claramente como un
 * hueco por llenar (fondo tintado, borde punteado, icono de imagen y la
 * descripción de lo que va ahí), para que nadie lo confunda con una imagen
 * que no cargó.
 *
 * Uso: <PlaceholderImagen numero={1} descripcion="..." aspecto="retrato" />
 */
interface Props {
  numero: number;
  descripcion: string;
  aspecto?: 'retrato' | 'paisaje' | 'cuadrado';
  className?: string;
}

export default function PlaceholderImagen({
  numero,
  descripcion,
  aspecto = 'retrato',
  className = '',
}: Props) {
  const proporcion =
    aspecto === 'retrato'
      ? 'aspect-[4/5]'
      : aspecto === 'paisaje'
        ? 'aspect-video'
        : 'aspect-square';

  return (
    <div
      className={`${proporcion} relative overflow-hidden rounded-2xl border-2 border-dashed border-acento/30 bg-acento/[0.06] ${className}`}
    >
      <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-9 text-acento/60"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="1.75" />
          <path d="m21 16-5-5-9 9" />
        </svg>
        <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-acento">
          Imagen {String(numero).padStart(2, '0')}
        </span>
        <p className="max-w-[24ch] text-[13px] leading-snug text-texto-tenue">{descripcion}</p>
      </div>
    </div>
  );
}
