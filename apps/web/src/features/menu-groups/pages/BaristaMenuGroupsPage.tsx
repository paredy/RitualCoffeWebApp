import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Edit2, Info, Layers, RefreshCw, Save, X } from 'lucide-react';
import {
  fetchBaristaMenuGroups,
  updateMenuGroup,
  type BaristaMenuGroup,
  type MenuGroupInput,
} from '../api/menuGroupsApi';

const inputClass =
  'mt-1 w-full rounded-lg border border-forest-light bg-[#051c16] px-3 py-2 text-sm text-cream outline-none focus:border-gold';

export function BaristaMenuGroupsPage() {
  const [groups, setGroups] = useState<BaristaMenuGroup[]>([]);
  const [editing, setEditing] = useState<BaristaMenuGroup | null>(null);
  const [form, setForm] = useState<MenuGroupInput>({ name: '', description: '', sortOrder: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setGroups(await fetchBaristaMenuGroups());
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los grupos del menú.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  function startEdit(group: BaristaMenuGroup) {
    setEditing(group);
    setForm({ name: group.name, description: group.description, sortOrder: group.sortOrder });
    setError(null);
    setNotice(null);
  }

  function cancelEdit() {
    setEditing(null);
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await updateMenuGroup(editing.id, {
        name: form.name.trim(),
        description: form.description.trim(),
        sortOrder: form.sortOrder,
      });
      setNotice(`Se guardó el grupo “${form.name.trim()}”.`);
      setEditing(null);
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el grupo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gold">Catálogo</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-cream">Grupos del menú</h1>
          <p className="mt-2 text-sm text-cream/65">
            Edita el nombre, la descripción y la posición de las secciones de la carta pública.
          </p>
        </div>
        <button type="button" onClick={() => void reload()} className="inline-flex items-center gap-2 self-start rounded-xl border border-forest-light px-4 py-2 text-sm text-cream hover:border-gold/60">
          <RefreshCw className="h-4 w-4" /> Actualizar
        </button>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-950/30 p-3 text-sm text-red-200">{error}</p>}
      {notice && !error && <p role="status" className="rounded-xl border border-emerald-400/40 bg-emerald-950/30 p-3 text-sm text-emerald-200">{notice}</p>}

      {editing && (
        <form onSubmit={submit} aria-label={`Editar ${editing.name}`} className="grid gap-3 rounded-2xl border border-gold/40 bg-forest/60 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <p className="text-xs uppercase tracking-wider text-gold sm:col-span-2 lg:col-span-5">
            Editando: <span className="font-semibold normal-case tracking-normal text-cream">{editing.name}</span>
          </p>
          <label className="text-xs text-cream/75 lg:col-span-2">Nombre visible
            <input required minLength={2} maxLength={80} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} />
          </label>
          <label className="text-xs text-cream/75 lg:col-span-2">Descripción
            <input maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Opcional: se muestra debajo del título en la carta" className={inputClass} />
          </label>
          <label className="text-xs text-cream/75">Orden
            <input type="number" required min={0} max={100000} step={1} value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) })} className={inputClass} />
          </label>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
            <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-forest disabled:opacity-60">
              <Save className="h-4 w-4" />{saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
            <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-2 rounded-xl border border-forest-light px-4 py-2 text-sm text-cream">
              <X className="h-4 w-4" />Cancelar
            </button>
          </div>
        </form>
      )}

      <section className="overflow-hidden rounded-2xl border border-forest-light bg-forest/50">
        <div className="flex items-center gap-2 border-b border-forest-light px-4 py-3 text-sm font-semibold text-gold">
          <Layers className="h-4 w-4" />Grupos en el orden de la carta ({groups.length})
        </div>
        {loading ? <p className="p-6 text-sm text-cream/60">Cargando grupos…</p> : groups.length === 0 ? <p className="p-6 text-sm text-cream/60">No hay grupos registrados.</p> : (
          <ol className="divide-y divide-forest-light/70">
            {groups.map((group, index) => (
              <li key={group.id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${editing?.id === group.id ? 'bg-gold/5' : ''}`}>
                <div className="flex min-w-0 gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold/40 text-xs font-semibold text-gold">{index + 1}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-cream">{group.name}</span>
                      <code className="text-xs text-cream/50">{group.id}</code>
                      <span className="rounded-full bg-cream/10 px-2 py-0.5 text-[10px] uppercase text-cream/60">Orden {group.sortOrder}</span>
                      <span className="rounded-full bg-emerald-900/60 px-2 py-0.5 text-[10px] uppercase text-emerald-200">
                        {group.productCount} {group.productCount === 1 ? 'producto' : 'productos'}
                      </span>
                    </div>
                    {group.description
                      ? <p className="mt-1 text-xs text-cream/60">{group.description}</p>
                      : <p className="mt-1 text-xs italic text-cream/35">Sin descripción</p>}
                  </div>
                </div>
                <button type="button" onClick={() => startEdit(group)} aria-label={`Editar ${group.name}`} className="shrink-0 self-start rounded-lg border border-forest-light p-2 text-cream hover:border-gold/60 sm:self-center">
                  <Edit2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
      <p className="flex items-start gap-2 text-xs text-cream/45">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Los grupos son fijos: no se crean ni se eliminan. Cambiar el nombre no altera qué productos pertenecen a cada grupo; eso se asigna en cada producto.
      </p>
    </div>
  );
}
