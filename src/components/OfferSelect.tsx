import React, { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export type OfferSelectOffer = {
  name: string;
  price: unknown;
  stock: unknown;
};

function toNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  if (typeof value === "string") {
    const cleaned = value
      .trim()
      .replace(/[^0-9,.-]/g, "")
      .replace(/\.(?=.*\.)/g, "")
      .replace(/,(?=.* ,)/g, ",")
      .replace(/\./g, "")
      .replace(",", ".");

    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  return 0;
}

const formatPrice = (value: number): string => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

interface OfferSelectProps {
  offers: OfferSelectOffer[];
  value: number | null;
  onChange: (index: number | null) => void;
  className?: string;
  placeholder?: string;
}

const OfferSelect: React.FC<OfferSelectProps> = ({
  offers,
  value,
  onChange,
  placeholder = "Escolha um item",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOffer = value !== null ? offers[value] : null;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (index: number) => {
    onChange(index);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-lg border border-primary/50 bg-card hover:border-primary transition-colors text-left"
      >
        <span className="text-foreground text-sm">
          {selectedOffer ? selectedOffer.name : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-muted-foreground transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-2 rounded-lg border border-border bg-popover shadow-xl overflow-hidden animate-fade-in">
          {/* Placeholder disabled */}
          <div className="px-4 py-2.5 text-sm text-muted-foreground border-b border-border bg-muted/30">
            {placeholder}
          </div>

          {/* Options */}
          <div className="max-h-64 overflow-y-auto">
            {offers.map((offer, index) => {
              const price = toNumber(offer?.price);
              const stock = Math.max(0, Math.floor(toNumber(offer?.stock)));
              const isSelected = value === index;

              const isOutOfStock = stock === 0;

              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => {
                    if (isOutOfStock) {
                      toast.error("Esta oferta está esgotada");
                      return;
                    }
                    handleSelect(index);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                    isOutOfStock 
                      ? "opacity-50 cursor-not-allowed bg-muted/20" 
                      : "hover:bg-accent/50"
                  } ${isSelected ? "bg-accent/30" : ""}`}
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-medium ${isOutOfStock ? "text-muted-foreground" : "text-foreground"}`}>
                        {offer?.name ?? `Oferta ${index + 1}`}
                      </span>
                      {isOutOfStock && (
                        <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4">
                          ESGOTADO
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      ( {stock} em estoque )
                    </span>
                  </div>
                  <span className={`text-sm font-semibold whitespace-nowrap ${isOutOfStock ? "text-muted-foreground" : "text-primary"}`}>
                    {formatPrice(price)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default OfferSelect;
