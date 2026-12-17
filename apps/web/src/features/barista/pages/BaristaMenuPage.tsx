import { useState, useEffect } from 'react';
import type { Product, MenuCategory } from '../../menu/types/menu';
import {
  useBaristaProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  toggleProductAvailability,
} from '../../menu/api/menuApi';
import { Button, Modal, AdaptiveDialog, MethodIcon } from '../../../shared/ui';
import { SyrupsPanel } from '../components/SyrupsPanel';
import { Plus, Search, Edit2, Trash2, AlertTriangle, Coffee, Sparkles, Upload, X, Ban } from 'lucide-react';

const EXTRACTION_METHODS = [
  { id: 'Hario V60', label: 'Hario V60', key: 'v60' },
  { id: 'Chemex', label: 'Chemex', key: 'chemex' },
  { id: 'Aeropress', label: 'Aeropress', key: 'aeropress' },
  { id: 'Clever', label: 'Clever Dripper', key: 'clever' },
  { id: 'Prensa Francesa', label: 'Prensa Francesa', key: 'french-press' },
  { id: 'Espresso', label: 'Espresso', key: 'espresso' },
  { id: 'Cold Brew', label: 'Cold Brew', key: 'cold-brew' },
  { id: 'Sifón Japonés', label: 'Sifón Japonés', key: 'siphon' },
];

