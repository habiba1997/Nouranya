import type { Data, Weekly } from "../types/database";
import { localDate, saturday } from "./dates";
import { teacherLabel } from "./assignments";

const status = (attended: boolean | null | undefined, excused = false) =>
  attended == null ? "" : attended ? "✓" : excused ? "م" : "غ";
const homework = (record: Weekly | undefined) =>
  record?.homework_completed == null ? "" : record.homework_completed
    ? record.homework_late ? "متأخر" : "✓"
    : "✗";

export async function exportAttendanceWorkbook(data: Data) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("الحضور والواجب", { views: [{ rightToLeft: true, state: "frozen", xSplit: 2, ySplit: 2 }] });
  const currentWeek = saturday();
  const weeks = [...new Set([
    ...data.weekly_records.map(r => r.week_start_date),
    ...data.group_attendance_records.map(r => r.week_start_date),
  ])].filter(week => week >= "2026-10-10" && week <= currentWeek).sort();
  const columnCount = 2 + weeks.length * 4;
  sheet.mergeCells(1, 1, 1, columnCount);
  sheet.getCell(1, 1).value = "كشف الحضور والواجب";
  sheet.getRow(1).height = 32;
  sheet.getCell(1, 1).font = { name: "Arial", size: 16, bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getCell(1, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF574636" } };
  sheet.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };

  const headings = ["المعلمة", "الطالبة", ...weeks.flatMap(week => {
    const date = `${week.slice(8, 10)}/${week.slice(5, 7)}`;
    return [`${date} المجمعة`, `${date} الفردية`, `${date} الأونلاين`, `${date} الواجب`];
  })];
  sheet.addRow(headings);
  sheet.getRow(2).height = 30;
  sheet.getRow(2).eachCell(cell => {
    cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF786147" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
  sheet.getColumn(1).width = 26;
  sheet.getColumn(2).width = 34;
  for (let index = 3; index <= columnCount; index++) sheet.getColumn(index).width = 18;

  const activeStudents = data.students.filter(student => student.active);
  const groups = new Map<string, typeof activeStudents>();
  for (const student of activeStudents) {
    const teacherId = data.student_teacher_assignments.find(a => a.student_id === student.id)?.individual_teacher_id || "";
    groups.set(teacherId, [...(groups.get(teacherId) || []), student]);
  }
  const orderedGroups = [...groups].sort(([a], [b]) => teacherLabel(data, a).localeCompare(teacherLabel(data, b), "ar"));
  for (const [teacherId, students] of orderedGroups) {
    const start = sheet.rowCount + 1;
    for (const student of students) {
      const row = [teacherLabel(data, teacherId), student.full_name];
      for (const week of weeks) {
        const weekly = data.weekly_records.find(r => r.student_id === student.id && r.week_start_date === week);
        const group = data.group_attendance_records.find(r => r.student_id === student.id && r.week_start_date === week);
        row.push(status(group?.attended, group?.excused), status(weekly?.saturday_attended, weekly?.saturday_excused), status(weekly?.midweek_attended, weekly?.midweek_excused), homework(weekly));
      }
      const added = sheet.addRow(row);
      added.height = 27;
      added.eachCell({ includeEmpty: true }, (cell, column) => {
        cell.font = { name: "Arial", size: 11 };
        cell.alignment = { horizontal: column <= 2 ? "right" : "center", vertical: "middle", wrapText: true };
        cell.border = { bottom: { style: "hair", color: { argb: "FFE5DDCF" } } };
        if (added.number % 2 === 0) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8F6F2" } };
      });
    }
    if (students.length > 1) sheet.mergeCells(start, 1, sheet.rowCount, 1);
    const teacherCell = sheet.getCell(start, 1);
    teacherCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FF4C3D30" } };
    teacherCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFE7D9" } };
    teacherCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  }
  sheet.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
  const bytes = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `كشف-الحضور-${localDate(new Date())}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
