import { NextRequest, NextResponse } from "next/server";
import { serverClient } from "./supabase/server";
import {
  courseSchema,
  taskSchema,
  noteSchema,
  dailySchema,
  sessionSchema,
  scheduleSchema,
  eventSchema,
  checklistSchema,
  settingsSchema,
  curriculumSchema,
  categorySchema,
  activitySchema,
  partSchema,
} from "./validation";
import { eventTemplates } from "./templates";
import { categoryPlugins, type PluginKey } from "./plugins";
import { curriculum } from "./udayana";
import { z } from "zod";
export async function mutate(req: NextRequest, resource: string, id?: string) {
  if (
    ![
      "courses",
      "tasks",
      "notes",
      "daily_tasks",
      "pomodoro_sessions",
      "schedule_items",
      "events",
      "checklist_items",
      "settings",
      "categories",
      "activities",
      "activity_parts",
    ].includes(resource)
  )
    return NextResponse.json({ error: "Tidak ditemukan." }, { status: 404 });
  const allowedOrigins = [
    new URL(process.env.NEXT_PUBLIC_APP_URL || req.url).origin,
    process.env.SHARE_APP_URL,
  ].filter(Boolean);
  if (!allowedOrigins.includes(req.headers.get("origin") || ""))
    return NextResponse.json(
      { error: "Asal permintaan tidak valid." },
      { status: 403 },
    );
  const db = await serverClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user)
    return NextResponse.json(
      { error: "Silakan masuk kembali." },
      { status: 401 },
    );
  if (id && !z.uuid().safeParse(id).success)
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  try {
    if (resource === "settings") {
      if (req.method !== "PATCH" || id)
        return NextResponse.json(
          { error: "Metode tidak tersedia." },
          { status: 405 },
        );
      const parsed = settingsSchema.safeParse(await req.json());
      if (!parsed.success)
        return NextResponse.json(
          { error: parsed.error.issues.map((i) => i.message).join(" ") },
          { status: 400 },
        );
      const { name, ...values } = parsed.data;
      const result = await db.rpc("update_preferences", {
        p_name: name,
        p_timezone: values.timezone,
        p_academic: values.academic_module_enabled,
        p_committee: values.committee_module_enabled,
        p_udayana: values.udayana_student,
        p_semester: values.semester,
      });
      if (result.error) throw result.error;
      return NextResponse.json({ ok: true });
    }
    if (req.method === "DELETE") {
      if (!id)
        return NextResponse.json({ error: "ID wajib diisi." }, { status: 400 });
      const result = await db
        .from(resource)
        .delete()
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (result.error) throw result.error;
      if (!result.data)
        return NextResponse.json(
          { error: "Data tidak ditemukan." },
          { status: 404 },
        );
      return NextResponse.json({ ok: true });
    }
    if (resource === "courses" && req.method === "POST") {
      const body = await req.clone().json();
      if (body && "curriculum_semester" in body) {
        const cur = curriculumSchema.safeParse(body);
        if (!cur.success)
          return NextResponse.json(
            { error: "Semester kurikulum tidak valid." },
            { status: 400 },
          );
        const own = await db.from("courses").select("name");
        if (own.error) throw own.error;
        const have = new Set(own.data.map((c) => c.name.trim().toLowerCase()));
        const rows = curriculum
          .filter(
            (c) =>
              c.semester === cur.data.curriculum_semester &&
              !have.has(c.name.toLowerCase()),
          )
          .map((c) => ({ name: c.name, credits: c.credits, user_id: user.id }));
        if (!rows.length) return NextResponse.json([], { status: 200 });
        const added = await db.from("courses").insert(rows).select();
        if (added.error) throw added.error;
        return NextResponse.json(added.data, { status: 201 });
      }
    }
    const schema =
      resource === "courses"
        ? courseSchema
        : resource === "notes"
          ? noteSchema
          : resource === "daily_tasks"
            ? dailySchema
            : resource === "pomodoro_sessions"
              ? sessionSchema
              : resource === "schedule_items"
                ? scheduleSchema
                : resource === "events"
                  ? eventSchema
                  : resource === "checklist_items"
                    ? checklistSchema
                    : resource === "categories"
                      ? categorySchema
                      : resource === "activities"
                        ? activitySchema
                        : resource === "activity_parts"
                          ? partSchema
                          : taskSchema;
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success)
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join(" ") },
        { status: 400 },
      );
    if (req.method === "PATCH" && !id)
      return NextResponse.json({ error: "ID wajib diisi." }, { status: 400 });
    if (resource === "events" && req.method === "POST") {
      const { template, ...e } = parsed.data as z.infer<typeof eventSchema>;
      const created = await db.rpc("create_event", {
        p_name: e.name,
        p_role: e.role || (template && eventTemplates[template].role) || "",
        p_deadline: e.deadline_at,
        p_items: template ? [...eventTemplates[template].items] : [],
      });
      if (created.error) throw created.error;
      return NextResponse.json(created.data, { status: 201 });
    }
    if (resource === "activities" && req.method === "POST") {
      const a = parsed.data as z.infer<typeof activitySchema>;
      const category = await db
        .from("categories")
        .select("plugin")
        .eq("id", a.category_id)
        .maybeSingle();
      if (category.error) throw category.error;
      if (!category.data)
        return NextResponse.json(
          { error: "Kategori tidak ditemukan." },
          { status: 404 },
        );
      const plugin = categoryPlugins[category.data.plugin as PluginKey];
      const created = await db.rpc("create_activity", {
        p_category: a.category_id,
        p_name: a.name,
        p_start: a.start_date,
        p_end: a.end_date,
        p_parts: plugin ? [...plugin.parts] : [],
      });
      if (created.error) throw created.error;
      return NextResponse.json(created.data, { status: 201 });
    }
    const values: Record<string, unknown> = { ...parsed.data };
    delete values.template; // only used when an event is created
    if (resource === "categories" && req.method === "PATCH")
      delete values.plugin; // set once at install
    if (resource === "activity_parts" && req.method === "PATCH")
      delete values.activity_id; // not updatable
    if (resource === "checklist_items" && req.method === "PATCH") {
      delete values.event_id; // not updatable
      delete values.position;
    }
    const result =
      req.method === "POST"
        ? await db
            .from(resource)
            .insert({
              ...values,
              ...(resource === "tasks" || resource === "checklist_items"
                ? {}
                : { user_id: user.id }),
            } as Record<string, unknown>)
            .select()
            .single()
        : await db
            .from(resource)
            .update(values)
            .eq("id", id!)
            .select()
            .maybeSingle();
    if (result.error) throw result.error;
    if (!result.data)
      return NextResponse.json(
        { error: "Data tidak ditemukan." },
        { status: 404 },
      );
    return NextResponse.json(result.data, {
      status: req.method === "POST" ? 201 : 200,
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23503" && resource === "events")
      return NextResponse.json(
        {
          error:
            "Event masih memiliki tugas. Hapus atau pindahkan tugas terlebih dahulu.",
        },
        { status: 409 },
      );
    if (code === "23503" && resource === "courses")
      return NextResponse.json(
        {
          error:
            "Mata kuliah masih memiliki tugas. Hapus atau pindahkan tugas terlebih dahulu.",
        },
        { status: 409 },
      );
    if (code === "23503" && resource === "categories")
      return NextResponse.json(
        {
          error:
            "Kategori masih memiliki activity. Hapus activity terlebih dahulu.",
        },
        { status: 409 },
      );
    if (code === "23503" && resource === "activities")
      return NextResponse.json(
        {
          error:
            "Activity masih memiliki tugas. Hapus atau pindahkan tugas terlebih dahulu.",
        },
        { status: 409 },
      );
    if (code === "23505" && resource === "categories")
      return NextResponse.json(
        { error: "Kategori dengan nama itu sudah ada." },
        { status: 409 },
      );
    if (err instanceof SyntaxError)
      return NextResponse.json(
        { error: "Isi permintaan tidak valid." },
        { status: 400 },
      );
    return NextResponse.json(
      {
        error:
          "Data gagal disimpan. Periksa isian, akses, dan koneksi, lalu coba lagi.",
      },
      { status: code === "42501" ? 403 : 400 },
    );
  }
}
