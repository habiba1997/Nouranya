import type { Data } from "../types/database";
import { missingByTeacher } from "../lib/assignments";
import { pretty, saturday, shiftWeek } from "../lib/dates";

export default function PastWeeksOverview({ data }: { data: Data }) {
  const weeks: string[] = [];
  for (let week = "2026-10-10"; week < saturday(); week = shiftWeek(week, 1)) weeks.push(week);
  const missing = weeks.reverse().map(week => ({
    week,
    teachers: missingByTeacher(data, week).filter(r => r.missingIndividual.length || r.missingOnline.length || r.missingHomework.length),
    group: data.students.filter(s => s.active && !data.group_attendance_records.some(r => r.student_id === s.id && r.week_start_date === week && r.attended != null)),
  })).filter(r => r.teachers.length || r.group.length);
  return <section className="panel saved-weekly-summary">
    <h2>البيانات الناقصة في الأسابيع الماضية</h2>
    <p>من 10/10، للطالبات النشطات حاليًا. لا يشمل الأسبوع الحالي.</p>
    {!missing.length && <p>جميع الأسابيع الماضية مكتملة ✓</p>}
    {missing.map(({ week, teachers, group }) => {
      const count = group.length + teachers.reduce((n, t) => n + t.missingIndividual.length + t.missingOnline.length + t.missingHomework.length, 0);
      return <details key={week}><summary>أسبوع {pretty(week)} — {count} خانة ناقصة</summary>
        {teachers.map(t => <article key={t.teacher.id}><h3>{t.teacher.full_name}</h3>
          {([["حضور الفردية", t.missingIndividual], ["حضور الأونلاين", t.missingOnline], ["الواجب", t.missingHomework]] as const).filter(([, students]) => students.length).map(([label, students]) => <details key={label}><summary>{label}: {students.length} ناقصة</summary><ul>{students.map(s => <li key={s.id}>{s.full_name}</li>)}</ul></details>)}
        </article>)}
        {!!group.length && <details><summary>حضور المجمعة: {group.length} ناقصة</summary><p>مسؤولات التسجيل: {data.profiles.filter(p => p.can_record_group_attendance && p.role === "TEACHER").map(p => p.full_name).join("، ") || "لم تُحدد"}</p><ul>{group.map(s => <li key={s.id}>{s.full_name}</li>)}</ul></details>}
      </details>;
    })}
  </section>;
}
