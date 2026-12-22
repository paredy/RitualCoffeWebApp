import type { PublicMenuProduct } from "../types/publicMenu";
import { productPriceLabel } from "../utils/publicMenuPresentation";
import { Eye } from "lucide-react";

export function ProductCard({
  product,
  onSelect,
}: {
  product: PublicMenuProduct;
  onSelect: (product: PublicMenuProduct) => void;
}) {
  const price = productPriceLabel(product);
  const categories = [
    ...new Map(
      (product.categories?.length ? product.categories : [product.category]).map(
        (category) => [category.id, category] as const,
      ),
    ).values(),
  ];
  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      aria-label={`Ver ficha de ${product.name}, ${price}`}
      className="group w-full text-left flex items-start justify-between gap-3 py-2.5 sm:py-3 px-2 sm:px-3 rounded-xl cursor-pointer hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-gold transition-colors"
    >
      <span className="flex-1 min-w-0 pr-1">
        <span className="block font-serif text-lg sm:text-xl font-normal sm:font-medium text-forest group-hover:text-gold-hover transition-colors leading-snug tracking-wide break-words">
          {product.name}
        </span>
        <span className="block text-xs text-forest/70 mt-0.5 line-clamp-2 leading-relaxed font-sans">
          {product.description}
        </span>
        {categories.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1" aria-label="Categorías">
            {categories.map((category) => (
              <span
                key={category.id}
                className="rounded-full border border-gold/35 bg-gold/10 px-2 py-0.5 text-[10px] leading-tight text-forest/75"
              >
                {category.name}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="flex items-center gap-2.5 sm:gap-3 shrink-0 pt-0.5">
        <span className="font-serif text-base sm:text-lg font-medium text-forest/90">
          {price}
        </span>
        <span
          aria-hidden="true"
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-gold/80 text-gold flex items-center justify-center group-hover:bg-gold group-hover:text-forest transition-all shadow-2xs"
        >
          <Eye className="w-4 h-4 stroke-[1.75]" />
        </span>
      </span>
    </button>
  );
}
