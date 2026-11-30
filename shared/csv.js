export function csvContent(columns, rows) {
  const cell = (value) => {
    let text = value === null || value === undefined ? "" : String(value);
    // Spreadsheet programs interpret these leading characters as formulas.
    if (typeof value === "string" && /^[=+@\-\t\r]/.test(text))
      text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return (
    "\ufeff" +
    [
      columns.map(([, label]) => cell(label)).join(","),
      ...rows.map((row) => columns.map(([key]) => cell(row[key])).join(",")),
    ].join("\r\n")
  );
}
