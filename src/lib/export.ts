import { csvContent } from "../../shared/csv.js";
export function downloadCsv(
  title: string,
  columns: readonly (readonly string[])[],
  rows: Record<string, unknown>[],
) {
  const url = URL.createObjectURL(
    new Blob([csvContent(columns, rows)], { type: "text/csv;charset=utf-8;" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = title + ".csv";
  link.click();
  URL.revokeObjectURL(url);
}
