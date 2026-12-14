import { useState } from "react";
import type { Data, Profile } from "../types/database";
import { localDate, pretty } from "../lib/dates";

const START_DATE = "2026-10-10";

export default function MissingHomework({ data, profile }: { data: Data; profile: Profile }) {
  const [search, setSearch] = useState("");
  const today = localDate(new Date());
  const students = data.students
    .filter((student) => student.active && data.student_teacher_assignments.some(
      (assignment) => assignment.student_id === student.id && assignment.online_teacher_id === profile.id,
    ))
    .map((student) => ({
      student,
      weeks: data.weekly_records
        .filter((record) => record.student_id === student.id
          && record.week_start_date >= START_DATE
          && record.week_start_date <= today
          && record.homework_completed === false)
        .sort((a, b) => b.week_start_date.localeCompare(a.week_start_date)),
    }))
    .filter(({ student, weeks }) => weeks.length > 0 && student.full_name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.weeks.length - a.weeks.length || a.student.full_name.localeCompare(b.student.full_name, "ar"));
  const total = students.reduce((sum, entry) => sum + entry.weeks.length, 0);

  return <section className="panel missing-homework" dir="rtl">
    <div className="panel-heading"><div>
      <h1>الواجبات التي لم تُحل</h1>
      <p>لطالباتك في الأونلاين من {pretty(START_DATE)} حتى اليوم. تعرض الأسابيع المسجلة «لم يُحل» فقط.</p>
    </div></div>
    <div className="filters">
      <input aria-label="ابحثي عن طالبة" placeholder="ابحثي عن طالبة…" value={search} onChange={(event) => setSearch(event.target.value)} />
    </div>
    <div className="missing-homework-summary">{students.length} طالبة · {total} واجب لم يُحل</div>
    <div className="missing-homework-list">
      {students.map(({ student, weeks }) => <details key={student.id}>
        <summary><strong>{student.full_name}</strong><span>{weeks.length} {weeks.length === 1 ? "أسبوع" : "أسابيع"}</span></summary>
        <ul>{weeks.map((record) => <li key={record.week_start_date}><span>أسبوع {pretty(record.week_start_date)}</span><strong>لم يُحل الواجب</strong></li>)}</ul>
      </details>)}
      {!students.length && <p>لا توجد واجبات مسجلة «لم يُحل» لطالباتك في هذه الفترة.</p>}
    </div>
    <p className="missing-homework-note">يمكن للطالبة تسليم الواجب الآن. عند استلامه، سجّلي حالته «واجب متأخر» من صفحة إدخال الأسبوع. نصف الدرجة يُحدد عند التصحيح؛ لا تُحسب درجة تلقائيًا هنا.</p>
  </section>;
}
