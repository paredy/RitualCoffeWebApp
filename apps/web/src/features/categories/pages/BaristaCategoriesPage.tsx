import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Edit2, FolderOpen, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import {
  createCategory,
  deleteCategory,
  fetchBaristaCategories,
  toggleCategoryActive,
  updateCategory,
  type BaristaCategory,
} from '../api/categoriesApi';

const emptyForm = { name: '', slug: '', description: '', sortOrder: 0 };

export function BaristaCategoriesPage() {
  const [categories, setCategories] = useState<BaristaCategory[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<BaristaCategory | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setCategories(await fetchBaristaCategories());
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las categorías.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  function resetForm() {
    setEditing(null);
    setForm(emptyForm);
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) await updateCategory(editing.id, form);
      else await createCategory(form);
      resetForm();
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar la categoría.');
    } finally {
      setSaving(false);
    }
  }

  async function toggle(category: BaristaCategory) {
    try {
      const updated = await toggleCategoryActive(category.id);
      setCategories((current) => current.map((item) => item.id === updated.id ? updated : item));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo cambiar el estado.');
    }
  }

  async function remove(category: BaristaCategory) {
    if (!window.confirm(`¿Eliminar la categoría “${category.name}”?`)) return;
    try {
      await deleteCategory(category.id);
      setCategories((current) => current.filter((item) => item.id !== category.id));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo eliminar la categoría.');
    }
  }

  function startEdit(category: BaristaCategory) {
    setEditing(category);
    setForm({ name: category.name, slug: category.slug, description: category.description, sortOrder: category.sortOrder });
    setError(null);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gold">Catálogo</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-cream">Categorías del menú</h1>
          <p className="mt-2 text-sm text-cream/65">Administra las categorías y su visibilidad en la carta pública.</p>
        </div>
        <button type="button" onClick={() => void reload()} className="inline-flex items-center gap-2 self-start rounded-xl border border-forest-light px-4 py-2 text-sm text-cream hover:border-gold/60">
          <RefreshCw className="h-4 w-4" /> Actualizar
        </button>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-950/30 p-3 text-sm text-red-200">{error}</p>}

      <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-forest-light bg-forest/60 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs text-cream/75">Nombre
          <input required minLength={2} maxLength={80} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-lg border border-forest-light bg-[#051c16] px-3 py-2 text-sm text-cream outline-none focus:border-gold" />
        </label>
        <label className="text-xs text-cream/75">Slug (URL)
          <input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase() })} placeholder="bebidas-calientes" className="mt-1 w-full rounded-lg border border-forest-light bg-[#051c16] px-3 py-2 text-sm text-cream outline-none focus:border-gold" />
        </label>
        <label className="text-xs text-cream/75 lg:col-span-2">Descripción
          <input maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 w-full rounded-lg border border-forest-light bg-[#051c16] px-3 py-2 text-sm text-cream outline-none focus:border-gold" />
        </label>
        <label className="text-xs text-cream/75">Orden
          <input type="number" min={0} value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-forest-light bg-[#051c16] px-3 py-2 text-sm text-cream outline-none focus:border-gold" />
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
          <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-forest disabled:opacity-60"><Plus className="h-4 w-4" />{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear categoría'}</button>
          {editing && <button type="button" onClick={resetForm} className="inline-flex items-center gap-2 rounded-xl border border-forest-light px-4 py-2 text-sm text-cream"><X className="h-4 w-4" />Cancelar</button>}
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-forest-light bg-forest/50">
        <div className="flex items-center gap-2 border-b border-forest-light px-4 py-3 text-sm font-semibold text-gold"><FolderOpen className="h-4 w-4" />Categorías registradas ({categories.length})</div>
        {loading ? <p className="p-6 text-sm text-cream/60">Cargando categorías…</p> : categories.length === 0 ? <p className="p-6 text-sm text-cream/60">No hay categorías registradas.</p> : (
          <ul className="divide-y divide-forest-light/70">
            {categories.map((category) => (
              <li key={category.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-cream">{category.name}</span><code className="text-xs text-cream/50">{category.slug}</code><span className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${category.isActive ? 'bg-emerald-900/60 text-emerald-200' : 'bg-cream/10 text-cream/50'}`}>{category.isActive ? 'Activa' : 'Inactiva'}</span></div>
                  {category.description && <p className="mt-1 text-xs text-cream/60">{category.description}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => void toggle(category)} className="rounded-lg border border-forest-light px-3 py-2 text-xs text-cream hover:border-gold/60">{category.isActive ? 'Desactivar' : 'Activar'}</button>
                  <button type="button" onClick={() => startEdit(category)} aria-label={`Editar ${category.name}`} className="rounded-lg border border-forest-light p-2 text-cream hover:border-gold/60"><Edit2 className="h-4 w-4" /></button>
                  <button type="button" onClick={() => void remove(category)} aria-label={`Eliminar ${category.name}`} className="rounded-lg border border-forest-light p-2 text-red-200 hover:border-red-400/60"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="flex items-center gap-2 text-xs text-cream/45"><Check className="h-3.5 w-3.5" />Las categorías vinculadas a productos no se pueden eliminar; puedes desactivarlas.</p>
    </div>
  );
}
