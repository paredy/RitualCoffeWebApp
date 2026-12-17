import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Edit2, Check, X, AlertTriangle } from 'lucide-react';
import { Button, Modal } from '../../../shared/ui';
import {
  createSyrup,
  deleteSyrup,
  fetchBaristaSyrups,
  updateAllSyrupsPrice,
  updateSyrup,
  type SyrupItem,
} from '../../menu/api/syrupsApi';

export function SyrupsPanel() {
  const [syrups, setSyrups] = useState<SyrupItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Global price editor
  const [globalPriceInput, setGlobalPriceInput] = useState('0.75');
  const [isSavingGlobalPrice, setIsSavingGlobalPrice] = useState(false);

  // Add new syrup
  const [newName, setNewName] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // Inline edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');

  // Double confirmation delete modal
  const [syrupToDelete, setSyrupToDelete] = useState<SyrupItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setError(null);
    setIsLoading(true);
    fetchBaristaSyrups()
      .then((list) => {
        setSyrups(list);
        if (list[0]?.price) {
          setGlobalPriceInput(list[0].price);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'No se pudieron cargar los jarabes');
      })
      .finally(() => setIsLoading(false));
  }, []);

  const handleApplyGlobalPrice = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(globalPriceInput.replace(',', '.'));
    if (isNaN(parsed) || parsed <= 0) {
      setError('El precio del jarabe debe ser mayor a $0.00.');
      return;
    }
    if (parsed > 20) {
      setError('El precio del jarabe no puede superar $20.00 USD.');
      return;
    }
    setError(null);
    setIsSavingGlobalPrice(true);
    try {
      const updated = await updateAllSyrupsPrice(parsed);
      setSyrups(updated);
      setGlobalPriceInput(parsed.toFixed(2));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el precio');
    } finally {
      setIsSavingGlobalPrice(false);
    }
  };

  const handleAddSyrup = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2) return;
    const parsedPrice = parseFloat(globalPriceInput.replace(',', '.'));
    if (isNaN(parsedPrice) || parsedPrice <= 0 || parsedPrice > 20) {
      setError('El precio general del jarabe debe estar entre $0.01 y $20.00 USD.');
      return;
    }
    setError(null);
    setIsAdding(true);
    try {
      const created = await createSyrup({
        name: trimmed,
        price: parsedPrice,
        isAvailable: true,
      });
      setSyrups((prev) => [...prev, created]);
      setNewName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar el jarabe');
    } finally {
      setIsAdding(false);
    }
  };

  const startEdit = (item: SyrupItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditPrice(item.price);
    setError(null);
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editName.trim();
    const parsed = parseFloat(editPrice.replace(',', '.'));
    if (trimmed.length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    if (isNaN(parsed) || parsed <= 0) {
      setError('El precio del jarabe debe ser mayor a $0.00.');
      return;
    }
    if (parsed > 20) {
      setError('El precio del jarabe no puede superar $20.00 USD.');
      return;
    }
    setError(null);
    try {
      const updated = await updateSyrup(id, { name: trimmed, price: parsed });
      setSyrups((prev) => prev.map((s) => (s.id === id ? updated : s)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el jarabe');
    }
  };

  const handleToggleAvailable = async (item: SyrupItem) => {
    setError(null);
    try {
      const updated = await updateSyrup(item.id, { isAvailable: !item.isAvailable });
      setSyrups((prev) => prev.map((s) => (s.id === item.id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar disponibilidad');
    }
  };

  const handleConfirmDelete = async () => {
    if (!syrupToDelete) return;
    setError(null);
    setIsDeleting(true);
    try {
      await deleteSyrup(syrupToDelete.id);
      setSyrups((prev) => prev.filter((s) => s.id !== syrupToDelete.id));
      setSyrupToDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el jarabe');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-2xl bg-red-950/60 border border-red-400/40 text-red-200 text-xs font-medium">
          {error}
        </div>
      )}

      {/* General Price + Add Flavor Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <form
          onSubmit={handleApplyGlobalPrice}
          className="bg-forest/60 p-4 rounded-2xl border border-forest-light flex flex-col sm:flex-row sm:items-end justify-between gap-3"
        >
          <div className="flex-1">
            <label className="text-[11px] font-semibold text-gold uppercase tracking-wider block mb-1">
              Precio general de jarabes ($ USD)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={globalPriceInput}
              onChange={(e) => {
                const raw = e.target.value.replace(',', '.');
                if (raw === '' || /^\d*\.?\d*$/.test(raw)) {
                  setGlobalPriceInput(raw);
                }
              }}
              className="w-full sm:w-40 px-3.5 py-2 rounded-xl bg-forest border border-forest-light text-cream font-mono font-semibold text-sm focus:border-gold focus:outline-none"
            />
          </div>
          <Button
            type="submit"
            variant="gold"
            size="sm"
            disabled={isSavingGlobalPrice}
            className="shrink-0"
          >
            {isSavingGlobalPrice ? 'Aplicando...' : 'Aplicar a todos'}
          </Button>
        </form>

        <form
          onSubmit={handleAddSyrup}
          className="bg-forest/60 p-4 rounded-2xl border border-forest-light flex flex-col sm:flex-row sm:items-end gap-2.5"
        >
          <div className="flex-1">
            <label className="text-[11px] font-semibold text-gold uppercase tracking-wider block mb-1">
              Agregar nuevo sabor
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej. Lavanda, Cardamomo..."
              className="w-full px-3.5 py-2 rounded-xl bg-forest border border-forest-light text-cream placeholder:text-cream/40 text-sm focus:border-gold focus:outline-none"
            />
          </div>
          <Button
            type="submit"
            variant="gold"
            size="sm"
            disabled={isAdding}
            leftIcon={<Plus className="w-4 h-4" />}
            className="shrink-0"
          >
            {isAdding ? 'Agregando...' : 'Agregar'}
          </Button>
        </form>
      </div>

      {/* Flavors Grid */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-cream/70 bg-forest/40 rounded-2xl border border-forest-light">
          Cargando jarabes...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {syrups.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-forest/60 border border-forest-light flex items-center justify-between gap-2"
              >
                {isEditing ? (
                  <div className="flex-1 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg bg-forest border border-gold/50 text-xs font-medium text-cream focus:border-gold focus:outline-none"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={editPrice}
                      onChange={(e) => {
                        const raw = e.target.value.replace(',', '.');
                        if (raw === '' || /^\d*\.?\d*$/.test(raw)) {
                          setEditPrice(raw);
                        }
                      }}
                      className="w-20 px-2.5 py-1.5 rounded-lg bg-forest border border-gold/50 text-xs font-mono font-semibold text-gold focus:border-gold focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(item.id)}
                      className="p-1.5 rounded-lg bg-gold text-forest hover:bg-gold-hover cursor-pointer"
                      title="Guardar"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded-lg bg-forest-light text-cream hover:bg-forest-light/80 cursor-pointer"
                      title="Cancelar"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          item.isAvailable ? 'text-cream' : 'text-cream/45 line-through'
                        }`}
                      >
                        {item.name}
                      </p>
                      <span className="text-xs font-mono text-gold font-bold">
                        ${item.price}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleAvailable(item)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer border ${
                          item.isAvailable
                            ? 'bg-emerald-950/80 text-emerald-300 border-emerald-600/50'
                            : 'bg-terracotta/20 text-terracotta-light border-terracotta/50'
                        }`}
                      >
                        {item.isAvailable ? 'Activo' : 'Agotado'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="p-2 rounded-xl border border-forest-light text-cream/80 hover:text-gold hover:border-gold/50 cursor-pointer"
                        title={`Editar ${item.name}`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSyrupToDelete(item)}
                        className="p-2 rounded-xl border border-forest-light text-cream/80 hover:text-terracotta-light hover:border-terracotta/50 cursor-pointer"
                        title={`Eliminar ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Double Confirmation Delete Modal */}
      <Modal
        isOpen={Boolean(syrupToDelete)}
        onClose={() => !isDeleting && setSyrupToDelete(null)}
        maxWidth="sm"
      >
        <div className="text-center space-y-4 pt-2">
          <div className="w-12 h-12 rounded-full bg-terracotta/15 text-terracotta flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-serif text-xl font-bold text-forest">
              ¿Eliminar jarabe «{syrupToDelete?.name}»?
            </h3>
            <p className="text-xs text-sage mt-1">
              Esta acción eliminará el sabor de la base de datos. Si solo se terminó temporalmente, te recomendamos marcarlo como Agotado.
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSyrupToDelete(null)}
              disabled={isDeleting}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-terracotta hover:bg-terracotta-dark text-cream"
            >
              {isDeleting ? 'Eliminando...' : 'Sí, Eliminar'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
