import { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Link2,
  Unlink,
  Check,
  X,
  MapPin,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '../../../shared/ui';
import {
  loadTables,
  saveTables,
  loadTableGroups,
  saveTableGroups,
  type BaristaTable,
  type TableGroup,
} from '../data/tablesStore';

export function BaristaTablesPage() {
  const [tables, setTables] = useState<BaristaTable[]>(() => loadTables());
  const [groups, setGroups] = useState<TableGroup[]>(() => loadTableGroups());

  // Add / Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [activeInput, setActiveInput] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Merge mode state
  const [mergeMode, setMergeMode] = useState(false);
  const [selectedForMerge, setSelectedForMerge] = useState<string[]>([]);
  const [customMergeLabel, setCustomMergeLabel] = useState('');
  const [confirmMergeStep, setConfirmMergeStep] = useState(false);

  // Two-step confirmations
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmSplitGroupId, setConfirmSplitGroupId] = useState<string | null>(null);

  const groupedTableIds = new Set(groups.flatMap((g) => g.tableIds));
  const availableToMerge = tables.filter((t) => t.active && !groupedTableIds.has(t.id));

  const persistTables = (next: BaristaTable[]) => {
    setTables(next);
    saveTables(next);
  };

  const persistGroups = (next: TableGroup[]) => {
    setGroups(next);
    saveTableGroups(next);
  };

  const openCreateForm = () => {
    setEditingId(null);
    setNameInput('');
    setActiveInput(true);
    setFormError(null);
    setFormOpen(true);
    setMergeMode(false);
  };

  const openEditForm = (table: BaristaTable) => {
    setEditingId(table.id);
    setNameInput(table.name);
    setActiveInput(table.active);
    setFormError(null);
    setFormOpen(true);
    setConfirmDeleteId(null);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleSaveTable = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setFormError('Ingresa un nombre para la mesa o ubicación.');
      return;
    }

    const duplicate = tables.some(
      (t) =>
        t.id !== editingId &&
        t.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setFormError('Ya existe una mesa con ese nombre.');
      return;
    }

    if (editingId) {
      const nextTables = tables.map((t) =>
        t.id === editingId
          ? { ...t, name: trimmed, active: activeInput }
          : t,
      );
      persistTables(nextTables);

      // Update label if this table is part of a merged group
      const nextGroups = groups.map((g) => {
        if (!g.tableIds.includes(editingId)) return g;
        const memberNames = g.tableIds
          .map((id) => nextTables.find((t) => t.id === id)?.name)
          .filter(Boolean) as string[];
        return { ...g, label: memberNames.join(' + ') };
      });
      persistGroups(nextGroups);
    } else {
      const newTable: BaristaTable = {
        id: `mesa-${Date.now()}`,
        name: trimmed,
        active: activeInput,
      };
      persistTables([...tables, newTable]);
    }

    closeForm();
  };

  const handleDeleteTable = (id: string) => {
    if (groupedTableIds.has(id)) return;
    persistTables(tables.filter((t) => t.id !== id));
    setConfirmDeleteId(null);
  };

  const toggleMergeSelection = (id: string) => {
    setConfirmMergeStep(false);
    setSelectedForMerge((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const selectedMergeNames = selectedForMerge
    .map((id) => tables.find((t) => t.id === id)?.name)
    .filter(Boolean) as string[];
  const defaultMergeLabel = selectedMergeNames.join(' + ');

  const handleConfirmMerge = () => {
    if (selectedForMerge.length < 2) return;
    const finalLabel = customMergeLabel.trim() || defaultMergeLabel;
    const newGroup: TableGroup = {
      id: `grupo-${Date.now()}`,
      label: finalLabel,
      tableIds: selectedForMerge,
      createdAt: Date.now(),
    };
    persistGroups([newGroup, ...groups]);
    setMergeMode(false);
    setSelectedForMerge([]);
    setCustomMergeLabel('');
    setConfirmMergeStep(false);
  };

  const handleSplitGroup = (groupId: string) => {
    persistGroups(groups.filter((g) => g.id !== groupId));
    setConfirmSplitGroupId(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="gold"
            size="sm"
            onClick={openCreateForm}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Nueva Mesa
          </Button>

          <Button
            type="button"
            variant={mergeMode ? 'primary' : 'outline'}
            size="sm"
            disabled={!mergeMode && availableToMerge.length < 2}
            onClick={() => {
              setMergeMode((prev) => !prev);
              setSelectedForMerge([]);
              setCustomMergeLabel('');
              setConfirmMergeStep(false);
              setFormOpen(false);
            }}
            leftIcon={<Link2 className="w-4 h-4" />}
            className={
              mergeMode
                ? 'bg-gold/20 border-gold text-gold'
                : 'border-gold/50 text-gold hover:bg-gold/10'
            }
          >
            {mergeMode ? 'Cancelar Unión' : 'Unir Mesas'}
          </Button>
        </div>

        <span className="text-xs text-cream/60">
          {tables.filter((t) => t.active).length} activas · {groups.length}{' '}
          {groups.length === 1 ? 'unión' : 'uniones'}
        </span>
      </div>

      {/* Add / Edit Table Form */}
      {formOpen && (
        <form
          onSubmit={handleSaveTable}
          className="bg-forest border border-gold/35 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-cream">
              {editingId ? 'Editar Mesa' : 'Agregar Nueva Mesa'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              className="p-1.5 rounded-lg text-cream/60 hover:text-cream hover:bg-forest-light cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label className="text-xs font-semibold text-cream/80 block mb-1.5">
              Nombre de la mesa / ubicación
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                setFormError(null);
              }}
              placeholder="Ej. Mesa 5, Barra 2, Terraza B"
              className="w-full px-3 py-2 rounded-xl bg-[#051c16] border border-forest-light text-cream text-sm focus:border-gold focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setActiveInput((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                activeInput
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#051c16] border-forest-light text-cream/60'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  activeInput ? 'bg-emerald-400' : 'bg-cream/40'
                }`}
              />
              {activeInput ? 'Mesa activa en POS' : 'Mesa desactivada'}
            </button>

            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={closeForm}>
                Cancelar
              </Button>
              <Button type="submit" variant="gold" size="sm">
                {editingId ? 'Guardar Cambios' : 'Crear Mesa'}
              </Button>
            </div>
          </div>

          {formError && (
            <p className="text-xs text-red-300 bg-red-500/15 border border-red-400/30 rounded-xl px-3 py-2">
              {formError}
            </p>
          )}
        </form>
      )}

      {/* Merge Mode Helper Bar */}
      {mergeMode && (
        <div className="bg-forest border border-gold/50 rounded-2xl p-4 space-y-3 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-base font-bold text-gold">
                Selecciona 2 o más mesas para unir
              </h3>
              <p className="text-xs text-cream/70">
                Toca las mesas disponibles abajo. En Tomar Orden aparecerán como una sola mesa combinada.
              </p>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-[#051c16] text-gold border border-gold/30">
              {selectedForMerge.length} seleccionadas
            </span>
          </div>

          {selectedForMerge.length >= 2 && (
            <div className="pt-2 border-t border-forest-light flex flex-col sm:flex-row sm:items-center gap-3">
              <input
                type="text"
                value={customMergeLabel}
                onChange={(e) => setCustomMergeLabel(e.target.value)}
                placeholder={defaultMergeLabel}
                className="flex-1 px-3 py-2 rounded-xl bg-[#051c16] border border-forest-light text-cream text-xs focus:border-gold focus:outline-none"
              />

              {!confirmMergeStep ? (
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  onClick={() => setConfirmMergeStep(true)}
                  leftIcon={<Link2 className="w-4 h-4" />}
                >
                  Unir ({selectedForMerge.length})
                </Button>
              ) : (
                <div className="flex items-center gap-2 bg-[#051c16] px-3 py-1.5 rounded-xl border border-gold/50">
                  <span className="text-xs text-gold font-semibold">
                    ¿Confirmar unión?
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmMergeStep(false)}
                    className="px-2.5 py-1 rounded-lg bg-forest-light text-cream/80 text-xs cursor-pointer"
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmMerge}
                    className="px-3 py-1 rounded-lg bg-gold text-forest font-bold text-xs cursor-pointer"
                  >
                    Sí, unir
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Active Merged Tables Section */}
      {groups.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs uppercase tracking-wider font-bold text-gold flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" />
            <span>Mesas Unidas ({groups.length})</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {groups.map((group) => {
              const isConfirmingSplit = confirmSplitGroupId === group.id;
              const memberTables = group.tableIds
                .map((id) => tables.find((t) => t.id === id))
                .filter(Boolean) as BaristaTable[];

              return (
                <div
                  key={group.id}
                  className="bg-forest border border-gold/40 rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-base font-bold text-cream">
                        {group.label}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-gold/20 text-gold">
                        Unida
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {memberTables.map((member) => (
                        <span
                          key={member.id}
                          className="text-[11px] px-2 py-0.5 rounded-lg bg-[#051c16] text-cream/80 border border-forest-light"
                        >
                          {member.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  {!isConfirmingSplit ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmSplitGroupId(group.id)}
                      leftIcon={<Unlink className="w-3.5 h-3.5" />}
                      className="w-full border-gold/40 text-gold hover:bg-gold/10"
                    >
                      Separar mesas
                    </Button>
                  ) : (
                    <div className="flex items-center justify-between gap-2 bg-[#051c16] p-2.5 rounded-xl border border-gold/50">
                      <span className="text-xs text-cream font-medium">
                        ¿Volver a separar?
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmSplitGroupId(null)}
                          className="px-2.5 py-1 rounded-lg bg-forest-light text-cream/80 text-xs cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSplitGroup(group.id)}
                          className="px-3 py-1 rounded-lg bg-gold text-forest font-bold text-xs cursor-pointer"
                        >
                          Separar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* All Tables Grid */}
      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-wider font-bold text-cream/70">
          Todas las Mesas ({tables.length})
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {tables.map((table) => {
            const isMerged = groupedTableIds.has(table.id);
            const isSelected = selectedForMerge.includes(table.id);
            const canSelectForMerge = mergeMode && table.active && !isMerged;
            const isConfirmingDelete = confirmDeleteId === table.id;

            return (
              <div
                key={table.id}
                onClick={
                  canSelectForMerge ? () => toggleMergeSelection(table.id) : undefined
                }
                className={`bg-forest rounded-2xl p-4 border transition-all space-y-3 ${
                  canSelectForMerge ? 'cursor-pointer' : ''
                } ${
                  isSelected
                    ? 'border-gold ring-1 ring-gold bg-forest-light/40'
                    : isConfirmingDelete
                      ? 'border-red-400/70'
                      : 'border-forest-light'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-gold shrink-0" />
                      <h3 className="font-serif text-base font-bold text-cream truncate">
                        {table.name}
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      {isMerged ? (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-gold/20 text-gold font-semibold">
                          Unida
                        </span>
                      ) : (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                            table.active
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-cream/10 text-cream/50'
                          }`}
                        >
                          {table.active ? 'Activa' : 'Inactiva'}
                        </span>
                      )}
                    </div>
                  </div>

                  {canSelectForMerge && (
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center border shrink-0 ${
                        isSelected
                          ? 'bg-gold border-gold text-forest'
                          : 'border-cream/40 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                {!mergeMode && !isConfirmingDelete && (
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-forest-light/70">
                    <button
                      type="button"
                      onClick={() => openEditForm(table)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#051c16] border border-forest-light hover:border-gold/60 text-cream text-xs font-medium cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-gold" />
                      <span>Editar</span>
                    </button>

                    <button
                      type="button"
                      disabled={isMerged}
                      onClick={() => setConfirmDeleteId(table.id)}
                      title={
                        isMerged
                          ? 'Separa la mesa antes de eliminarla'
                          : 'Eliminar mesa'
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#051c16] border border-forest-light hover:border-red-400/60 text-red-300 text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                )}

                {isConfirmingDelete && (
                  <div className="pt-2 border-t border-red-400/30 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-red-200 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-300 shrink-0" />
                      ¿Eliminar?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-forest-light text-cream/80 text-xs cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTable(table.id)}
                        className="px-2.5 py-1 rounded-lg bg-red-500/90 hover:bg-red-500 text-white font-semibold text-xs cursor-pointer"
                      >
                        Confirmar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
