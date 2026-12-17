"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pool, withTransaction } from "@/lib/db";
import { parseInstagramUrl } from "@/lib/instagram";
import type { TaskInput } from "@/lib/types";
import { JENIS_KONTEN, PROJECT_STATUSES } from "@/lib/project-config";
import { listOptionValues } from "@/lib/master-queries";
import { isPeriode, PERIODE_COOKIE, parsePeriodeFilter  } from "@/lib/periode";
import { cookies } from "next/headers";
import { JENIS_COOKIE, PIC_COOKIE, cleanFilterValue } from "@/lib/project-filter";

const PRIORITIES = ["low", "medium", "high"];

function refresh() {
  revalidatePath("/", "layout");
}

function cleanTask(input: TaskInput) {
  const title = input.title.trim();
  if (!title) throw new Error("Judul task wajib diisi");
  return {
    title,
    description: input.description.trim() || null,
    priority: PRIORITIES.includes(input.priority) ? input.priority : "medium",
    due_date: input.due_date || null,
    assigned_to: input.assigned_to || null,
  };
}

function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "project"
  );
}

/* Project */

export async function createProject(formData: FormData) {
  const text = (key: string) =>
    String(formData.get(key) ?? "").trim().slice(0, 500) || null;
  const date = (key: string) => {
    const value = String(formData.get(key) ?? "");
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  };

  const name = String(formData.get("name") ?? "").trim().slice(0, 200);
  const groupId = String(formData.get("group_id") ?? "") || null;
  const picId = String(formData.get("pic") ?? "") || null;
  const pilar = text("pilar");
  const akun = text("akun");

  if (!name) throw new Error("Judul konten wajib diisi");
  if (!pilar) throw new Error("Pilar konten wajib dipilih");
  if (!akun) throw new Error("Akun wajib dipilih");

  const [jenisList, statusList] = await Promise.all([
  listOptionValues("jenis"),
  listOptionValues("status"),
]);
const jenisRaw = text("jenis");
const jenis = jenisRaw && jenisList.includes(jenisRaw) ? jenisRaw : null;
const statusRaw = String(formData.get("status") ?? "");
const status = statusList.includes(statusRaw) ? statusRaw : (statusList[0] ?? "Belum");
const periodeRaw = String(formData.get("periode") ?? "");
const periode = isPeriode(periodeRaw) ? periodeRaw : null;

  const base = slugify(name);

  const slug = await withTransaction(async (client) => {
    for (let i = 0; i < 5; i++) {
      const candidate = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
      const res = await client.query<{ id: string }>(
        `insert into projects
           (name, description, slug, group_id, pilar, jenis, tema, akun, keyword, hook, cta,
            prod_date, editor_date, selesai_date, upload_date, pic_id, status, periode)
         values ($1, $2, $3, $4::uuid, $5, $6, $7, $8, $9, $10, $11,
                 $12::date, $13::date, $14::date, $15::date, $16::uuid, $17),
                 coalesce($18::text, to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM')))
         on conflict (slug) do nothing returning id`,
        [
          name,
          text("description"),
          candidate,
          groupId,
          pilar,
          jenis,
          text("tema"),
          akun,
          text("keyword"),
          text("hook"),
          text("cta"),
          date("prod"),
          date("editor"),
          date("selesai"),
          date("upload"),
          picId,
          status,
          periode,
        ],
      );
      if (res.rowCount) {
        await client.query(
          `insert into columns (project_id, name, position)
           values ($1, 'To Do', 0), ($1, 'In Progress', 1), ($1, 'Done', 2)`,
          [res.rows[0].id],
        );
        return candidate;
      }
    }
    throw new Error("Gagal membuat slug unik");
  });

  refresh();
  redirect(`/projects/${slug}`);
}

export async function deleteProject(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await pool.query("delete from projects where id = $1", [id]);
  refresh();
}

/* Kolom */

export async function createColumn(projectId: string, name: string) {
  const clean = name.trim();
  if (!clean) return;
  await pool.query(
    `insert into columns (project_id, name, position)
     values ($1, $2, (select coalesce(max(position), -1) + 1 from columns where project_id = $1))`,
    [projectId, clean],
  );
  refresh();
}

/** Versi FormData dari createColumn, supaya bisa dipakai langsung sebagai `action` form. */
export async function addColumnAction(projectId: string, formData: FormData) {
  await createColumn(projectId, String(formData.get("name") ?? ""));
}

export async function renameColumn(id: string, name: string) {
  const clean = name.trim();
  if (!clean) return;
  await pool.query("update columns set name = $2 where id = $1", [id, clean]);
  refresh();
}

export async function deleteColumn(id: string) {
  await pool.query("delete from columns where id = $1", [id]);
  refresh();
}

/* Task */

export async function createTask(columnId: string, input: TaskInput) {
  const t = cleanTask(input);
  await pool.query(
    `insert into tasks (column_id, title, description, priority, due_date, assigned_to, position)
     values ($1, $2, $3, $4, $5, $6,
       (select coalesce(max(position), -1) + 1 from tasks where column_id = $1))`,
    [columnId, t.title, t.description, t.priority, t.due_date, t.assigned_to],
  );
  refresh();
}

export async function updateTask(id: string, input: TaskInput) {
  const t = cleanTask(input);
  await pool.query(
    `update tasks
     set title = $2, description = $3, priority = $4, due_date = $5,
         assigned_to = $6, updated_at = now()
     where id = $1`,
    [id, t.title, t.description, t.priority, t.due_date, t.assigned_to],
  );
  refresh();
}

