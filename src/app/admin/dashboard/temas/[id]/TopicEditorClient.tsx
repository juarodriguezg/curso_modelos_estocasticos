"use client";

import { ExternalLink, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import HelpTip from "@/components/ui/HelpTip";
import {
  AdminShell,
  type Crumb,
  EmptyState,
  inputClass,
  inputStyle,
  labelClass,
} from "../../AdminShell";
import { adminFetch } from "../../adminApi";

type BlockType = "TEXT" | "VIDEO" | "MATERIAL";

interface ContentItem {
  key: number;
  type: BlockType;
  content: string;
}

interface LinkItem {
  key: number;
  title: string;
  url: string;
}

interface TopicData {
  title: string;
  slug: string;
  subject: { id: string; code: string; name: string } | null;
  contents?: { type: BlockType; content: string }[];
  links?: { title: string; url: string }[];
}

const BLOCKS: Record<
  BlockType,
  { label: string; add: string; placeholder: string; color: string }
> = {
  TEXT: {
    label: "Texto",
    add: "Texto",
    placeholder:
      "Resumen o texto explicativo. Admite HTML básico y LaTeX: $formula$ en línea o $$formula$$ en bloque.",
    color: "#3b82f6",
  },
  VIDEO: {
    label: "Video",
    add: "Video",
    placeholder: "URL de YouTube embed (https://www.youtube.com/embed/...)",
    color: "#ef4444",
  },
  MATERIAL: {
    label: "Material",
    add: "PDF / material",
    placeholder: "URL del PDF o archivo (ej. /documents/archivo.pdf)",
    color: "#22c55e",
  },
};

let nextKey = 1;

// Editor del contenido de un tema (bloques y enlaces). Antes vivía en
// /perfil/tema/[id]; ahora está dentro del panel, con su estilo y tema oscuro.
export default function TopicEditorClient({ id }: { id: string }) {
  const { toast } = useToast();
  const [topic, setTopic] = useState<TopicData | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [title, setTitle] = useState("");
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [links, setLinks] = useState<LinkItem[]>([]);

  useEffect(() => {
    adminFetch<{ topic: TopicData }>(`/api/admin/topics/${id}`).then(
      ({ ok, data }) => {
        if (!ok) {
          setError(data.error || "No se pudo cargar el tema");
          return;
        }
        setTopic(data.topic);
        setTitle(data.topic.title);
        setContents(
          (data.topic.contents ?? []).map((c) => ({
            key: nextKey++,
            type: c.type,
            content: c.content,
          })),
        );
        setLinks(
          (data.topic.links ?? []).map((l) => ({
            key: nextKey++,
            title: l.title,
            url: l.url,
          })),
        );
      },
    );
  }, [id]);

  // Avisar si se intenta salir con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const edit = <T,>(setter: (v: T) => void) => {
    return (v: T) => {
      setter(v);
      setDirty(true);
    };
  };
  const changeContents = edit(setContents);
  const changeLinks = edit(setLinks);

  const save = async () => {
    setSaving(true);
    const { ok, data } = await adminFetch(`/api/admin/topics/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        title,
        contents: contents.map(({ type, content }) => ({ type, content })),
        links: links.map(({ title, url }) => ({ title, url })),
      }),
    });
    setSaving(false);
    if (ok) {
      toast("Cambios guardados", "success");
      setDirty(false);
    } else toast(data.error || "Error guardando los cambios", "error");
  };

  const crumbs: Crumb[] = topic?.subject
    ? [
        { label: "Asignaturas", href: "/admin/dashboard" },
        {
          label: topic.subject.code,
          href: `/admin/dashboard/subjects/${topic.subject.id}`,
        },
      ]
    : [{ label: "Temas", href: "/admin/dashboard/temas" }];

  if (!topic) {
    return (
      <AdminShell title="Contenido del tema" breadcrumbs={crumbs}>
        <EmptyState>{error || "Cargando..."}</EmptyState>
      </AdminShell>
    );
  }

  const move = <T,>(list: T[], i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return list;
    const copy = [...list];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  };

  return (
    <AdminShell
      breadcrumbs={[...crumbs, { label: topic.title }]}
      title={title || topic.title}
      subtitle={`${topic.subject ? `${topic.subject.name} (${topic.subject.code})` : "Sin asignatura"} · /temas/${topic.slug}`}
      actions={
        <>
          <Link
            href={`/temas/${topic.slug}`}
            target="_blank"
            className="btn btn-ghost text-sm"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" /> Ver como
            estudiante
          </Link>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="btn btn-primary text-sm disabled:opacity-50"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? "Guardando..." : dirty ? "Guardar cambios" : "Guardado"}
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <section className="card p-5">
          <label htmlFor="topic-title" className={labelClass}>
            Título del tema
          </label>
          <input
            id="topic-title"
            value={title}
            onChange={(e) => edit(setTitle)(e.target.value)}
            className={inputClass}
            style={inputStyle}
          />
          <p
            className="text-xs mt-2"
            style={{ color: "var(--color-text-muted)" }}
          >
            Los estudiantes lo ven en /temas/{topic.slug}. La ruta no cambia al
            cambiar el título.
          </p>
        </section>

        <section className="card p-5" aria-labelledby="blocks-heading">
          <div className="flex justify-between items-center gap-3 flex-wrap mb-4">
            <h2
              id="blocks-heading"
              className="text-lg font-semibold"
              style={{ color: "var(--color-text-dark)" }}
            >
              <span className="inline-flex items-center gap-1.5">
                Bloques de contenido <HelpTip id="bloquesContenido" />
              </span>
            </h2>
            <div className="flex gap-2 flex-wrap">
              {(Object.keys(BLOCKS) as BlockType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() =>
                    changeContents([
                      ...contents,
                      { key: nextKey++, type: t, content: "" },
                    ])
                  }
                  className="btn btn-ghost text-xs"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {BLOCKS[t].add}
                </button>
              ))}
            </div>
          </div>

          {contents.length === 0 ? (
            <EmptyState>
              Sin bloques. Añade uno con los botones de arriba.
            </EmptyState>
          ) : (
            <ol className="space-y-3">
              {contents.map((item, i) => (
                <li
                  key={item.key}
                  className="p-3 rounded-lg border"
                  style={{
                    borderColor: "var(--color-border)",
                    background: "var(--color-background)",
                  }}
                >
                  <div className="flex items-center justify-between mb-2 gap-2">
                    <span
                      className="text-[0.7rem] font-bold px-2 py-0.5 rounded uppercase tracking-wider text-white"
                      style={{ background: BLOCKS[item.type].color }}
                    >
                      {i + 1}. {BLOCKS[item.type].label}
                    </span>
                    <RowTools
                      label={`bloque ${i + 1}`}
                      first={i === 0}
                      last={i === contents.length - 1}
                      onUp={() => changeContents(move(contents, i, -1))}
                      onDown={() => changeContents(move(contents, i, 1))}
                      onRemove={() =>
                        changeContents(contents.filter((_, k) => k !== i))
                      }
                    />
                  </div>
                  {item.type === "TEXT" ? (
                    <textarea
                      aria-label={`Texto del bloque ${i + 1}`}
                      value={item.content}
                      onChange={(e) =>
                        changeContents(
                          contents.map((c, k) =>
                            k === i ? { ...c, content: e.target.value } : c,
                          ),
                        )
                      }
                      placeholder={BLOCKS.TEXT.placeholder}
                      className={`${inputClass} h-32 font-mono`}
                      style={inputStyle}
                    />
                  ) : (
                    <input
                      type="url"
                      aria-label={`URL del bloque ${i + 1}`}
                      value={item.content}
                      onChange={(e) =>
                        changeContents(
                          contents.map((c, k) =>
                            k === i ? { ...c, content: e.target.value } : c,
                          ),
                        )
                      }
                      placeholder={BLOCKS[item.type].placeholder}
                      className={inputClass}
                      style={inputStyle}
                    />
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card p-5" aria-labelledby="links-heading">
          <div className="flex justify-between items-center gap-3 mb-4">
            <h2
              id="links-heading"
              className="text-lg font-semibold"
              style={{ color: "var(--color-text-dark)" }}
            >
              <span className="inline-flex items-center gap-1.5">
                Tareas y enlaces <HelpTip id="enlacesTema" />
              </span>
            </h2>
            <button
              type="button"
              onClick={() =>
                changeLinks([...links, { key: nextKey++, title: "", url: "" }])
              }
              className="btn btn-ghost text-xs"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Añadir enlace
            </button>
          </div>
          {links.length === 0 ? (
            <EmptyState>Sin enlaces.</EmptyState>
          ) : (
            <ol className="space-y-2">
              {links.map((link, i) => (
                <li
                  key={link.key}
                  className="flex items-center gap-2 p-2 rounded-lg border flex-wrap sm:flex-nowrap"
                  style={{
                    borderColor: "var(--color-border)",
                    background: "var(--color-background)",
                  }}
                >
                  <input
                    aria-label={`Título del enlace ${i + 1}`}
                    value={link.title}
                    onChange={(e) =>
                      changeLinks(
                        links.map((l, k) =>
                          k === i ? { ...l, title: e.target.value } : l,
                        ),
                      )
                    }
                    placeholder="Título (ej. Tarea 4)"
                    className={inputClass}
                    style={inputStyle}
                  />
                  <input
                    type="url"
                    aria-label={`URL del enlace ${i + 1}`}
                    value={link.url}
                    onChange={(e) =>
                      changeLinks(
                        links.map((l, k) =>
                          k === i ? { ...l, url: e.target.value } : l,
                        ),
                      )
                    }
                    placeholder="URL (ej. /documents/tarea4.pdf)"
                    className={inputClass}
                    style={inputStyle}
                  />
                  <RowTools
                    label={`enlace ${i + 1}`}
                    first={i === 0}
                    last={i === links.length - 1}
                    onUp={() => changeLinks(move(links, i, -1))}
                    onDown={() => changeLinks(move(links, i, 1))}
                    onRemove={() =>
                      changeLinks(links.filter((_, k) => k !== i))
                    }
                  />
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </AdminShell>
  );
}

function RowTools({
  label,
  first,
  last,
  onUp,
  onDown,
  onRemove,
}: {
  label: string;
  first: boolean;
  last: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
}) {
  const btn = "p-1.5 rounded text-xs disabled:opacity-30";
  return (
    <div
      className="flex gap-1 shrink-0"
      style={{ color: "var(--color-text-muted)" }}
    >
      <button
        type="button"
        className={btn}
        disabled={first}
        onClick={onUp}
        aria-label={`Subir ${label}`}
        title="Subir"
      >
        ▲
      </button>
      <button
        type="button"
        className={btn}
        disabled={last}
        onClick={onDown}
        aria-label={`Bajar ${label}`}
        title="Bajar"
      >
        ▼
      </button>
      <button
        type="button"
        className={btn}
        onClick={onRemove}
        aria-label={`Quitar ${label}`}
        title="Quitar"
        style={{ color: "var(--color-error)" }}
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}
