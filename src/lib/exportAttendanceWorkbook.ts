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
  const sheet = workbook.addWorksheet("الحضور والواجب", { views: [{ rightToLeft: true, state: "frozen", xSplit: 2, ySplit: 3 }] });
  const currentWeek = saturday();
  const weeks = [...new Set([
    ...data.weekly_records.map(r => r.week_start_date),
    ...data.group_attendance_records.map(r => r.week_start_date),
  ])].filter(week => week >= "2026-10-10" && week <= currentWeek).sort();
  const shownWeeks = weeks.length ? weeks : [currentWeek];
  const lastColumn = 2 + shownWeeks.length * 4;
  sheet.mergeCells(1, 1, 1, lastColumn);
  sheet.getCell(1, 1).value = "كشف الحضور والواجب";
  sheet.getRow(1).height = 34;
  sheet.getCell(1, 1).font = { name: "Arial", size: 18, bold: true, color: { argb: "FF000000" } };
  sheet.getCell(1, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6E6E6" } };
  sheet.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  sheet.mergeCells("A2:A3");
  sheet.mergeCells("B2:B3");
  sheet.getCell("A2").value = "المعلمة";
  sheet.getCell("B2").value = "الطالبة";
  for (const [index, week] of shownWeeks.entries()) {
    const first = 3 + index * 4;
    sheet.mergeCells(2, first, 2, first + 3);
    sheet.getCell(2, first).value = `أسبوع ${week}`;
    ["المجمعة", "الفردية", "الأونلاين", "الواجب"].forEach((heading, offset) => {
      sheet.getCell(3, first + offset).value = heading;
      sheet.getColumn(first + offset).width = offset === 3 ? 13 : 11;
    });
  }
  sheet.getColumn(1).width = 26;
  sheet.getColumn(2).width = 38;
  for (const rowNumber of [2, 3]) {
    const headingRow = sheet.getRow(rowNumber);
    headingRow.height = 28;
    headingRow.eachCell({ includeEmpty: true }, cell => {
      cell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FF000000" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6E6E6" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = { bottom: { style: "thin", color: { argb: "FF999999" } } };
    });
  }

  const activeStudents = data.students.filter(student => student.active);
  const groups = new Map<string, typeof activeStudents>();
  for (const student of activeStudents) {
    const teacherId = data.student_teacher_assignments.find(a => a.student_id === student.id)?.individual_teacher_id || "";
    groups.set(teacherId, [...(groups.get(teacherId) || []), student]);
  }
  for (const [teacherId, students] of groups) {
      const start = sheet.rowCount + 1;
      for (const student of students) {
        const row = [teacherLabel(data, teacherId), student.full_name];
        for (const week of shownWeeks) {
          const weekly = data.weekly_records.find(r => r.student_id === student.id && r.week_start_date === week);
          const group = data.group_attendance_records.find(r => r.student_id === student.id && r.week_start_date === week);
          row.push(status(group?.attended, group?.excused), status(weekly?.saturday_attended, weekly?.saturday_excused), status(weekly?.midweek_attended, weekly?.midweek_excused), homework(weekly));
        }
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
  sheet.pageSetup = { orientation: "landscape", fitToPage: false, paperSize: 9, margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }, printTitlesRow: "1:3" };
  sheet.headerFooter.oddFooter = "صفحة &P من &N";
  const bytes = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `كشف-الحضور-${localDate(new Date())}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
