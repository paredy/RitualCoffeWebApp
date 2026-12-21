import { useCallback, useEffect, useState } from "react";
import { fetchPublicSyrups, type SyrupItem } from "../api/syrupsApi";
import { usePublicMenu } from "../hooks/usePublicMenu";
import { menuCategories } from "../utils/publicMenuPresentation";
import { ProductCard } from "../components/ProductCard";
import { ProductDetailDialog } from "../components/ProductDetailDialog";
import { AdaptiveDialog } from "../../../shared/ui/AdaptiveDialog";
import {
  Search,
  SlidersHorizontal,
  Sparkles,
  Coffee,
  Loader2,
  RefreshCw,
} from "lucide-react";

export function MenuPage() {
  if (import.meta.env.MODE.includes('temporary')) {
    return (
      <div className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 text-forest border border-gold/40 text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Carta Oficial & Especialidad</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-forest">Menú Ritual Coffee Lab</h1>
          <p className="mt-4 text-sm sm:text-base text-forest/75 leading-relaxed">Descubre los productos disponibles en nuestra carta.</p>
        </div>
        <div className="mt-10 rounded-3xl border border-cream-dark bg-cream-light px-6 py-14 text-center">
          <Coffee className="mx-auto h-10 w-10 text-gold" aria-hidden="true" />
          <h2 className="mt-4 font-serif text-2xl font-bold text-forest">Nuestra carta digital estará disponible pronto</h2>
          <p className="mt-2 text-sm text-sage">Mientras tanto, te esperamos en Ritual Coffee Lab.</p>
        </div>
      </div>
    );
  }
  return <LiveMenuPage />;
}