export function BaristaMenuPage() {
  const { products: apiProducts, refetch } = useBaristaProducts();
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    setProducts(apiProducts);
  }, [apiProducts]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<MenuCategory | 'todos' | 'jarabes'>('todos');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [priceInput, setPriceInput] = useState<string>('4.00');
  const [formError, setFormError] = useState<string | null>(null);

  // Form temporary state
  const [formData, setFormData] = useState<Partial<Product>>({
    name: '',
    category: 'filtrados',
    price: 4.00,
    description: '',
    origin: '',
    roastLevel: 'Claro',
    extractionMethod: 'Hario V60',
    isAvailable: true,
    isSpecialty: true,
    image: '',
  });

  // Toggle availability directly from the list
  const handleToggleAvailability = async (id: string) => {
    try {
      const updated = await toggleProductAvailability(id);
      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      refetch();
    } catch {
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, isAvailable: !p.isAvailable } : p))
      );
    }
  };

  // Open modal to add
  const handleOpenAdd = () => {
    const initialCat: MenuCategory =
      filterCategory === 'todos' || filterCategory === 'jarabes'
        ? 'espresso'
        : filterCategory;
    const isCoffeeCat =
      initialCat === 'espresso' || initialCat === 'filtrados' || initialCat === 'en-grano';
    setEditingProduct(null);
    setFormError(null);
    setPriceInput(initialCat === 'filtrados' ? '3.00' : '2.50');
    setFormData({
      name: '',
      category: initialCat,
      price: initialCat === 'filtrados' ? 3.00 : 2.50,
      description: '',
      origin: '',
      roastLevel: isCoffeeCat ? 'Claro' : undefined,
      extractionMethod: initialCat === 'filtrados' ? 'Hario V60' : '',
      isAvailable: true,
      isSpecialty: isCoffeeCat,
      image: '',
    });
    setIsFormModalOpen(true);
  };

  // Open modal to edit
  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setFormError(null);
    setPriceInput(product.price !== undefined && product.price !== null ? product.price.toString() : '');
    setFormData({ ...product, image: product.image || '' });
    setIsFormModalOpen(true);
  };

  // Save product (create or update)
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = parseFloat(priceInput);
    if (!formData.name?.trim()) return;
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setFormError('El precio debe ser mayor a $0.00.');
      return;
    }
    if (parsedPrice > 200) {
      setFormError('El precio no puede superar $200.00 USD. Verifica posibles errores de tipeo.');
      return;
    }

    const payloadToSave: Partial<Product> = {
      ...formData,
      price: parsedPrice,
    };

    setFormError(null);
    setIsSubmitting(true);
    try {
      if (editingProduct) {
        const updated = await updateProduct(editingProduct.id, payloadToSave);
        setProducts((prev) =>
          prev.map((p) => (p.id === editingProduct.id ? updated : p))
        );
      } else {
        const created = await createProduct(payloadToSave);
        setProducts((prev) => [created, ...prev]);
      }
      setIsFormModalOpen(false);
      await refetch();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo guardar en el servidor. Verifica tu sesión e inténtalo de nuevo.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open delete confirm
  const handleOpenDelete = (product: Product) => {
    setProductToDelete(product);
    setIsDeleteModalOpen(true);
  };

  // Confirm delete
  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    try {
      await deleteProduct(productToDelete.id);
    } catch (err) {
      console.warn('No se pudo eliminar de la API, eliminando localmente:', err);
    }
    setProducts((prev) => prev.filter((p) => p.id !== productToDelete.id));
    setIsDeleteModalOpen(false);
    setProductToDelete(null);
    refetch();
  };

  const filtered = products.filter((p) => {
    if (filterCategory !== 'todos' && p.category !== filterCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.origin?.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.extractionMethod?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Top Bar: Search & Add Product Button */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        {filterCategory !== 'jarabes' ? (
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cream/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre, origen o método..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-forest/50 border border-forest-light focus:border-gold focus:outline-none text-xs sm:text-sm text-cream placeholder:text-cream/40"
            />
          </div>
        ) : (
          <div />
        )}

        {filterCategory !== 'jarabes' && (
          <Button
            variant="gold"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={handleOpenAdd}
            className="shrink-0"
          >
            Agregar Nuevo Producto
          </Button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'todos', label: 'Todos' },
          { id: 'espresso', label: 'Espresso & Leche' },
          { id: 'filtrados', label: 'Filtrados' },
          { id: 'frias', label: 'Bebidas Frías' },
          { id: 'cocteles', label: 'Cócteles con Café' },
          { id: 'pasteleria', label: 'Sal y Dulce' },
          { id: 'en-grano', label: 'Café en Grano' },
          { id: 'jarabes', label: 'Jarabes Monin' },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setFilterCategory(cat.id as MenuCategory | 'todos' | 'jarabes')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              filterCategory === cat.id
                ? 'bg-gold text-forest font-bold shadow-xs'
                : 'bg-forest/60 text-cream/75 hover:bg-forest-light border border-forest-light'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {filterCategory === 'jarabes' ? (
        <SyrupsPanel />
      ) : (
        <>

      {/* Mobile Cards List (no horizontal scroll) */}
      <div className="md:hidden space-y-3">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="bg-forest/60 border border-forest-light rounded-2xl p-3.5 space-y-3 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-forest-light shrink-0">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gold">
                      <Coffee className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-cream flex items-center gap-1.5 flex-wrap">
                    <span className="truncate">{item.name}</span>
                    {item.isSpecialty && (
                      <span className="text-[10px] bg-gold/20 text-gold border border-gold/40 px-1.5 py-0.5 rounded-sm inline-flex items-center gap-0.5 shrink-0">
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>SCA</span>
                      </span>
                    )}
                  </div>
                  {item.origin && (
                    <p className="text-[11px] text-cream/60 truncate mt-0.5">
                      {item.origin}
                    </p>
                  )}
                </div>
              </div>

              <span className="font-mono text-sm font-bold text-gold shrink-0">
                ${item.price.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-forest-light/60">
              <div className="flex items-center min-w-0">
                {item.extractionMethod ? (
                  <span className="inline-flex items-center gap-1 bg-forest-light/80 text-cream px-2 py-0.5 rounded-lg text-[11px] font-medium truncate">
                    <MethodIcon method={item.extractionMethod} className="w-3.5 h-3.5 text-gold shrink-0" />
                    <span className="truncate">{item.extractionMethod}</span>
                  </span>
                ) : (
                  <span className="text-[11px] capitalize text-cream/80 bg-forest-light/60 px-2 py-0.5 rounded-lg truncate">
                    {item.category}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleAvailability(item.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${item.isAvailable
                      ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-600/50'
                      : 'bg-terracotta/20 text-terracotta-light border border-terracotta/50'
                    }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${item.isAvailable ? 'bg-emerald-400' : 'bg-terracotta'
                      }`}
                  />
                  <span>{item.isAvailable ? 'En Carta' : 'Agotado'}</span>
                </button>
                <div className="flex items-center gap-3 pl-2 border-l border-forest-light/70">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(item)}
                    aria-label={`Editar ${item.name}`}
                    className="p-2 rounded-xl border border-forest-light text-cream/80 hover:text-gold hover:border-gold/50 hover:bg-forest-light transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDelete(item)}
                    aria-label={`Eliminar ${item.name}`}
                    className="p-2 rounded-xl border border-forest-light text-cream/80 hover:text-terracotta-light hover:border-terracotta/50 hover:bg-forest-light transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table for Products */}
      <div className="hidden md:block bg-forest/60 border border-forest-light rounded-3xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm text-cream/90">
            <thead className="bg-forest border-b border-forest-light uppercase tracking-wider text-[11px] text-gold font-semibold">
              <tr>
                <th className="py-4 px-6">Producto</th>
                <th className="py-4 px-6">Categoría</th>
                <th className="py-4 px-6">Método Recomendado</th>
                <th className="py-4 px-6">Precio USD</th>
                <th className="py-4 px-6 text-center">Disponibilidad</th>
                <th className="py-4 px-6 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest-light/60">
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-forest-light/30 transition-colors"
                >
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-forest-light shrink-0">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gold">
                            <Coffee className="w-5 h-5" />
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="font-semibold text-cream flex items-center gap-1.5">
                          <span>{item.name}</span>
                          {item.isSpecialty && (
                            <span className="text-[10px] bg-gold/20 text-gold border border-gold/40 px-1.5 py-0.5 rounded-sm flex items-center gap-0.5">
                              <Sparkles className="w-2.5 h-2.5" />
                              <span>SCA</span>
                            </span>
                          )}
                        </div>
                        {item.origin && (
                          <span className="text-[11px] text-cream/60 line-clamp-1">
                            {item.origin}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-6 capitalize text-cream/80">
                    {item.category}
                  </td>

                  {/* Método Recomendado con Icono */}
                  <td className="py-4 px-6">
                    {item.extractionMethod ? (
                      <span className="inline-flex items-center gap-1.5 bg-forest-light/80 text-cream px-2.5 py-1 rounded-full border border-forest-light text-xs font-medium">
                        <MethodIcon method={item.extractionMethod} className="w-4 h-4 text-gold shrink-0" />
                        <span>{item.extractionMethod}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-cream/30 italic">No asignado</span>
                    )}
                  </td>

                  <td className="py-4 px-6 font-mono font-semibold text-gold">
                    ${item.price.toFixed(2)}
                  </td>

                  <td className="py-4 px-6 text-center">
                    <button
                      onClick={() => handleToggleAvailability(item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all ${item.isAvailable
                        ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-600/50 hover:bg-emerald-900'
                        : 'bg-terracotta/20 text-terracotta-light border border-terracotta/50 hover:bg-terracotta/30'
                        }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${item.isAvailable ? 'bg-emerald-400' : 'bg-terracotta'
                          }`}
                      />
                      <span>{item.isAvailable ? 'En Carta' : 'Agotado'}</span>
                    </button>
                  </td>

                  <td className="py-4 px-6 text-right">
                    <div className="inline-flex items-center gap-4">
                      <button
                        onClick={() => handleOpenEdit(item)}
                        aria-label={`Editar ${item.name}`}
                        className="p-2 rounded-xl border border-forest-light/80 text-cream/75 hover:text-gold hover:border-gold/50 hover:bg-forest-light transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleOpenDelete(item)}
                        aria-label={`Eliminar ${item.name}`}
                        className="p-2 rounded-xl border border-forest-light/80 text-cream/75 hover:text-terracotta-light hover:border-terracotta/50 hover:bg-forest-light transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {/* Add / Edit Product Dialog (BottomSheet on mobile, Modal on desktop) */}
      <AdaptiveDialog
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
        maxWidth="lg"
      >
        {(() => {
          const activeCat = (
            formData.category && formData.category !== 'todos'
              ? formData.category
              : 'espresso'
          ) as Exclude<MenuCategory, 'todos'>;
          const isCoffeeCategory =
            activeCat === 'espresso' || activeCat === 'filtrados' || activeCat === 'en-grano';
          const showMethodSelector = activeCat === 'espresso' || activeCat === 'filtrados';

          const categoryTabs: { id: Exclude<MenuCategory, 'todos'>; label: string }[] = [
            { id: 'espresso', label: 'Espresso & Leche' },
            { id: 'filtrados', label: 'Filtrados' },
            { id: 'frias', label: 'Bebidas Frías' },
            { id: 'cocteles', label: 'Cócteles' },
            { id: 'pasteleria', label: 'Sal y Dulce' },
            { id: 'en-grano', label: 'En Grano' },
          ];

          const namePlaceholderMap: Record<Exclude<MenuCategory, 'todos'>, string> = {
            espresso: 'Ej: Capuccino Grande (9 oz)',
            filtrados: 'Ej: V60 (250 ml)',
            frias: 'Ej: Cold Brew Tónica',
            cocteles: 'Ej: Carajillo Ritual',
            pasteleria: 'Ej: Croissant de Almendras',
            'en-grano': 'Ej: Loja Saraguro 250g',
          };

          const descPlaceholderMap: Record<Exclude<MenuCategory, 'todos'>, string> = {
            espresso: 'Ej: Espresso doble con leche texturizada...',
            filtrados: 'Ej: Notas a jazmín, miel, acidez cítrica brillante...',
            frias: 'Ej: Extracción en frío con hielo y tónica artesanal...',
            cocteles: 'Ej: Espresso doble, licor 43 y toque cítrico...',
            pasteleria: 'Ej: Hojaldre artesanal horneado con almendras...',
            'en-grano': 'Ej: Tueste medio, notas a cacao, panela y frutos rojos...',
          };

          const handleSelectCategory = (newCat: MenuCategory) => {
            const coffeeCat =
              newCat === 'espresso' || newCat === 'filtrados' || newCat === 'en-grano';
            const newMethod =
              newCat === 'filtrados'
                ? formData.extractionMethod || 'Hario V60'
                : newCat === 'espresso'
                  ? ''
                  : '';
            setFormData({
              ...formData,
              category: newCat,
              extractionMethod: newMethod,
              origin: coffeeCat ? formData.origin : '',
              isSpecialty: coffeeCat ? (formData.isSpecialty ?? true) : false,
            });
          };

          return (
            <form onSubmit={handleSaveProduct} className="space-y-4 pt-1">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                  {formError}
                </div>
              )}
              {/* Category Tabs inside Form */}
              <div>
                <span className="text-[11px] font-semibold text-sage uppercase tracking-wider block mb-1.5">
                  Categoría *
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5">
                  {categoryTabs.map((tab) => {
                    const isActive = activeCat === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleSelectCategory(tab.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                          isActive
                            ? 'bg-forest text-gold border-forest shadow-xs'
                            : 'bg-cream text-forest/75 border-cream-dark hover:border-gold/50'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nombre y Precio */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label className="text-[11px] font-semibold text-sage uppercase tracking-wider block mb-1">
                    Nombre del Producto *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-cream-dark text-forest focus:border-gold focus:outline-none text-sm font-medium"
                    placeholder={namePlaceholderMap[activeCat]}
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="text-[11px] font-semibold text-sage uppercase tracking-wider block mb-1">
                    Precio ($ USD) *
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={priceInput}
                    onChange={(e) => {
                      const raw = e.target.value.replace(',', '.');
                      if (raw === '' || /^\d*\.?\d*$/.test(raw)) {
                        setPriceInput(raw);
                      }
                    }}
                    placeholder="3.00"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-cream-dark text-forest focus:border-gold focus:outline-none text-sm font-mono font-semibold"
                  />
                </div>
              </div>

              {/* Imagen del Producto (Solo Subir Foto) */}
              <div>
                <label className="text-[11px] font-semibold text-sage uppercase tracking-wider block mb-1">
                  Imagen del Producto
                </label>
                <label className="w-full px-4 py-2.5 rounded-xl bg-cream hover:bg-gold/15 text-forest text-xs font-semibold cursor-pointer border border-dashed border-cream-dark hover:border-gold transition-colors flex items-center justify-center gap-2">
                  <Upload className="w-4 h-4 text-forest" />
                  <span>{formData.image ? 'Cambiar Foto' : 'Subir Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setFormData((prev) => ({ ...prev, image: reader.result as string }));
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </label>

                {formData.image && (
                  <div className="mt-2 flex items-center gap-3 p-2 bg-cream rounded-xl border border-cream-dark">
                    <img
                      src={formData.image}
                      alt="Vista previa"
                      className="w-12 h-12 rounded-lg object-cover border border-cream-dark shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-forest truncate">Foto seleccionada</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, image: '' }))}
                      className="p-1.5 rounded-lg text-terracotta hover:bg-terracotta/10 cursor-pointer shrink-0"
                      title="Eliminar imagen"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Método de Filtrado (solo Espresso & Leche y Filtrados) */}
              {showMethodSelector && (
                <div className="bg-cream p-3.5 rounded-2xl border border-cream-dark space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-sage uppercase tracking-wider">
                      {activeCat === 'filtrados' ? 'Método de Filtrado *' : 'Método Sugerido (Opcional)'}
                    </label>
                    <span className="text-gold-hover font-bold text-[11px] truncate">
                      {formData.extractionMethod || 'Sin método'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {activeCat === 'espresso' && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, extractionMethod: '' })}
                        className={`flex items-center gap-2 p-2 rounded-xl text-xs font-medium transition-all text-left cursor-pointer border ${
                          !formData.extractionMethod
                            ? 'bg-forest text-gold border-gold shadow-xs font-semibold'
                            : 'bg-cream-light text-forest/80 border-cream-dark hover:border-gold/50'
                        }`}
                      >
                        <Ban className={`w-4 h-4 shrink-0 ${!formData.extractionMethod ? 'text-gold' : 'text-sage'}`} />
                        <span className="truncate">Sin método</span>
                      </button>
                    )}

                    {EXTRACTION_METHODS.map((m) => {
                      const isSelected = formData.extractionMethod === m.id;
                      return (
                        <button
                          type="button"
                          key={m.id}
                          onClick={() => setFormData({ ...formData, extractionMethod: m.id })}
                          className={`flex items-center gap-2 p-2 rounded-xl text-xs font-medium transition-all text-left cursor-pointer border ${
                            isSelected
                              ? 'bg-forest text-gold border-gold shadow-xs font-semibold'
                              : 'bg-cream-light text-forest/80 border-cream-dark hover:border-gold/50'
                          }`}
                        >
                          <MethodIcon method={m.key} className={`w-4 h-4 shrink-0 ${isSelected ? 'text-gold' : 'text-sage'}`} />
                          <span className="truncate">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Origen / Finca (solo categorías de café) */}
              {isCoffeeCategory && (
                <div>
                  <label className="text-[11px] font-semibold text-sage uppercase tracking-wider block mb-1">
                    Origen / Finca
                  </label>
                  <input
                    type="text"
                    value={formData.origin || ''}
                    onChange={(e) => setFormData({ ...formData, origin: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-cream border border-cream-dark text-forest focus:border-gold focus:outline-none text-sm"
                    placeholder="Ej: Loja, Saraguro — Finca San Cayetano"
                  />
                </div>
              )}

              {/* Descripción */}
              <div>
                <label className="text-[11px] font-semibold text-sage uppercase tracking-wider block mb-1">
                  {isCoffeeCategory ? 'Descripción Sensorial & Notas' : 'Descripción'}
                </label>
                <textarea
                  rows={2}
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-cream border border-cream-dark text-forest focus:border-gold focus:outline-none text-sm"
                  placeholder={descPlaceholderMap[activeCat]}
                />
              </div>

              {/* Opciones */}
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs sm:text-sm text-forest">
                  <input
                    type="checkbox"
                    checked={formData.isAvailable ?? true}
                    onChange={(e) => setFormData({ ...formData, isAvailable: e.target.checked })}
                    className="w-4 h-4 accent-gold rounded"
                  />
                  <span>Disponible en carta</span>
                </label>

                {isCoffeeCategory && (
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs sm:text-sm text-forest">
                    <input
                      type="checkbox"
                      checked={formData.isSpecialty ?? false}
                      onChange={(e) => setFormData({ ...formData, isSpecialty: e.target.checked })}
                      className="w-4 h-4 accent-gold rounded"
                    />
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-gold" />
                      <span>Especialidad (SCA)</span>
                    </span>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-cream-dark">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsFormModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="gold" disabled={isSubmitting}>
                  {isSubmitting ? 'Guardando...' : editingProduct ? 'Guardar Cambios' : 'Crear Producto'}
                </Button>
              </div>
            </form>
          );
        })()}
      </AdaptiveDialog>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        maxWidth="sm"
      >
        <div className="text-center space-y-4 pt-2">
          <div className="w-14 h-14 rounded-full bg-terracotta/20 text-terracotta flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h3 className="font-serif text-2xl font-bold text-forest">
            ¿Eliminar producto?
          </h3>
          <p className="text-sm text-sage leading-relaxed">
            Estás a punto de eliminar <strong className="text-forest">"{productToDelete?.name}"</strong> del menú. Esta acción no se puede deshacer.
          </p>

          <div className="flex justify-center gap-3 pt-4">
            <Button
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
            >
              Eliminar Definitivamente
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
