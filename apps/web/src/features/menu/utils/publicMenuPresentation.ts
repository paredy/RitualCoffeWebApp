import type {
  PublicMenuCategory,
  PublicMenuProduct,
} from "../types/publicMenu";

export function formatMenuMoney(amount: string): string {
  if (!/^(0|[1-9]\d*)\.\d{2}$/.test(amount)) throw new Error("Precio inválido");
  const [whole, cents] = amount.split(".");
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents}`;
}

export function productPriceLabel(product: PublicMenuProduct): string {
  if (product.pricingType === "fixed" && product.price !== null)
    return formatMenuMoney(product.price);
  const variants = product.variants ?? [];
  if (variants.length === 0) return "Precio no disponible";
  const lowest = variants.reduce((best, option) =>
    BigInt(option.price.replace(".", "")) < BigInt(best.price.replace(".", ""))
      ? option
      : best,
  );
  return `Desde ${formatMenuMoney(lowest.price)}`;
}

export function menuCategories(
  categories: PublicMenuCategory[],
  products: PublicMenuProduct[],
): PublicMenuCategory[] {
  const result = [...categories];
  const known = new Set(categories.map((category) => category.id));
  // Concurrent updates may expose a new real category in products before the category GET.
  for (const product of products) {
    if (!known.has(product.category.id)) {
      known.add(product.category.id);
      result.push({ ...product.category, description: "", imageUrl: null });
    }
  }
  return result;
}
