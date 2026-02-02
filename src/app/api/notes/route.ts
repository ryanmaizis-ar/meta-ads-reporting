import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb, generateId } from "@/lib/db";

interface NoteRow {
  id: string;
  user_id: string;
  title: string;
  content: string;
  date_from: string | null;
  date_to: string | null;
  created_at: string;
  updated_at: string;
  user_name: string | null;
  user_email: string;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const notes = db.prepare(`
    SELECT n.*, u.name as user_name, u.email as user_email
    FROM notes n
    JOIN users u ON n.user_id = u.id
    ORDER BY n.created_at DESC
  `).all() as NoteRow[];

  const result = notes.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    dateFrom: n.date_from,
    dateTo: n.date_to,
    createdAt: n.created_at,
    user: { name: n.user_name, email: n.user_email },
  }));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role === "client") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { title, content, dateFrom, dateTo } = body;

  if (!title || !content) {
    return NextResponse.json({ error: "Title and content required" }, { status: 400 });
  }

  const db = getDb();
  const id = generateId();
  db.prepare(`
    INSERT INTO notes (id, user_id, title, content, date_from, date_to)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, session.user.id, title, content, dateFrom || null, dateTo || null);

  const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(id);
  return NextResponse.json(note, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = getDb();
  const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(id) as { user_id: string } | undefined;
  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (note.user_id !== session.user.id && session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  db.prepare("DELETE FROM notes WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
