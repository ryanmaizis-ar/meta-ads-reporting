"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { format } from "date-fns";
import { StickyNote, Trash2, Plus } from "lucide-react";

interface Note {
  id: string;
  title: string;
  content: string;
  dateFrom: string | null;
  dateTo: string | null;
  createdAt: string;
  user: { name: string | null; email: string };
}

export default function NotesPage() {
  const { data: session } = useSession();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    content: "",
    dateFrom: "",
    dateTo: "",
  });

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notes");
      const data = await res.json();
      setNotes(data);
    } catch (err) {
      console.error("Failed to fetch notes:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          content: form.content,
          dateFrom: form.dateFrom || null,
          dateTo: form.dateTo || null,
        }),
      });
      if (res.ok) {
        setShowForm(false);
        setForm({ title: "", content: "", dateFrom: "", dateTo: "" });
        fetchNotes();
      }
    } catch (err) {
      console.error("Failed to create note:", err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/notes?id=${id}`, { method: "DELETE" });
      fetchNotes();
    } catch (err) {
      console.error("Failed to delete note:", err);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Notes & Insights
            </h1>
            <p className="text-gray-500 mt-1">
              Record optimization decisions and observations
            </p>
          </div>
          {session?.user.role !== "client" && (
            <button
              onClick={() => setShowForm(!showForm)}
              className="btn-primary flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {showForm ? "Cancel" : "Add Note"}
            </button>
          )}
        </div>

        {showForm && (
          <div className="card p-6">
            <h2 className="text-lg font-semibold mb-4">New Note</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Title</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="label">Content</label>
                <textarea
                  value={form.content}
                  onChange={(e) =>
                    setForm({ ...form, content: e.target.value })
                  }
                  className="input-field min-h-[120px]"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Date From (optional)</label>
                  <input
                    type="date"
                    value={form.dateFrom}
                    onChange={(e) =>
                      setForm({ ...form, dateFrom: e.target.value })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label">Date To (optional)</label>
                  <input
                    type="date"
                    value={form.dateTo}
                    onChange={(e) =>
                      setForm({ ...form, dateTo: e.target.value })
                    }
                    className="input-field"
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary">
                Save Note
              </button>
            </form>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : (
          <div className="space-y-4">
            {notes.map((note) => (
              <div key={note.id} className="card p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <StickyNote className="w-5 h-5 text-yellow-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {note.title}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        By {note.user.name || note.user.email} &bull;{" "}
                        {format(new Date(note.createdAt), "MMM d, yyyy")}
                        {note.dateFrom && note.dateTo && (
                          <span>
                            {" "}
                            &bull; Period:{" "}
                            {format(new Date(note.dateFrom), "MMM d")} -{" "}
                            {format(new Date(note.dateTo), "MMM d, yyyy")}
                          </span>
                        )}
                      </p>
                      <p className="text-gray-700 mt-3 whitespace-pre-wrap">
                        {note.content}
                      </p>
                    </div>
                  </div>
                  {(session?.user.role === "admin" ||
                    session?.user.id === note.id) && (
                    <button
                      onClick={() => handleDelete(note.id)}
                      className="text-gray-400 hover:text-red-600 flex-shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {notes.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                No notes yet. Add a note to record optimization decisions and insights.
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