function LiveMenuPage() {
  const { state, reload } = usePublicMenu();
  const products = state.status === "ready" ? state.data.products : [];
  const categories =
    state.status === "ready"
      ? menuCategories(state.data.categories, products)
      : [];
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );
  const [isMoninModalOpen, setIsMoninModalOpen] = useState(false);
  const [syrupFlavors, setSyrupFlavors] = useState<SyrupItem[]>([]);
  const [syrupsLoading, setSyrupsLoading] = useState(false);
  const [syrupsError, setSyrupsError] = useState<string | null>(null);

  const loadSyrups = useCallback(async () => {
    setSyrupsLoading(true);
    setSyrupsError(null);
    try {
      const res = await fetchPublicSyrups();
      setSyrupFlavors(res.flavors);
    } catch {
      setSyrupsError("No se pudieron cargar los jarabes desde el servidor.");
      setSyrupFlavors([]);
    } finally {
      setSyrupsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSyrups();
  }, [loadSyrups]);

  const syrupsByPrice = Object.entries(
    syrupFlavors.reduce<Record<string, SyrupItem[]>>((acc, item) => {
      const key = item.price;
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {}),
  ).sort(([priceA], [priceB]) => Number(priceA) - Number(priceB));
  const activeCategoryId = categories.some(
    (category) => category.id === selectedCategory,
  )
    ? selectedCategory
    : null;
  const activeCategory = categories.find(
    (category) => category.id === activeCategoryId,
  );
  const query = searchQuery.trim().toLocaleLowerCase();
  const filtered = products.filter(
    (product) =>
      (!activeCategoryId || (product.categories ?? [product.category]).some((category) => category.id === activeCategoryId)) &&
      (!query ||
        [
          product.name,
          product.description,
          product.origin,
          ...(product.tastingNotes ?? []),
        ].some((text) => text?.toLocaleLowerCase().includes(query))),
  );
  const groups =
    activeCategoryId || query
      ? null
      : categories
          .map((category) => ({
            category,
            items: filtered.filter(
              (product) => (product.categories ?? [product.category]).some((item) => item.id === category.id),
            ),
          }))
          .filter((group) => group.items.length > 0);
  const selectedProduct =
    products.find((product) => product.id === selectedProductId) ?? null;
  function reset() {
    setSelectedCategory(null);
    setSearchQuery("");
  }

  return (
    <div className="w-full min-w-0 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      <div className="text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 text-forest border border-gold/40 text-xs font-semibold uppercase tracking-wider mb-3">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Carta Oficial & Especialidad</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-forest">
          Menú Ritual Coffee Lab
        </h1>
        <p className="mt-4 text-sm sm:text-base text-forest/75 leading-relaxed">
          Descubre los productos disponibles en nuestra carta.
        </p>
      </div>

      {state.status === "loading" && (
        <div
          role="status"
          className="flex items-center justify-center gap-3 py-16 text-forest/75"
        >
          <Loader2
            className="w-6 h-6 animate-spin text-gold"
            aria-hidden="true"
          />
          <p>Cargando nuestro menú...</p>
        </div>
      )}
      {state.status === "error" && (
        <div className="text-center py-12 px-6 rounded-3xl bg-cream-light border border-cream-dark space-y-4">
          <p role="alert" className="text-forest">
            {state.message}
          </p>
          <button
            type="button"
            onClick={reload}
            className="px-5 py-2 rounded-full bg-forest text-cream"
          >
            Reintentar
          </button>
        </div>
      )}

      {state.status === "ready" && (
        <>
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <label className="relative w-full md:w-80">
              <span className="sr-only">Buscar productos</span>
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-sage"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar por nombre, origen o notas..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-cream-light border border-cream-dark focus:border-gold focus:outline-none text-sm text-forest placeholder:text-sage/60 shadow-2xs"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 w-full md:w-auto">
              <button
                type="button"
                onClick={() => {
                  setIsMoninModalOpen(true);
                  void loadSyrups();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest text-cream text-xs font-semibold cursor-pointer"
              >
                Jarabes Monin
              </button>
              <button
                type="button"
                onClick={() => {
                  reload();
                  void loadSyrups();
                }}
                className="inline-flex items-center gap-1.5 text-xs text-forest underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Actualizar carta
              </button>
            </div>
          </div>
          <div
            aria-label="Filtrar por categoría"
            className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar"
          >
            <button
              type="button"
              aria-pressed={activeCategoryId === null}
              onClick={() => setSelectedCategory(null)}
              className={`px-4 py-2.5 rounded-full text-sm whitespace-nowrap border ${activeCategoryId === null ? "bg-forest text-cream border-forest" : "bg-cream-light text-forest border-cream-dark"}`}
            >
              Todos <span className="ml-1 text-xs">({products.length})</span>
            </button>
            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                aria-pressed={activeCategoryId === category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`px-4 py-2.5 rounded-full text-sm whitespace-nowrap border ${activeCategoryId === category.id ? "bg-forest text-cream border-forest" : "bg-cream-light text-forest border-cream-dark hover:border-gold/50"}`}
              >
                {category.name}{" "}
                <span className="ml-1 text-xs">
                  (
                  {
                    products.filter(
                      (product) => (product.categories ?? [product.category]).some((item) => item.id === category.id),
                    ).length
                  }
                  )
                </span>
              </button>
            ))}
          </div>
          {activeCategory?.description && (
            <p className="p-4 rounded-2xl bg-cream-light border border-cream-dark text-sm text-forest/85">
              {activeCategory.description}
            </p>
          )}
          <section aria-label="Productos disponibles">
            {filtered.length > 0 ? (
              groups ? (
                <div className="space-y-6 sm:space-y-8">
                  {groups.map((group, index) => (
                    <section
                      key={group.category.id}
                      aria-label={group.category.name}
                    >
                      <h2 className="sr-only">{group.category.name}</h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 lg:gap-x-12 gap-y-2 sm:gap-y-3">
                        {group.items.map((product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            onSelect={(item) => setSelectedProductId(item.id)}
                          />
                        ))}
                      </div>
                      {index < groups.length - 1 && (
                        <div className="border-b border-gold/35 mt-6 sm:mt-8" />
                      )}
                    </section>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 lg:gap-x-12 gap-y-2 sm:gap-y-3">
                  {filtered.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={(item) => setSelectedProductId(item.id)}
                    />
                  ))}
                </div>
              )
            ) : (
              <div
                className="text-center py-16 bg-cream-light rounded-3xl border border-cream-dark max-w-lg mx-auto p-8"
                role="status"
              >
                <SlidersHorizontal
                  className="w-10 h-10 text-sage mx-auto mb-3"
                  aria-hidden="true"
                />
                <h2 className="font-serif text-xl font-bold text-forest">
                  {products.length === 0
                    ? "La carta está vacía por el momento"
                    : "No se encontraron productos"}
                </h2>
                <p className="text-sm text-sage mt-2">
                  {products.length === 0
                    ? "Vuelve a visitarnos para conocer nuestros productos disponibles."
                    : "Prueba otra búsqueda o selecciona otra categoría."}
                </p>
                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={reset}
                    className="mt-4 text-sm font-semibold text-forest underline"
                  >
                    Restablecer filtros
                  </button>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {/* Non-invasive Monin Syrups Dialog */}
      <AdaptiveDialog
        isOpen={isMoninModalOpen}
        onClose={() => setIsMoninModalOpen(false)}
        maxWidth="lg"
      >
        <div className="space-y-5">
          <div className="text-center sm:text-left space-y-1">
            <span className="text-gold text-xs font-semibold uppercase tracking-wider block">
              Personalización Gourmet
            </span>
            <h3 className="font-serif text-2xl font-bold text-forest">
              Jarabes Gourmet MONIN
            </h3>
            <p className="text-xs sm:text-sm text-sage leading-relaxed">
              Información general de barra. Dale un toque exclusivo a tu
              capuccino, latte, frozen o soda italiana con cualquiera de
              nuestros {syrupFlavors.length} sabores disponibles en barra:
            </p>
          </div>

          {syrupsLoading ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-sage">
              <Loader2 className="w-4 h-4 animate-spin text-gold" />
              <span>Cargando jarabes disponibles...</span>
            </div>
          ) : syrupsError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 text-center space-y-2">
              <p className="text-xs text-red-700">{syrupsError}</p>
              <button
                type="button"
                onClick={() => void loadSyrups()}
                className="px-3.5 py-1.5 rounded-full bg-forest text-cream text-xs font-semibold cursor-pointer"
              >
                Reintentar
              </button>
            </div>
          ) : syrupsByPrice.length === 0 ? (
            <p className="text-xs text-sage text-center py-4">
              No hay jarabes disponibles en este momento.
            </p>
          ) : (
            <div className="space-y-4 pt-1 max-h-72 overflow-y-auto pr-1">
              {syrupsByPrice.map(([price, flavors]) => (
                <div
                  key={price}
                  className="rounded-2xl bg-cream-light/70 border border-cream-dark p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between border-b border-cream-dark pb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-sage">
                      Adicional por bebida
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-forest text-gold text-xs font-bold font-mono">
                      + ${price} USD
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {flavors.map((flavor) => (
                      <span
                        key={flavor.id}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-white text-forest border border-cream-dark shadow-2xs"
                      >
                        {flavor.name}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-cream-dark flex justify-end">
            <button
              onClick={() => setIsMoninModalOpen(false)}
              className="px-5 py-2.5 rounded-xl bg-forest text-cream text-xs font-semibold hover:bg-forest/90 transition-colors cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      </AdaptiveDialog>

      <ProductDetailDialog
        product={selectedProduct}
        isOpen={!!selectedProduct}
        onClose={() => setSelectedProductId(null)}
      />
    </div>
  );
}
