import { useId, useState, type FormEvent } from "react";
import { Button } from "../../../shared/ui/Button";
import { CoffeeTypeDialog } from "./CoffeeTypeDialog";
import type { CoffeeType, CoffeeTypeInput } from "../types/coffeeType";

const inputClass =
  "mt-1 w-full rounded-xl border border-forest/25 bg-white px-3 py-2 text-sm text-forest focus:outline-2 focus:outline-gold";

export function CoffeeTypeEditor({
  coffee,
  busy,
  onClose,
  onSave,
}: {
  coffee: CoffeeType | null;
  busy: boolean;
  onClose: () => void;
  onSave: (input: CoffeeTypeInput) => Promise<void>;
}) {
  const prefix = useId();
  const [form, setForm] = useState(() => ({
    name: coffee?.name ?? "",
    slug: coffee?.slug ?? "",
    classification: coffee?.classification ?? "variety",
    description: coffee?.description ?? "",
    scientificName: coffee?.scientificName ?? "",
    origin: coffee?.origin ?? "",
    imageUrl: coffee?.imageUrl ?? "",
    notes: coffee?.flavorNotes.join("\n") ?? "",
    sortOrder: String(coffee?.sortOrder ?? 0),
    isPublished: coffee?.isPublished ?? false,
  }));
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const sortOrder = Number(form.sortOrder);
    if (
      !form.sortOrder.trim() ||
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0
    ) {
      setError("El orden debe ser un entero no negativo.");
      return;
    }
    try {
      await onSave({
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        classification: form.classification,
        description: form.description.trim(),
        scientificName: form.scientificName.trim() || null,
        origin: form.origin.trim() || null,
        imageUrl: form.imageUrl.trim() || null,
        flavorNotes: form.notes
          .split(/\r?\n/)
          .map((note) => note.trim())
          .filter(Boolean),
        isPublished: form.isPublished,
        sortOrder,
      });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo guardar el tipo de café.",
      );
    }
  }

  return (
    <CoffeeTypeDialog
      title={coffee ? "Editar tipo de café" : "Nuevo tipo de café"}
      busy={busy}
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-sage">
          Los campos con * son obligatorios. La imagen se indica por URL o ruta.
        </p>
        {error && (
          <p
            id={`${prefix}-error`}
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-800"
          >
            {error}
          </p>
        )}
        <fieldset
          disabled={busy}
          className="space-y-4"
          aria-describedby={error ? `${prefix}-error` : undefined}
        >
          <label className="block text-sm font-medium">
            Nombre *
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
            />
          </label>
          <div>
            <label className="block text-sm font-medium">
              Slug *
              <input
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Letras minúsculas sin tildes, números y guiones entre palabras"
                value={form.slug}
                onChange={(e) =>
                  setForm({ ...form, slug: e.target.value.toLowerCase() })
                }
                className={inputClass}
              />
            </label>
            <button
              type="button"
              className="text-xs underline mt-1"
              onClick={() =>
                setForm({
                  ...form,
                  slug: form.name
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .toLowerCase()
                    .trim()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-+|-+$/g, ""),
                })
              }
            >
              Generar desde el nombre
            </button>
          </div>
          <label className="block text-sm font-medium">
            Clasificación *
            <select
              value={form.classification}
              onChange={(e) =>
                setForm({
                  ...form,
                  classification: e.target
                    .value as CoffeeType["classification"],
                })
              }
              className={inputClass}
            >
              <option value="variety">Variedad</option>
              <option value="species">Especie</option>
            </select>
          </label>
          <label className="block text-sm font-medium">
            Descripción *
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Nombre científico
            <input
              value={form.scientificName}
              onChange={(e) =>
                setForm({ ...form, scientificName: e.target.value })
              }
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Origen
            <input
              value={form.origin}
              onChange={(e) => setForm({ ...form, origin: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Notas de sabor (una por línea)
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Imagen: URL o ruta
            <input
              type="text"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Orden
            <input
              type="number"
              required
              min={0}
              step={1}
              max={Number.MAX_SAFE_INTEGER}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="flex gap-2 items-center text-sm font-medium">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) =>
                setForm({ ...form, isPublished: e.target.checked })
              }
            />{" "}
            Publicado en Nuestro Café
          </label>
        </fieldset>
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button type="submit" variant="gold" isLoading={busy}>
            Guardar
          </Button>
        </div>
      </form>
    </CoffeeTypeDialog>
  );
}
