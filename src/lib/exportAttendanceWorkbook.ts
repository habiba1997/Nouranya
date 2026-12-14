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
  const currentWeek = saturday();
  const weeks = [...new Set([
    ...data.weekly_records.map(r => r.week_start_date),
    ...data.group_attendance_records.map(r => r.week_start_date),
  ])].filter(week => week >= "2026-10-10" && week <= currentWeek).sort();

  const activeStudents = data.students.filter(student => student.active);
  const groups = new Map<string, typeof activeStudents>();
  for (const student of activeStudents) {
    const teacherId = data.student_teacher_assignments.find(a => a.student_id === student.id)?.individual_teacher_id || "";
    groups.set(teacherId, [...(groups.get(teacherId) || []), student]);
  }
  const orderedGroups = [...groups].sort(([a], [b]) => teacherLabel(data, a).localeCompare(teacherLabel(data, b), "ar"));
  for (const week of weeks.length ? weeks : [currentWeek]) {
    const sheet = workbook.addWorksheet(`أسبوع ${week}`, { views: [{ rightToLeft: true, state: "frozen", xSplit: 2, ySplit: 2 }] });
    sheet.mergeCells("A1:F1");
    sheet.getCell("A1").value = `كشف الحضور والواجب — أسبوع ${week}`;
    sheet.getRow(1).height = 34;
    sheet.getCell("A1").font = { name: "Arial", size: 18, bold: true, color: { argb: "FF000000" } };
    sheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6E6E6" } };
    sheet.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
    sheet.addRow(["المعلمة", "الطالبة", "المجمعة", "الفردية", "الأونلاين", "الواجب"]);
    sheet.getRow(2).height = 30;
    sheet.getRow(2).eachCell(cell => {
      cell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FF000000" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6E6E6" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    sheet.getColumn(1).width = 26;
    sheet.getColumn(2).width = 38;
    for (let index = 3; index <= 6; index++) sheet.getColumn(index).width = index === 6 ? 13 : 11;
    for (const [teacherId, students] of orderedGroups) {
      const start = sheet.rowCount + 1;
      for (const student of students) {
        const row = [teacherLabel(data, teacherId), student.full_name];
        const weekly = data.weekly_records.find(r => r.student_id === student.id && r.week_start_date === week);
        const group = data.group_attendance_records.find(r => r.student_id === student.id && r.week_start_date === week);
        row.push(status(group?.attended, group?.excused), status(weekly?.saturday_attended, weekly?.saturday_excused), status(weekly?.midweek_attended, weekly?.midweek_excused), homework(weekly));
        const added = sheet.addRow(row);
        added.height = 39;
        added.eachCell({ includeEmpty: true }, (cell, column) => {
          cell.font = { name: "Arial", size: column === 2 ? 20 : 12, bold: column === 2, color: { argb: "FF000000" } };
          cell.alignment = { horizontal: column <= 2 ? "right" : "center", vertical: "middle", wrapText: true };
          cell.border = { bottom: { style: "hair", color: { argb: "FFB0B0B0" } } };
        });
      }
      if (students.length > 1) sheet.mergeCells(start, 1, sheet.rowCount, 1);
      const teacherCell = sheet.getCell(start, 1);
      teacherCell.font = { name: "Arial", size: 16, bold: true, color: { argb: "FF000000" } };
      teacherCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6E6E6" } };
      teacherCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
    sheet.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9, margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }, printTitlesRow: "1:2" };
    sheet.headerFooter.oddFooter = "صفحة &P من &N";
  }
  const bytes = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `كشف-الحضور-${localDate(new Date())}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
