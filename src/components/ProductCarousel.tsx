'use client';

import { useState, useRef } from 'react';
import { ChevronLeft, ChevronRight, Watch } from 'lucide-react';

interface ProductCarouselProps {
  images: string[];
  productName: string;
  isOutOfStock?: boolean;
}

export default function ProductCarousel({
  images,
  productName,
  isOutOfStock = false,
}: ProductCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const validImages = Array.isArray(images) && images.length > 0 ? images : [];

  const prevSlide = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev === 0 ? validImages.length - 1 : prev - 1));
  };

  const nextSlide = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev === validImages.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || validImages.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 40) nextSlide();
    if (diff < -40) prevSlide();
    touchStartX.current = null;
  };

  return (
    <div
      className="relative aspect-square w-full overflow-hidden bg-[#141418] group select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {validImages.length > 0 ? (
        <img
          src={validImages[currentIndex]}
          alt={`${productName} - Foto ${currentIndex + 1}`}
          className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
            isOutOfStock ? 'opacity-50 grayscale' : ''
          }`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center text-zinc-600">
          <Watch className="h-14 w-14 mb-2 text-[#D4AF37]/40" />
          <span className="text-xs">Sem foto cadastrada</span>
        </div>
      )}

      {/* Selo de Esgotado */}
      {isOutOfStock && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <span className="rounded-full border border-red-500/60 bg-red-950/90 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-red-200">
            Esgotado
          </span>
        </div>
      )}

      {/* Controles do Carrossel (se houver mais de 1 foto) */}
      {validImages.length > 1 && (
        <>
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Foto anterior"
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/70 p-1.5 text-[#D4AF37] border border-[#D4AF37]/30 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition hover:bg-[#D4AF37] hover:text-black"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={nextSlide}
            aria-label="Próxima foto"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/70 p-1.5 text-[#D4AF37] border border-[#D4AF37]/30 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition hover:bg-[#D4AF37] hover:text-black"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Indicadores (bolinhas) */}
          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/60 px-2.5 py-1 backdrop-blur-sm">
            {validImages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Ir para foto ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === currentIndex ? 'w-4 bg-[#D4AF37]' : 'w-1.5 bg-zinc-500'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}