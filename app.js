"use strict";

// Checklist definitions. Edit these labels to suit your approved SOP.
const groups = [
  { name: "Rack & server inspection", checks: [
    "Correct rack and server location verified",
    "Rack doors, panels and physical condition inspected",
    "Server trays, drives and components are properly seated"
  ] },
  { name: "Power & PDU", checks: [
    "PDU status normal; no tripped breakers or abnormal alarms",
    "PSU status LEDs normal and expected power feeds present",
    "Power cables secure; no visible damage or overheating"
  ] },
  { name: "LED indicators & system health", checks: [
    "Server status and fault LEDs show expected state",
    "Network / management port link LEDs show expected state"
  ] },
  { name: "Temperature & cooling", checks: [
    "Rack inlet temperature within site-approved limits",
    "Fans and airflow normal; no obstructions or unusual noise",
    "Cooling/environment monitoring shows no active exceptions"
  ] },
  { name: "Cabling & alarm monitoring", checks: [
    "Data and management cables seated and undamaged",
    "Cable routing, labels and bend radius visually acceptable",
    "BMC / monitoring dashboard reviewed; alarms documented or escalated"
  ] }
];

const $ = (id) => document.getElementById(id);
const rows = [];
let rmaRequired = false;

// Build 14 checklist rows using accessible, independent radio groups.
function buildChecklist() {
  let index = 0;
  for (const group of groups) {
    const section = document.createElement("section");
    section.className = "check-group";
    const heading = document.createElement("h3");
    heading.textContent = group.name;
    section.append(heading);

    for (const text of group.checks) {
      index += 1;
      const row = document.createElement("div");
      row.className = "check-row";
      const title = document.createElement("div");
      title.className = "check-title";
      title.textContent = `${index}. ${text}`;
      const choices = document.createElement("div");
      choices.className = "check-options";
      choices.setAttribute("role", "group");
      choices.setAttribute("aria-label", text);
      const radioName = `check-${index}`;
      for (const status of ["Pass", "Fail"]) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "radio";
        input.name = radioName;
        input.value = status;
        input.addEventListener("change", updateProgress);
        label.append(input, document.createTextNode(status));
        choices.append(label);
      }
      const noteLabel = document.createElement("label");
      noteLabel.className = "check-note";
      noteLabel.textContent = "Notes / observations";
      const note = document.createElement("input");
      note.type = "text";
      note.placeholder = "Optional for Pass; required for Fail";
      note.addEventListener("input", updateProgress);
      noteLabel.append(note);
      row.append(title, choices, noteLabel);
      section.append(row);
      rows.push({ text, row, choices, note, radioName });
    }
    $("checklistItems").append(section);
  }
  $("progressBar").setAttribute("aria-valuemax", String(rows.length));
  updateProgress();
}

function selectedStatus(item) {
  return item.choices.querySelector("input:checked")?.value || "Pending";
}

function inspectionStatus() {
  const completed = rows.filter((item) => selectedStatus(item) !== "Pending").length;
  const failed = rows.filter((item) => selectedStatus(item) === "Fail");
  const undocumented = failed.filter((item) => !item.note.value.trim()).length;
  const missingDetails = !$("engineer").value.trim() || !$("inspectionLocation").value.trim();
  const rmaMissing = rmaRequired && ["rmaTicket", "rmaLocation", "componentType", "faultySerial", "replacementSerial", "replacementStatus", "remarks"].some((id) => !$(id).value.trim());
  const complete = completed === rows.length && undocumented === 0 && !missingDetails && !rmaMissing;
  return { completed, failed: failed.length, undocumented, missingDetails, rmaMissing, complete };
}

