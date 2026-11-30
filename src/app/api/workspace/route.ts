import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function GET() {
  const db = await serverClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user)
    return NextResponse.json(
      { error: "Silakan masuk kembali." },
      { status: 401 },
    );
  const results = await Promise.all([
    db.from("users").select("name,email").eq("id", user.id).single(),
    db.from("courses").select("*").order("created_at"),
    db.from("tasks").select("*").order("deadline_at"),
    db.from("notes").select("*").order("created_at", { ascending: false }),
    db
      .from("daily_tasks")
      .select("id,title,due_date,is_done")
      .order("created_at"),
    db
      .from("pomodoro_sessions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("schedule_items")
      .select("*")
      .order("day_of_week")
      .order("start_time"),
    db.from("events").select("*").order("deadline_at"),
    db
      .from("checklist_items")
      .select("*")
      .order("position")
      .order("created_at"),
    db
      .from("settings")
      .select(
        "timezone,academic_module_enabled,committee_module_enabled,udayana_student,semester",
      )
      .eq("user_id", user.id)
      .single(),
    db
      .from("categories")
      .select("id,name,plugin,is_hidden,position")
      .order("position")
      .order("created_at"),
    db
      .from("activities")
      .select("id,category_id,name,status,start_date,end_date,is_hidden")
      .order("created_at"),
    db
      .from("activity_parts")
      .select("id,activity_id,name,pic,is_hidden,position")
      .order("position")
      .order("created_at"),
  ]);
  if (results.some((r) => r.error))
    return NextResponse.json(
      { error: "Data belum dapat dimuat. Coba lagi." },
      { status: 503 },
    );
  return NextResponse.json(
    {
      userId: user.id,
      profile: results[0].data,
      courses: results[1].data,
      tasks: results[2].data,
      notes: results[3].data,
      daily: results[4].data,
      sessions: results[5].data,
      schedule: results[6].data,
      events: results[7].data,
      checklist: results[8].data,
      settings: results[9].data,
      categories: results[10].data,
      activities: results[11].data,
      parts: results[12].data,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
