// Increment 5: one object model for every kind of activity.
// Mata Kuliah, Kepanitiaan and user categories share progress and period rules
// through a common base class; each subclass decides what "past its period" means.
import { dayKey } from "./time";
import type {
  Activity,
  ActivityPart,
  ActivityStatus,
  CommitteeEvent,
  Course,
  Task,
  Workspace,
} from "./types";

type Done = Pick<Task, "status">;

// Anything whose progress is the share of its Tasks marked done.
export abstract class Trackable {
  protected readonly tasks: Done[];
  constructor(tasks: Done[]) {
    this.tasks = tasks;
  }
  progress() {
    const done = this.tasks.filter((t) => t.status === "done").length,
      total = this.tasks.length;
    return {
      done,
      total,
      percent: total ? Math.round((done / total) * 100) : 0,
    };
  }
}

// A breakdown part of an Activity (divisi, milestone) with its person in charge.
export class PartModel extends Trackable {
  readonly id: string;
  readonly name: string;
  readonly pic: string;
  readonly hidden: boolean;
  constructor(
    part: Pick<ActivityPart, "id" | "name" | "pic" | "is_hidden">,
    tasks: Done[],
  ) {
    super(tasks);
    this.id = part.id;
    this.name = part.name;
    this.pic = part.pic;
    this.hidden = part.is_hidden;
  }
}

export abstract class ActivityModel extends Trackable {
  readonly id: string;
  readonly name: string;
  constructor(id: string, name: string, tasks: Done[]) {
    super(tasks);
    this.id = id;
    this.name = name;
  }
  abstract get kind(): string;
  abstract isPastPeriod(today: string): boolean;
  label() {
    return this.kind + " · " + this.name;
  }
}

export class CourseActivity extends ActivityModel {
  readonly credits: number;
  constructor(course: Pick<Course, "id" | "name" | "credits">, tasks: Done[]) {
    super(course.id, course.name, tasks);
    this.credits = course.credits;
  }
  get kind() {
    return "Mata Kuliah";
  }
  // shortcut: Courses have no semester end date yet, so they never expire; add one when semesters are tracked.
  isPastPeriod() {
    return false;
  }
}

export class CommitteeActivity extends ActivityModel {
  readonly deadlineDay: string;
  constructor(
    event: Pick<CommitteeEvent, "id" | "name" | "deadline_at">,
    tasks: Done[],
    zone: string,
  ) {
    super(event.id, event.name, tasks);
    this.deadlineDay = dayKey(event.deadline_at, zone);
  }
  get kind() {
    return "Kepanitiaan";
  }
  // An Event is overdue only while it still has unfinished work after its deadline.
  isPastPeriod(today: string) {
    const p = this.progress();
    return this.deadlineDay < today && p.done < p.total;
  }
}

export class CustomActivity extends ActivityModel {
  readonly category: string;
  readonly status: ActivityStatus;
  readonly endDate: string | null;
  readonly parts: PartModel[];
  readonly loose: PartModel;
  constructor(
    activity: Pick<Activity, "id" | "name" | "status" | "end_date">,
    category: string,
    tasks: Pick<Task, "status" | "part_id">[],
    parts: Pick<ActivityPart, "id" | "name" | "pic" | "is_hidden">[] = [],
  ) {
    super(activity.id, activity.name, tasks);
    this.category = category;
    this.status = activity.status;
    this.endDate = activity.end_date;
    this.parts = parts.map(
      (p) =>
        new PartModel(
          p,
          tasks.filter((t) => t.part_id === p.id),
        ),
    );
    this.loose = new PartModel(
      { id: "", name: "Tanpa bagian", pic: "", is_hidden: false },
      tasks.filter((t) => !t.part_id),
    );
  }
  get kind() {
    return this.category;
  }
  isPastPeriod(today: string) {
    return this.status === "active" && !!this.endDate && this.endDate < today;
  }
}

export function customActivity(data: Workspace, a: Activity) {
  return new CustomActivity(
    a,
    data.categories.find((c) => c.id === a.category_id)?.name || "",
    data.tasks.filter((t) => t.activity_id === a.id),
    data.parts.filter((p) => p.activity_id === a.id),
  );
}

// Every visible activity, built-in or custom, as one polymorphic list.
export function activityModels(data: Workspace): ActivityModel[] {
  const zone = data.settings.timezone;
  return [
    ...(data.settings.academic_module_enabled ? data.courses : []).map(
      (c) =>
        new CourseActivity(
          c,
          data.tasks.filter((t) => t.course_id === c.id),
        ),
    ),
    ...(data.settings.committee_module_enabled ? data.events : []).map(
      (e) =>
        new CommitteeActivity(
          e,
          data.tasks.filter((t) => t.event_id === e.id),
          zone,
        ),
    ),
    ...data.activities
      .filter(
        (a) =>
          !a.is_hidden &&
          !data.categories.find((c) => c.id === a.category_id)?.is_hidden,
      )
      .map((a) => customActivity(data, a)),
  ];
}
