import React from "react";

export type OfferSelectOffer = {
  name: string;
  price: unknown;
  stock: unknown;
};

function toNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  if (typeof value === "string") {
    // Accept: "2", "2.50", "2,50", "R$ 2,50" and variants.
    const cleaned = value
      .trim()
      .replace(/[^0-9,.-]/g, "")
      // remove thousands separators when comma is decimal
      .replace(/\.(?=.*\.)/g, "")
      .replace(/,(?=.* ,)/g, ",")
      .replace(/\./g, "")
      .replace(",", ".");

    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  return 0;
}

const brlNumber = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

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
  className,
  placeholder = "Escolha um item",
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const raw = e.target.value;
    if (!raw) return onChange(null);

    const idx = Number(raw);
    onChange(Number.isFinite(idx) ? idx : null);
  };

  return (
    <select
      aria-label="Selecionar oferta"
      className={
        className ??
        "w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      }
      value={value === null ? "" : String(value)}
      onChange={handleChange}
    >
      <option value="" disabled>
        {placeholder}
      </option>

      {offers.map((offer, index) => {
        const price = toNumber(offer?.price);
        const stock = Math.max(0, Math.floor(toNumber(offer?.stock)));

        return (
          <option key={index} value={String(index)}>
            {offer?.name ?? `Oferta ${index + 1}`} — R$ {brlNumber.format(price)} ({stock} em estoque)
          </option>
        );
      })}
    </select>
  );
};

export default OfferSelect;
