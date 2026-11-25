"use client";

import { ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { AdminShell, inputClass, inputStyle, labelClass } from "../AdminShell";
import { adminFetch } from "../adminApi";

interface Book {
  id: string;
  name: string;
  url: string;
  chapterCount: number;
  courseCount: number;
}

interface Chapter {
  id: string;
  name: string;
  startPage: number;
  endPage: number;
  order: number;
  processCount: number;
}

interface BookDetail {
  id: string;
  name: string;
  url: string;
  chapters: Chapter[];
  courses: { id: string; label: string }[];
}

const EMPTY_BOOK = { name: "", url: "" };
const EMPTY_CHAPTER = { name: "", startPage: "", endPage: "", order: "" };

// Libros para las lecturas (versión mínima de la biblioteca, RF-LEC-01/02):
// cada libro es un enlace con sus capítulos.
export default function BooksClient() {
  const { toast } = useToast();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookForm, setBookForm] = useState(EMPTY_BOOK);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [showBookForm, setShowBookForm] = useState(false);
  const [selected, setSelected] = useState<BookDetail | null>(null);
  const [chapterForm, setChapterForm] = useState(EMPTY_CHAPTER);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { ok, data } = await adminFetch<{ materials: Book[] }>(
      "/api/admin/materials",
    );
    if (ok) setBooks(data.materials);
    else toast(data.error || "Error al cargar libros", "error");
    setLoading(false);
  }, [toast]);

  const loadDetail = useCallback(
    async (id: string) => {
      const { ok, data } = await adminFetch<{ material: BookDetail }>(
        `/api/admin/materials/${id}`,
      );
      if (ok) setSelected(data.material);
      else toast(data.error || "Error al cargar el libro", "error");
    },
    [toast],
  );

  useEffect(() => {
    load();
  }, [load]);

  const saveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { ok, data } = await adminFetch(
      editingBookId
        ? `/api/admin/materials/${editingBookId}`
        : "/api/admin/materials",
      {
        method: editingBookId ? "PUT" : "POST",
        body: JSON.stringify(bookForm),
      },
    );
    setSaving(false);
    if (!ok) {
      toast(data.error || "Error al guardar el libro", "error");
      return;
    }
    toast(editingBookId ? "Libro actualizado" : "Libro creado", "success");
    setShowBookForm(false);
    load();
    if (selected && editingBookId === selected.id) loadDetail(selected.id);
  };

  const deleteBook = async (b: Book) => {
    if (!window.confirm(`¿Eliminar el libro «${b.name}» y sus capítulos?`)) {
      return;
    }
    const { ok, data } = await adminFetch(`/api/admin/materials/${b.id}`, {
      method: "DELETE",
    });
    if (!ok) {
      toast(data.error || "Error al eliminar", "error");
      return;
    }
    toast("Libro eliminado", "success");
    if (selected?.id === b.id) setSelected(null);
    load();
  };

  const saveChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    const base = `/api/admin/materials/${selected.id}/chapters`;
    const { ok, data } = await adminFetch(
      editingChapterId ? `${base}/${editingChapterId}` : base,
      {
        method: editingChapterId ? "PUT" : "POST",
        body: JSON.stringify(chapterForm),
      },
    );
    setSaving(false);
    if (!ok) {
      toast(data.error || "Error al guardar el capítulo", "error");
      return;
    }
    toast(
      editingChapterId ? "Capítulo actualizado" : "Capítulo agregado",
      "success",
    );
    setChapterForm(EMPTY_CHAPTER);
    setEditingChapterId(null);
    loadDetail(selected.id);
    load();
  };

  const deleteChapter = async (c: Chapter) => {
    if (!selected || !window.confirm(`¿Eliminar el capítulo «${c.name}»?`)) {
      return;
    }
    const { ok, data } = await adminFetch(
      `/api/admin/materials/${selected.id}/chapters/${c.id}`,
      { method: "DELETE" },
    );
    if (!ok) {
      toast(data.error || "Error al eliminar", "error");
      return;
    }
    toast("Capítulo eliminado", "success");
    loadDetail(selected.id);
    load();
  };

  return (
    <AdminShell title="Libros">
      <section className="card p-5 mb-6" aria-labelledby="books-heading">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <h2
            id="books-heading"
            className="text-lg font-semibold"
            style={{ color: "var(--color-text-dark)" }}
          >
            Libros de lectura
          </h2>
          <button
            type="button"
            className="btn btn-primary text-sm"
            onClick={() => {
              setBookForm(EMPTY_BOOK);
              setEditingBookId(null);
              setShowBookForm(true);
            }}
          >
            <Plus className="w-4 h-4" /> Nuevo libro
          </button>
        </div>

        {showBookForm && (
          <form
            onSubmit={saveBook}
            className="mb-4 p-4 border rounded-lg grid gap-3 sm:grid-cols-2"
            style={{
              borderColor: "var(--color-accent)",
              background: "var(--color-accent-soft)",
            }}
          >
            <div>
              <label htmlFor="book-name" className={labelClass}>
                Nombre
              </label>
              <input
                id="book-name"
                required
                className={inputClass}
                style={inputStyle}
                value={bookForm.name}
                onChange={(e) =>
                  setBookForm({ ...bookForm, name: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="book-url" className={labelClass}>
                Enlace al libro
              </label>
              <input
                id="book-url"
                required
                className={inputClass}
                style={inputStyle}
                placeholder="https://..."
                value={bookForm.url}
                onChange={(e) =>
                  setBookForm({ ...bookForm, url: e.target.value })
                }
              />
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="btn btn-primary text-sm disabled:opacity-50"
              >
                {saving
                  ? "Guardando..."
                  : editingBookId
                    ? "Guardar"
                    : "Crear libro"}
              </button>
              <button
                type="button"
                className="btn btn-ghost text-sm"
                onClick={() => setShowBookForm(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
            Cargando...
          </p>
        ) : books.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
            Aún no hay libros. Crea uno y agrega sus capítulos.
          </p>
        ) : (
          <ul
            className="divide-y"
            style={{ borderColor: "var(--color-border)" }}
          >
            {books.map((b) => (
              <li
                key={b.id}
                className="py-3 flex items-center justify-between gap-3 flex-wrap"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    className="text-sm font-medium hover:underline text-left"
                    style={{ color: "var(--color-text-dark)" }}
                    onClick={() => loadDetail(b.id)}
                  >
                    {b.name}
                  </button>
                  <p
                    className="text-xs"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    {b.chapterCount} capítulos · usado en {b.courseCount}{" "}
                    curso(s)
                  </p>
                </div>
                <div className="flex gap-2">
                  <a
                    href={b.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost text-xs"
                    aria-label={`Abrir el libro ${b.name}`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    className="btn btn-ghost text-xs"
                    onClick={() => loadDetail(b.id)}
                  >
                    Capítulos
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost text-xs"
                    aria-label={`Editar el libro ${b.name}`}
                    onClick={() => {
                      setBookForm({ name: b.name, url: b.url });
                      setEditingBookId(b.id);
                      setShowBookForm(true);
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost text-xs"
                    aria-label={`Eliminar el libro ${b.name}`}
                    onClick={() => deleteBook(b)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selected && (
        <section className="card p-5 mb-6" aria-labelledby="chapters-heading">
          <div className="flex items-center justify-between gap-3 mb-1">
            <h2
              id="chapters-heading"
              className="text-lg font-semibold"
              style={{ color: "var(--color-text-dark)" }}
            >
              Capítulos de «{selected.name}»
            </h2>
            <button
              type="button"
              className="btn btn-ghost text-xs"
              aria-label="Cerrar capítulos"
              onClick={() => setSelected(null)}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p
            className="text-xs mb-4"
            style={{ color: "var(--color-text-muted)" }}
          >
            Los capítulos se reutilizan en todos los cursos que usan este libro
            {selected.courses.length > 0 &&
              `: ${selected.courses.map((c) => c.label).join(", ")}`}
            . Un capítulo con sorteos no se puede eliminar.
          </p>

          <form
            onSubmit={saveChapter}
            className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] items-end"
          >
            <div>
              <label htmlFor="ch-name" className={labelClass}>
                Nombre del capítulo
              </label>
              <input
                id="ch-name"
                required
                className={inputClass}
                style={inputStyle}
                value={chapterForm.name}
                onChange={(e) =>
                  setChapterForm({ ...chapterForm, name: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="ch-start" className={labelClass}>
                Pág. inicial
              </label>
              <input
                id="ch-start"
                required
                type="number"
                min={1}
                className={inputClass}
                style={inputStyle}
                value={chapterForm.startPage}
                onChange={(e) =>
                  setChapterForm({ ...chapterForm, startPage: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="ch-end" className={labelClass}>
                Pág. final
              </label>
              <input
                id="ch-end"
                required
                type="number"
                min={1}
                className={inputClass}
                style={inputStyle}
                value={chapterForm.endPage}
                onChange={(e) =>
                  setChapterForm({ ...chapterForm, endPage: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="ch-order" className={labelClass}>
                Orden
              </label>
              <input
                id="ch-order"
                type="number"
                min={1}
                className={inputClass}
                style={inputStyle}
                value={chapterForm.order}
                onChange={(e) =>
                  setChapterForm({ ...chapterForm, order: e.target.value })
                }
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="btn btn-primary text-sm disabled:opacity-50"
              >
                {editingChapterId ? "Guardar" : "Agregar"}
              </button>
              {editingChapterId && (
                <button
                  type="button"
                  className="btn btn-ghost text-sm"
                  onClick={() => {
                    setEditingChapterId(null);
                    setChapterForm(EMPTY_CHAPTER);
                  }}
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          {selected.chapters.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
              Este libro aún no tiene capítulos.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr
                    className="text-left"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    <th className="py-2 pr-3">Capítulo</th>
                    <th className="py-2 pr-3">Páginas</th>
                    <th className="py-2 pr-3">Sorteos</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {selected.chapters.map((c) => (
                    <tr
                      key={c.id}
                      className="border-t"
                      style={{
                        borderColor: "var(--color-border)",
                        color: "var(--color-text-dark)",
                      }}
                    >
                      <td className="py-2 pr-3">{c.name}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {c.startPage}–{c.endPage}
                      </td>
                      <td className="py-2 pr-3">{c.processCount}</td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          className="btn btn-ghost text-xs"
                          aria-label={`Editar ${c.name}`}
                          onClick={() => {
                            setEditingChapterId(c.id);
                            setChapterForm({
                              name: c.name,
                              startPage: String(c.startPage),
                              endPage: String(c.endPage),
                              order: c.order ? String(c.order) : "",
                            });
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost text-xs"
                          aria-label={`Eliminar ${c.name}`}
                          onClick={() => deleteChapter(c)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </AdminShell>
  );
}