function updateProgress() {
  const s = inspectionStatus();
  const percent = Math.round((s.completed / rows.length) * 100);
  $("progressLabel").textContent = `${s.completed} / ${rows.length} completed`;
  $("progressPercent").textContent = `${percent}%`;
  $("progressFill").style.width = `${percent}%`;
  $("progressBar").setAttribute("aria-valuenow", String(s.completed));
  rows.forEach((item) => item.row.classList.toggle("is-fail", selectedStatus(item) === "Fail"));
  const notice = $("validationMessage");
  notice.className = "notice";
  if (s.complete) {
    notice.classList.add(s.failed ? "warning" : "ready");
    notice.textContent = s.failed
      ? `All checks recorded, but ${s.failed} failed check(s) require escalation. Do not treat this as service clearance.`
      : "All checks recorded. Review the report before handover; approval is still required for any maintenance action.";
  } else {
    notice.textContent = `Draft report: ${rows.length - s.completed} unchecked; ${s.undocumented} failed checks without notes.${s.missingDetails ? " Engineer and location required." : ""}${s.rmaMissing ? " Complete all RMA fields." : ""}`;
  }
}

// Switch between checklist and RMA without clearing any entered data.
function showRma() {
  rmaRequired = true;
  $("rmaView").hidden = false;
  $("checklistView").hidden = true;
  if (!$("rmaTicket").value) $("rmaTicket").value = $("inspectionTicket").value;
  if (!$("rmaLocation").value) $("rmaLocation").value = $("inspectionLocation").value;
  updateProgress();
  $("rmaView").scrollIntoView({ behavior: "smooth", block: "start" });
}

function showChecklist() {
  $("rmaView").hidden = true;
  $("checklistView").hidden = false;
  $("checklistView").scrollIntoView({ behavior: "smooth", block: "start" });
}

// Consistent Malaysia Time in every export.
function timestamp() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kuala_Lumpur", dateStyle: "medium", timeStyle: "medium"
  }).format(new Date()) + " MYT";
}

function field(id) { return $(id).value.trim() || "Not provided"; }

function buildSummary() {
  const s = inspectionStatus();
  const lines = [
    "L1 DATA CENTER OPERATIONS INSPECTION REPORT",
    `Generated: ${timestamp()}`,
    `Report status: ${s.complete ? (s.failed ? "COMPLETE WITH FAILURES / ESCALATION REQUIRED" : "CHECKS RECORDED") : "DRAFT / INCOMPLETE"}`,
    `Engineer: ${field("engineer")}`,
    `Shift: ${field("shift")}`,
    `Ticket: ${field("inspectionTicket")}`,
    `Location: ${field("inspectionLocation")}`,
    `Progress: ${s.completed}/${rows.length}; Failed: ${s.failed}`,
    "", "CHECKLIST"
  ];
  rows.forEach((item, index) => {
    lines.push(`${index + 1}. [${selectedStatus(item)}] ${item.text}`);
    if (item.note.value.trim()) lines.push(`   Notes: ${item.note.value.trim()}`);
  });
  lines.push("", `RMA required: ${rmaRequired ? "Yes" : "No"}`);
  if (rmaRequired) {
    const fields = [
      ["Ticket reference", "rmaTicket"], ["Rack / Server", "rmaLocation"],
      ["Component", "componentType"], ["Faulty S/N", "faultySerial"],
      ["Replacement S/N", "replacementSerial"], ["Status", "replacementStatus"],
      ["Remarks", "remarks"]
    ];
    fields.forEach(([name, id]) => lines.push(`${name}: ${field(id)}`));
  }
  lines.push("", "Failed items must be escalated. This report is not approval for replacement or ticket closure.");
  return lines.join("\n");
}

// Use textContent to safely print user-entered notes and serial numbers.
function cell(tag, value) {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
}
function reportTable(headers, entries) {
  const table = document.createElement("table");
  const head = document.createElement("thead");
  const tr = document.createElement("tr");
  headers.forEach((h) => tr.append(cell("th", h)));
  head.append(tr);
  table.append(head);
  const body = document.createElement("tbody");
  entries.forEach((entry) => {
    const row = document.createElement("tr");
    entry.forEach((value) => row.append(cell("td", value)));
    body.append(row);
  });
  table.append(body);
  return table;
}
function heading(text) { return cell("h2", text); }