export async function toggleTaskDone(id: string, isDone: boolean) {
  await pool.query("update tasks set is_done = $2, updated_at = now() where id = $1", [id, isDone]);
  refresh();
}

export async function deleteTask(id: string) {
  await pool.query("delete from tasks where id = $1", [id]);
  refresh();
}

/** Simpan urutan akhir task di kolom yang terdampak drag & drop. */
export async function reorderTasks(updates: { columnId: string; taskIds: string[] }[]) {
  await withTransaction(async (client) => {
    for (const { columnId, taskIds } of updates) {
      if (taskIds.length === 0) continue;
      await client.query(
        `update tasks t
         set column_id = $1, position = v.pos, updated_at = now()
         from unnest($2::uuid[], $3::int[]) as v(id, pos)
         where t.id = v.id`,
        [columnId, taskIds, taskIds.map((_, i) => i)],
      );
    }
  });
  refresh();
}

/* Group project */

const DEFAULT_GROUP_COLOR = "#faf2f2";

function cleanColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : DEFAULT_GROUP_COLOR;
}

export async function createProjectGroup(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const color = cleanColor(String(formData.get("color") ?? ""));
  if (!name) throw new Error("Nama group wajib diisi");
  await pool.query(
    `insert into project_groups (name, color, position)
     values ($1, $2, (select coalesce(max(position), -1) + 1 from project_groups))`,
    [name, color],
  );
  refresh();
}

export async function setProjectGroupColor(id: string, color: string) {
  await pool.query("update project_groups set color = $2 where id = $1", [
    id,
    cleanColor(color),
  ]);
  refresh();
}

export async function renameProjectGroup(id: string, name: string) {
  const clean = name.trim().slice(0, 100);
  if (!clean) return;
  await pool.query("update project_groups set name = $2 where id = $1", [id, clean]);
  refresh();
}

/** Project di dalam group tidak ikut terhapus; group_id-nya jadi null (ON DELETE SET NULL). */
export async function deleteProjectGroup(id: string) {
  await pool.query("delete from project_groups where id = $1", [id]);
  refresh();
}

/** groupId kosong = tanpa group. */
export async function setProjectGroup(projectId: string, groupId: string) {
  await pool.query("update projects set group_id = $2::uuid where id = $1", [
    projectId,
    groupId || null,
  ]);
  refresh();
}

/* Edit project */

export async function renameProject(id: string, name: string) {
  const clean = name.trim().slice(0, 100);
  if (!clean) throw new Error("Nama project wajib diisi");
  await pool.query("update projects set name = $2 where id = $1", [id, clean]);
  refresh();
}

export async function updateProjectDescription(id: string, description: string) {
  await pool.query("update projects set description = $2 where id = $1", [
    id,
    description.trim().slice(0, 500) || null,
  ]);
  refresh();
}

export async function updateProjectStatus(id: string, status: string) {
  if (!(await listOptionValues("status")).includes(status)) {
    throw new Error("Status tidak valid");
  }
  await pool.query("update projects set status = $2 where id = $1", [id, status]);
  refresh();
}

const TEXT_FIELD_LIMITS: Record<string, number> = {
  name: 200,
  tema: 500,
  keyword: 500,
  hook: 500,
  cta: 500,
};
const DATE_FIELDS = ["prod_date", "editor_date", "selesai_date", "upload_date"];

/** Edit satu kolom project dari tabel (inline edit). */
export async function updateProjectField(id: string, field: string, value: string) {
  const v = value.trim();
  let param: string | null;
  let cast = "";

  if (Object.hasOwn(TEXT_FIELD_LIMITS, field)) {
    if (field === "name" && !v) throw new Error("Judul konten wajib diisi");
    param = v.slice(0, TEXT_FIELD_LIMITS[field]) || null;
  } else if (DATE_FIELDS.includes(field)) {
    param = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
    cast = "::date";
  } else if (field === "pilar" || field === "akun") {
    if (!v) throw new Error("Kolom ini wajib diisi");
    param = v.slice(0, 500);
  } else if (field === "jenis") {
  param = (await listOptionValues("jenis")).includes(v) ? v : null;
  } else if (field === "status") {
    if (!(await listOptionValues("status")).includes(v)) {
    throw new Error("Status tidak valid");
  }
  param = v;
  } else if (field === "periode") {
    if (!isPeriode(v)) throw new Error("Bulan tidak valid");
    param = v;
  } else if (field === "preview_url") {
    param = v ? (parseInstagramUrl(v)?.url ?? null) : null;
    if (v && !param) throw new Error("Link Instagram tidak valid");
  } else if (field === "pic_id") {
    param = v || null;
    cast = "::uuid";
  } else {
    throw new Error("Kolom tidak valid");
  }

  await pool.query(`update projects set ${field} = $2${cast} where id = $1`, [id, param]);
  refresh();
}

export async function setPeriodeFilter(value: string) {
  const next = parsePeriodeFilter(value);
  const store = await cookies();
  if (next) {
    store.set(PERIODE_COOKIE, next, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  } else {
    store.delete(PERIODE_COOKIE);
  }
  refresh();
}

export async function setProjectFilter(key: "pic" | "jenis", value: string) {
  if (key !== "pic" && key !== "jenis") throw new Error("Filter tidak dikenal");
  const cookie = key === "pic" ? PIC_COOKIE : JENIS_COOKIE;
  const next = cleanFilterValue(value);
  const store = await cookies();
  if (next) {
    store.set(cookie, next, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  } else {
    store.delete(cookie);
  }
  refresh();
}