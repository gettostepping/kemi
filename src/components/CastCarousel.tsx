"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CastItem {
  name: string;
  character?: string;
  image?: string;
}

interface CastCarouselProps {
  casts: CastItem[];
}

export default function CastCarousel({ casts }: CastCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);

  const checkScroll = () => {
    const container = scrollRef.current;
    if (!container) return;

    setShowLeftArrow(container.scrollLeft > 0);
    setShowRightArrow(
      container.scrollLeft < container.scrollWidth - container.clientWidth - 10
    );
  };

  const scroll = (direction: "left" | "right") => {
    const container = scrollRef.current;
    if (!container) return;

    const scrollAmount = 300;
    container.scrollTo({
      left:
        direction === "left"
          ? container.scrollLeft - scrollAmount
          : container.scrollLeft + scrollAmount,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    checkScroll();
    container.addEventListener("scroll", checkScroll);
    window.addEventListener("resize", checkScroll);

    return () => {
      container.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, [casts]);

  if (!casts || casts.length === 0) return null;

  return (
    <div className="mt-8 pt-6 border-t border-white/5 relative">
      <h3 className="text-xl font-bold text-white mb-4">Cast</h3>

      <div className="relative group">
        {/* Left Arrow */}
        {showLeftArrow && (
          <button
            onClick={() => scroll("left")}
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-black/80 backdrop-blur-sm rounded-full flex items-center justify-center text-white border border-white/10 hover:bg-[#7DA5FF] hover:text-black hover:border-[#7DA5FF] transition-all duration-300 shadow-lg opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0"
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Scroll Container */}
        <div
          ref={scrollRef}
          className="flex overflow-x-auto gap-4 hide-scrollbar pb-4 scroll-smooth"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {casts.map((cast, idx) => {
            const isObj = typeof cast === "object";
            const name = isObj ? cast.name : cast;
            const character = isObj ? cast.character : undefined;
            const image = isObj ? cast.image : null;

            return (
              <div
                key={idx}
                className="flex-shrink-0 w-[100px] group/cast transition-transform duration-300 hover:scale-105"
              >
                <div className="w-[100px] h-[100px] sm:w-[120px] sm:h-[120px] rounded-full overflow-hidden mb-3 border-[3px] border-transparent group-hover/cast:border-[#7DA5FF]/60 transition-colors bg-white/5 shadow-xl">
                  {image ? (
                    <img
                      src={image}
                      alt={name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/20 text-3xl font-bold bg-[#181818]">
                      {name.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="text-center w-full">
                  <p className="text-white/90 font-bold text-sm leading-tight line-clamp-2 group-hover/cast:text-white transition-colors">
                    {name}
                  </p>
                  {character && (
                    <p className="text-[#7DA5FF] text-[11px] mt-1 font-semibold line-clamp-1 group-hover/cast:text-[#7DA5FF]/80 transition-colors">
                      {character}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Arrow */}
        {showRightArrow && (
          <button
            onClick={() => scroll("right")}
            className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-black/80 backdrop-blur-sm rounded-full flex items-center justify-center text-white border border-white/10 hover:bg-[#7DA5FF] hover:text-black hover:border-[#7DA5FF] transition-all duration-300 shadow-lg opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Fade indicator on right only */}
      <div className="absolute right-0 top-0 bottom-4 w-20 bg-gradient-to-l from-[#050505] to-transparent pointer-events-none" />
    </div>
  );
}