function preparePrintReport() {
  const target = $("printReport");
  target.replaceChildren();
  const status = inspectionStatus();
  target.append(cell("h1", "L1 Data Center Operations Report"));
  const sub = cell("div", `Inspection & RMA · Generated ${timestamp()}`);
  sub.className = "print-subtitle";
  target.append(sub);
  if (!status.complete || status.failed) {
    const alert = cell("div", !status.complete
      ? "DRAFT / INCOMPLETE: Outstanding checks, notes, or required fields remain."
      : `${status.failed} FAILED CHECK(S): Escalation and approval required.`);
    alert.className = "report-alert";
    target.append(alert);
  }
  target.append(heading("Inspection details"));
  target.append(reportTable(["Field", "Value"], [
    ["Engineer", field("engineer")], ["Shift", field("shift")],
    ["Ticket", field("inspectionTicket")], ["Location", field("inspectionLocation")],
    ["Progress", `${status.completed}/${rows.length} completed · ${status.failed} failed`]
  ]));
  target.append(heading("Checklist results"));
  target.append(reportTable(["#", "Inspection", "Result", "Notes"],
    rows.map((item, index) => [String(index + 1), item.text, selectedStatus(item), item.note.value.trim() || "—"])));
  target.append(heading("RMA / replacement details"));
  if (rmaRequired) {
    target.append(reportTable(["Field", "Value"], [
      ["Ticket reference", field("rmaTicket")], ["Location", field("rmaLocation")],
      ["Component type", field("componentType")], ["Faulty part S/N", field("faultySerial")],
      ["Replacement part S/N", field("replacementSerial")],
      ["Replacement status", field("replacementStatus")], ["Engineer remarks", field("remarks")]
    ]));
  } else target.append(cell("p", "Not required / not initiated."));
  const footer = cell("div", "Operational record only. Confirm maintenance authorization and L2/vendor validation separately. Attach approved evidence in Jira.");
  footer.className = "report-footer";
  target.append(footer);
}

async function copySummary() {
  const text = buildSummary();
  try {
    await navigator.clipboard.writeText(text);
    $("validationMessage").textContent = "Jira / shift-handover summary copied to clipboard.";
  } catch {
    // Clipboard may be blocked for file:// pages or restricted browsers.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.position = "absolute";
    box.style.left = "-9999px";
    document.body.append(box);
    box.select();
    const copied = document.execCommand("copy");
    box.remove();
    $("validationMessage").textContent = copied
      ? "Summary copied to clipboard."
      : "Clipboard unavailable. Open this site through Live Server (localhost) and try again.";
  }
}

function resetForm() {
  if (!window.confirm("Clear all checklist and RMA entries? This cannot be undone.")) return;
  document.querySelectorAll(".app-shell input, .app-shell select, .app-shell textarea").forEach((input) => {
    if (input.type === "radio") input.checked = false;
    else input.value = "";
  });
  rmaRequired = false;
  showChecklist();
  updateProgress();
}

// Wire controls and keep status messages current.
buildChecklist();
$("openRma").addEventListener("click", showRma);
$("backToChecklist").addEventListener("click", showChecklist);
$("removeRma").addEventListener("click", () => {
  if (!window.confirm("Mark RMA as not required? Existing RMA entries remain until you clear the form.")) return;
  rmaRequired = false;
  showChecklist();
  updateProgress();
});
$("pdfButton").addEventListener("click", () => {
  preparePrintReport();
  window.print(); // In Edge/Chrome choose "Save as PDF".
});
$("copyButton").addEventListener("click", copySummary);
$("resetButton").addEventListener("click", resetForm);
document.querySelectorAll(".metadata input, .metadata select, #rmaView input, #rmaView select, #rmaView textarea").forEach((element) => {
  element.addEventListener("input", updateProgress);
  element.addEventListener("change", updateProgress);
});
