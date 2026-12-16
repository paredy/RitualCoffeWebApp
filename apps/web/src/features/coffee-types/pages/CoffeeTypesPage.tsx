import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Coffee, Plus, Search, RefreshCw } from "lucide-react";
import { Button } from "../../../shared/ui/Button";
import { CoffeeTypeEditor } from "../components/CoffeeTypeEditor";
import { CoffeeTypeDialog } from "../components/CoffeeTypeDialog";
import {
  listCoffeeTypes,
  createCoffeeType,
  updateCoffeeType,
  publishCoffeeType,
  deleteCoffeeType,
} from "../api/coffeeTypesAdminApi";
import type { CoffeeType, CoffeeTypeInput } from "../types/coffeeType";

type ListState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: CoffeeType[] };
const order = (items: CoffeeType[]) =>
  [...items].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
  );

export function CoffeeTypesPage() {
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [editor, setEditor] = useState<CoffeeType | "new" | null>(null);
  const [deleting, setDeleting] = useState<CoffeeType | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void listCoffeeTypes(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: "ready", data });
      },
      (reason: unknown) => {
        if (!controller.signal.aborted)
          setState({
            status: "error",
            message:
              reason instanceof Error
                ? reason.message
                : "No se pudo cargar el listado.",
          });
      },
    );
    return () => controller.abort();
  }, [revision]);

  function reload() {
    if (busy) return;
    setState({ status: "loading" });
    setError(null);
    setNotice(null);
    setRevision((value) => value + 1);
  }
  function replaceRecord(record: CoffeeType) {
    setState((current) =>
      current.status === "ready"
        ? {
            status: "ready",
            data: order([
              ...current.data.filter((item) => item.id !== record.id),
              record,
            ]),
          }
        : current,
    );
  }
  async function save(input: CoffeeTypeInput) {
    if (!editor || busy) return;
    setBusy("save");
    setError(null);
    setNotice(null);
    try {
      const saved =
        editor === "new"
          ? await createCoffeeType(input)
          : await updateCoffeeType(editor.id, input);
      replaceRecord(saved);
      setEditor(null);
      setNotice("Tipo de café guardado correctamente.");
    } finally {
      setBusy(null);
    }
  }
  async function toggle(item: CoffeeType) {
    if (busy) return;
    setBusy(item.id);
    setError(null);
    setNotice(null);
    try {
      const saved = await publishCoffeeType(item.id, !item.isPublished);
      replaceRecord(saved);
      setNotice(
        saved.isPublished
          ? "Tipo de café publicado."
          : "Tipo de café retirado de la vista pública.",
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo cambiar la publicación.",
      );
    } finally {
      setBusy(null);
    }
  }
  async function confirmDelete() {
    if (!deleting || busy) return;
    setBusy("delete");
    setDeleteError(null);
    setError(null);
    setNotice(null);
    try {
      await deleteCoffeeType(deleting.id);
      setState((current) =>
        current.status === "ready"
          ? {
              status: "ready",
              data: current.data.filter((item) => item.id !== deleting.id),
            }
          : current,
      );
      setDeleting(null);
      setNotice("Tipo de café eliminado correctamente.");
    } catch (reason) {
      setDeleteError(
        reason instanceof Error
          ? reason.message
          : "No se pudo eliminar el registro.",
      );
    } finally {
      setBusy(null);
    }
  }

  const query = search.trim().toLocaleLowerCase();
  const visible =
    state.status === "ready"
      ? state.data.filter(
          (item) =>
            (filter === "all" ||
              item.isPublished === (filter === "published")) &&
            [item.name, item.slug, item.origin, item.scientificName].some(
              (text) => text?.toLocaleLowerCase().includes(query),
            ),
        )
      : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold">Tipos de café</h1>
          <p className="text-sm text-cream/75 mt-1">
            Gestiona especies y variedades. Solo los publicados aparecen en
            Nuestro Café.
          </p>
          <Link
            to="/nuestro-cafe"
            className="inline-block mt-2 text-sm text-gold underline"
          >
            Ver página pública
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="gold"
            disabled={!!busy || state.status !== "ready"}
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setEditor("new")}
          >
            Nuevo tipo
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={!!busy || state.status === "loading"}
            onClick={reload}
            className="text-cream! hover:text-cream!"
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Actualizar
          </Button>
        </div>
      </div>
      {notice && (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-sm"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-400/50 bg-red-950/30 p-3 text-sm"
        >
          {error}
        </p>
      )}
      {state.status === "loading" && (
        <p role="status" className="py-10 text-center text-cream/75">
          Cargando tipos de café...
        </p>
      )}
      {state.status === "error" && (
        <div className="rounded-2xl bg-forest p-6 space-y-4">
          <p role="alert">{state.message}</p>
          <Button type="button" variant="gold" onClick={reload}>
            Reintentar
          </Button>
        </div>
      )}
      {state.status === "ready" && (
        <>
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex-1 text-sm">
              <span className="flex items-center gap-2 mb-1">
                <Search className="w-4 h-4" /> Buscar
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nombre, slug u origen"
                className="w-full bg-forest rounded-xl border border-forest-light px-3 py-2 text-cream"
              />
            </label>
            <label className="text-sm">
              Publicación
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="block w-full mt-1 bg-forest rounded-xl border border-forest-light px-3 py-2 text-cream"
              >
                <option value="all">Todos</option>
                <option value="published">Publicados</option>
                <option value="draft">Inactivos / borradores</option>
              </select>
            </label>
          </div>
          {visible.length === 0 ? (
            <p role="status" className="py-10 text-center text-cream/75">
              {state.data.length === 0
                ? "Todavía no hay tipos de café. Crea el primero."
                : "No hay resultados para esta búsqueda."}
            </p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visible.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-forest-light bg-forest p-5 space-y-4 min-w-0"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-serif text-xl font-bold break-words flex items-start gap-2">
                        <Coffee className="w-5 h-5 text-gold shrink-0 mt-1" />
                        {item.name}
                      </h2>
                      <p className="text-xs text-cream/65 break-all mt-1">
                        {item.slug} ·{" "}
                        {item.classification === "species"
                          ? "Especie"
                          : "Variedad"}{" "}
                        · Orden {item.sortOrder}
                      </p>
                    </div>
                    <span
                      className={`text-xs rounded-full px-2 py-1 shrink-0 ${item.isPublished ? "bg-emerald-950 text-emerald-200" : "bg-gold/15 text-gold"}`}
                    >
                      {item.isPublished ? "Publicado" : "Inactivo"}
                    </span>
                  </div>
                  {item.scientificName && (
                    <p className="text-sm italic text-cream/75 break-words">
                      {item.scientificName}
                    </p>
                  )}
                  {item.origin && (
                    <p className="text-sm text-cream/75 break-words">
                      Origen: {item.origin}
                    </p>
                  )}
                  <p className="text-sm text-cream/80 line-clamp-3 break-words">
                    {item.description}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="gold"
                      size="sm"
                      disabled={!!busy}
                      onClick={() => setEditor(item)}
                    >
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!!busy}
                      onClick={() => void toggle(item)}
                      className="text-cream! hover:text-cream!"
                    >
                      {busy === item.id
                        ? "Guardando..."
                        : item.isPublished
                          ? "Inactivar"
                          : "Publicar"}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={!!busy}
                      onClick={() => {
                        setDeleteError(null);
                        setDeleting(item);
                      }}
                    >
                      Eliminar
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {editor && (
        <CoffeeTypeEditor
          key={editor === "new" ? "new" : editor.id}
          coffee={editor === "new" ? null : editor}
          busy={busy === "save"}
          onClose={() => {
            if (!busy) setEditor(null);
          }}
          onSave={save}
        />
      )}
      {deleting && (
        <CoffeeTypeDialog
          title="Eliminar tipo de café"
          busy={busy === "delete"}
          onClose={() => {
            if (!busy) setDeleting(null);
          }}
        >
          <p className="text-sm break-words">
            Vas a eliminar «{deleting.name}». Esta acción es definitiva. Puedes
            inactivarlo si solo quieres retirarlo de la página pública.
          </p>
          {deleteError && (
            <p role="alert" className="mt-3 text-red-800">
              {deleteError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3 mt-5">
            <Button
              type="button"
              variant="outline"
              disabled={!!busy}
              onClick={() => setDeleting(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              isLoading={busy === "delete"}
              onClick={() => void confirmDelete()}
            >
              Eliminar definitivamente
            </Button>
          </div>
        </CoffeeTypeDialog>
      )}
    </div>
  );
}
