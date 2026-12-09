"use strict";

const STORAGE_KEY = "cas-vet-mascotas-v1";
const SPECIES = {
  Perro: { emoji: "🐕", vaccines: ["Rabia", "Quíntuple canina"] },
  Gato: { emoji: "🐈", vaccines: ["Rabia", "Triple felina"] },
  Conejo: { emoji: "🐇", vaccines: ["Mixomatosis / RHD"] },
  Gallo: { emoji: "🐓", vaccines: ["Newcastle"] }
};
const VACCINES = {
  "Rabia": { series: 1, interval: 0, booster: 365, label: "Antirrábica" },
  "Quíntuple canina": { series: 3, interval: 21, booster: 365, label: "Quíntuple" },
  "Triple felina": { series: 3, interval: 21, booster: 365, label: "Triple felina" },
  "Mixomatosis / RHD": { series: 1, interval: 0, booster: 365, label: "Mixomatosis / RHD" },
  "Newcastle": { series: 2, interval: 21, booster: 180, label: "Newcastle" }
};
const SEED_PETS = [
  { id: 1, name: "Luna", species: "Perro", breed: "Golden retriever", age: 36, weight: 24.5, owner: "María Quispe", dni: "71452368", phone: "987654321", address: "Chupaca", doses: [{ vaccine: "Rabia", date: daysAgo(70), batch: "RAB-241" }, { vaccine: "Quíntuple canina", date: daysAgo(392), batch: "QUI-106" }, { vaccine: "Quíntuple canina", date: daysAgo(371), batch: "QUI-107" }, { vaccine: "Quíntuple canina", date: daysAgo(350), batch: "QUI-108" }] },
  { id: 2, name: "Michi", species: "Gato", breed: "Mestizo", age: 18, weight: 4.2, owner: "Carlos Rojas", dni: "72341658", phone: "965432187", address: "Chupaca", doses: [{ vaccine: "Triple felina", date: daysAgo(390), batch: "TRI-375" }, { vaccine: "Triple felina", date: daysAgo(369), batch: "TRI-376" }, { vaccine: "Triple felina", date: daysAgo(348), batch: "TRI-377" }] },
  { id: 3, name: "Nube", species: "Conejo", breed: "Cabeza de león", age: 9, weight: 1.8, owner: "Ana Salazar", dni: "70819452", phone: "943216578", address: "Ahuac", doses: [{ vaccine: "Mixomatosis / RHD", date: daysAgo(390), batch: "MIX-051" }] },
  { id: 4, name: "Canela", species: "Perro", breed: "Mestiza", age: 48, weight: 13.1, owner: "Rosa Huamán", dni: "71560234", phone: "956781234", address: "Chupaca", doses: [{ vaccine: "Rabia", date: daysAgo(370), batch: "RAB-198" }, { vaccine: "Quíntuple canina", date: daysAgo(40), batch: "QUI-229" }] },
  { id: 5, name: "Pío", species: "Gallo", breed: "Criollo", age: 14, weight: 2.4, owner: "Luis Poma", dni: "70234561", phone: "978123456", address: "San Juan", doses: [] }
];

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return localDateString(date);
}
function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function readPets() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PETS));
      return structuredClone(SEED_PETS);
    }
    const pets = JSON.parse(stored);
    if (!Array.isArray(pets)) throw new Error("El formato de los pacientes guardados no es válido.");
    return pets;
  } catch (error) {
    console.error("No se pudieron cargar los datos de CAS Vet.", error);
    return structuredClone(SEED_PETS);
  }
}
let pets = readPets();
function savePets() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pets));
  } catch (error) {
    console.error("No se pudieron guardar los datos de CAS Vet.", error);
    showToast("No se pudieron guardar los cambios en este navegador.");
    return false;
  }
  return true;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function dateFromISO(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}
function formatDate(value) {
  if (!value) return "Por coordinar";
  return dateFromISO(value).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });
}
function dateDiff(value) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = dateFromISO(value);
  return Math.round((target - today) / 86400000);
}
function addDays(value, days) {
  const date = dateFromISO(value);
  date.setDate(date.getDate() + days);
  return localDateString(date);
}
function getVaccineState(pet, vaccine) {
  const doses = pet.doses.filter((dose) => dose.vaccine === vaccine).sort((a, b) => b.date.localeCompare(a.date));
  if (!doses.length) return { state: "pending", next: null, days: null, text: "Pendiente", doses: 0 };
  const schedule = VACCINES[vaccine];
  const interval = doses.length < schedule.series ? schedule.interval : schedule.booster;
  const next = addDays(doses[0].date, interval);
  const days = dateDiff(next);
  if (days < 0) return { state: "overdue", next, days, text: `Vencida hace ${Math.abs(days)} d`, doses: doses.length };
  if (days <= 30) return { state: "due", next, days, text: days === 0 ? "Vence hoy" : `En ${days} días`, doses: doses.length };
  return { state: "ok", next, days, text: "Al día", doses: doses.length };
}
function getPetState(pet) {
  const states = SPECIES[pet.species].vaccines.map((vaccine) => getVaccineState(pet, vaccine));
  if (states.some((item) => item.state === "overdue")) return "overdue";
  if (states.some((item) => item.state === "pending")) return "pending";
  if (states.some((item) => item.state === "due")) return "due";
  return "ok";
}
function getAlerts() {
  return pets.flatMap((pet) => SPECIES[pet.species].vaccines.map((vaccine) => ({ pet, vaccine, ...getVaccineState(pet, vaccine) })).filter((item) => item.state !== "ok"))
    .sort((a, b) => ({ overdue: 0, pending: 1, due: 2 }[a.state] - { overdue: 0, pending: 1, due: 2 }[b.state] || (a.days ?? 99999) - (b.days ?? 99999)));
}
function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 2800);
}
function stateLabel(state) {
  return ({ ok: "Al día", due: "Por vencer", overdue: "Vencida", pending: "Pendiente" })[state];
}
function petAvatar(pet) {
  return `<span class="pet-avatar" aria-hidden="true">${SPECIES[pet.species].emoji}</span>`;
}
function renderStats() {
  const alerts = getAlerts();
  const vaccinesTotal = pets.reduce((total, pet) => total + SPECIES[pet.species].vaccines.length, 0);
  const protectedCount = pets.reduce((total, pet) => total + SPECIES[pet.species].vaccines.filter((vaccine) => ["ok", "due"].includes(getVaccineState(pet, vaccine).state)).length, 0);
  const doses = pets.reduce((total, pet) => total + pet.doses.length, 0);
  document.querySelector("#stat-pets").textContent = pets.length;
  document.querySelector("#stat-protected").textContent = `${vaccinesTotal ? Math.round(protectedCount / vaccinesTotal * 100) : 0}%`;
  document.querySelector("#stat-due").textContent = alerts.length;
  document.querySelector("#stat-doses").textContent = doses;
  document.querySelector("#nav-alert-count").textContent = alerts.length;
  document.querySelector("#today-label").textContent = new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
  document.querySelector("#topbar-date").textContent = new Date().toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });
  document.querySelector("#calendar-date").textContent = new Date().toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
}
function renderSpecies() {
  document.querySelector("#species-grid").innerHTML = Object.entries(SPECIES).map(([species, info]) => {
    const count = pets.filter((pet) => pet.species === species).length;
    return `<article class="species-card"><div class="species-info"><strong>${species}</strong><small>${info.vaccines.length} ${info.vaccines.length === 1 ? "vacuna de control" : "vacunas de control"}</small><span class="species-count">${count} ${count === 1 ? "paciente" : "pacientes"}</span></div><span class="species-emoji" aria-hidden="true">${info.emoji}</span></article>`;
  }).join("");
}
function renderHomeAlerts() {
  const alerts = getAlerts().slice(0, 3);
  const container = document.querySelector("#home-alerts");
  if (!alerts.length) {
    container.innerHTML = `<article class="alert-card"><span class="pet-avatar">✓</span><div class="alert-detail"><strong>¡Todo en orden!</strong><small>No hay vacunas pendientes o próximas.</small></div><span class="status-pill">Al día</span></article>`;
    return;
  }
  container.innerHTML = alerts.map((item) => `<article class="alert-card">${petAvatar(item.pet)}<div class="alert-detail"><strong>${escapeHtml(item.pet.name)} · ${escapeHtml(VACCINES[item.vaccine].label)}</strong><small>${escapeHtml(item.pet.owner)} · ${formatDate(item.next)}</small></div><span class="status-pill ${item.state}">${stateLabel(item.state)}</span></article>`).join("");
}
function renderPets() {
  const query = document.querySelector("#pet-search").value.trim().toLocaleLowerCase("es");
  const species = document.querySelector("#species-filter").value;
  const filtered = pets.filter((pet) => {
    const matchesText = [pet.name, pet.owner, pet.dni, pet.species].some((value) => String(value).toLocaleLowerCase("es").includes(query));
    return matchesText && (!species || pet.species === species);
  });
  document.querySelector("#pets-table").innerHTML = filtered.map((pet) => {
    const state = getPetState(pet);
    return `<tr><td><div class="pet-cell">${petAvatar(pet)}<span><strong>${escapeHtml(pet.name)}</strong><small>${escapeHtml(pet.breed || "Mestizo")} · ${pet.age} meses</small></span></div></td><td>${escapeHtml(pet.species)}</td><td>${escapeHtml(pet.owner)}<br><small>${escapeHtml(pet.phone)}</small></td><td><span class="status-pill ${state}">${stateLabel(state)}</span></td><td><div class="row-actions"><button class="small-action" data-carnet="${pet.id}">↓ Carnet PDF</button><button class="small-action" data-vaccinate="${pet.id}">＋ Vacuna</button><button class="small-action remove" data-remove="${pet.id}" aria-label="Dar de baja a ${escapeHtml(pet.name)}">Dar de baja</button></div></td></tr>`;
  }).join("");
  document.querySelector("#pets-empty").hidden = filtered.length !== 0;
}
function renderAlerts() {
  const alerts = getAlerts();
  document.querySelector("#alert-summary").textContent = alerts.length
    ? `${alerts.length} ${alerts.length === 1 ? "vacuna necesita" : "vacunas necesitan"} seguimiento. Las más urgentes aparecen primero.`
    : "¡Todo en orden! No hay vacunas pendientes ni próximas a vencer.";
  document.querySelector("#alerts-table").innerHTML = alerts.map((item) => `<tr><td><span class="status-pill ${item.state}">${stateLabel(item.state)}</span></td><td><div class="pet-cell">${petAvatar(item.pet)}<span><strong>${escapeHtml(item.pet.name)}</strong><small>${escapeHtml(item.pet.species)}</small></span></div></td><td>${escapeHtml(item.vaccine)}</td><td>${escapeHtml(item.pet.owner)}</td><td>${formatDate(item.next)}</td><td><button class="small-action" data-vaccinate="${item.pet.id}">＋ Registrar</button></td></tr>`).join("");
  document.querySelector("#alerts-empty").hidden = alerts.length !== 0;
}
function renderMatrix() {
  const species = document.querySelector("#calendar-species").value;
  const vaccines = SPECIES[species].vaccines;
  const speciesPets = pets.filter((pet) => pet.species === species);
  document.querySelector("#matrix-head").innerHTML = `<th>Mascota</th>${vaccines.map((vaccine) => `<th>${escapeHtml(VACCINES[vaccine].label)}</th>`).join("")}`;
  document.querySelector("#matrix-table").innerHTML = speciesPets.map((pet) => `<tr><td><div class="pet-cell">${petAvatar(pet)}<span><strong>${escapeHtml(pet.name)}</strong><small>${escapeHtml(pet.species)}</small></span></div></td>${vaccines.map((vaccine) => {
    const status = getVaccineState(pet, vaccine);
    return `<td><span class="matrix-cell ${status.state}">${status.doses ? `${status.doses} dosis · ` : ""}${stateLabel(status.state)}</span></td>`;
  }).join("")}</tr>`).join("");
  const emptyState = document.querySelector("#matrix-empty");
  emptyState.textContent = `No hay pacientes registrados de la especie ${species}.`;
  emptyState.hidden = speciesPets.length !== 0;
}
function renderRecentDoses() {
  const recent = pets.flatMap((pet) => pet.doses.map((dose) => ({ pet, ...dose })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  document.querySelector("#recent-dose-table").innerHTML = recent.map((item) => `<tr><td>${formatDate(item.date)}</td><td>${escapeHtml(item.pet.name)}</td><td>${escapeHtml(item.vaccine)}</td><td>${escapeHtml(item.batch || "—")}</td></tr>`).join("");
  document.querySelector("#recent-dose-empty").hidden = recent.length !== 0;
}
function render() {
  renderStats();
  renderSpecies();
  renderHomeAlerts();
  renderPets();
  renderAlerts();
  renderMatrix();
  renderRecentDoses();
}
function showView(name) {
  const valid = ["inicio", "mascotas", "alertas", "calendario"].includes(name) ? name : "inicio";
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === `view-${valid}`));
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === valid));
  document.querySelector("#sidebar").classList.remove("open");
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", "false");
  if (valid !== "inicio") window.scrollTo({ top: 0, behavior: "smooth" });
}
function openPetModal() {
  document.querySelector("#pet-form").reset();
  document.querySelector("#pet-form-message").textContent = "";
  document.querySelector("#pet-modal").showModal();
}
function openVaccineModal(petId) {
  const select = document.querySelector("#vaccine-pet");
  select.innerHTML = pets.map((pet) => `<option value="${pet.id}" ${String(pet.id) === String(petId) ? "selected" : ""}>${escapeHtml(pet.name)} · ${escapeHtml(pet.species)}</option>`).join("");
  document.querySelector("#vaccine-form").reset();
  document.querySelector("#vaccine-form-message").textContent = "";
  select.value = String(petId || (pets[0] && pets[0].id) || "");
  updateVaccineOptions();
  document.querySelector("#vaccine-modal").showModal();
}
function updateVaccineOptions() {
  const pet = pets.find((item) => String(item.id) === document.querySelector("#vaccine-pet").value);
  const select = document.querySelector("#vaccine-type");
  if (!pet) {
    select.innerHTML = `<option value="">Registra una mascota primero</option>`;
    return;
  }
  select.innerHTML = SPECIES[pet.species].vaccines.map((vaccine) => `<option value="${escapeHtml(vaccine)}">${escapeHtml(vaccine)}</option>`).join("");
}
function downloadReport() {
  const lines = ["VETERINARIA CAS - CHUPACA", `REPORTE DE VACUNACIÓN · ${new Date().toLocaleDateString("es-PE")}`, "", `Mascotas registradas: ${pets.length}`, "", "MASCOTA | ESPECIE | DUEÑO | VACUNA | ESTADO | PRÓXIMA DOSIS"];
  pets.forEach((pet) => SPECIES[pet.species].vaccines.forEach((vaccine) => {
    const state = getVaccineState(pet, vaccine);
    lines.push(`${pet.name} | ${pet.species} | ${pet.owner} | ${vaccine} | ${stateLabel(state.state)} | ${formatDate(state.next)}`);
  }));
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "reporte_vacunacion_cas.txt";
  link.click();
  URL.revokeObjectURL(link.href);
}
function exportVaccineCard(petId) {
  const pet = pets.find((item) => String(item.id) === String(petId));
  if (!pet) {
    showToast("No encontramos la ficha de esta mascota.");
    return;
  }
  const vaccineRows = SPECIES[pet.species].vaccines.flatMap((vaccine) => {
    const doses = pet.doses.filter((dose) => dose.vaccine === vaccine).sort((a, b) => a.date.localeCompare(b.date));
    const state = getVaccineState(pet, vaccine);
    if (!doses.length) {
      return [`<tr><td>${escapeHtml(VACCINES[vaccine].label)}</td><td>—</td><td>—</td><td><span class="status pending">Pendiente</span></td></tr>`];
    }
    return doses.map((dose, index) => {
      const latest = index === doses.length - 1;
      const followUp = latest
        ? `${stateLabel(state.state)}${state.next ? ` · próxima: ${formatDate(state.next)}` : ""}`
        : "Aplicada";
      return `<tr><td>${index === 0 ? escapeHtml(VACCINES[vaccine].label) : `${escapeHtml(VACCINES[vaccine].label)} · dosis ${index + 1}`}</td><td>${formatDate(dose.date)}</td><td>${escapeHtml(dose.batch || "—")}</td><td><span class="status ${latest ? state.state : "ok"}">${escapeHtml(followUp)}</span></td></tr>`;
    });
  }).join("");
  const logoUrl = escapeHtml(new URL("assets/cas-logo.png", window.location.href).href);
  const ageYears = Math.floor(pet.age / 12);
  const ageMonths = pet.age % 12;
  const age = ageYears ? `${ageYears} año${ageYears === 1 ? "" : "s"}${ageMonths ? ` y ${ageMonths} meses` : ""}` : `${pet.age} meses`;
  const weight = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 }).format(pet.weight);
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    showToast("El navegador bloqueó el carnet. Permite ventanas emergentes y vuelve a intentarlo.");
    return;
  }
  printWindow.document.write(`<!doctype html>
    <html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Carnet de vacunación - ${escapeHtml(pet.name)}</title>
    <style>
      @page { size: A4; margin: 15mm; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #30362e; font: 12px/1.5 Arial, sans-serif; }
      .card { max-width: 780px; margin: auto; }
      header { display: flex; align-items: center; gap: 16px; padding-bottom: 16px; border-bottom: 2px solid #789272; }
      header img { width: 68px; height: 68px; object-fit: contain; }
      header h1 { margin: 0; color: #587354; font: 25px Georgia, serif; }
      header p, .generated { margin: 4px 0 0; color: #777b70; }
      .generated { margin-left: auto; text-align: right; font-size: 10px; }
      .pet-heading { margin: 22px 0 12px; }
      .pet-heading h2 { margin: 0; font: 29px Georgia, serif; }
      .pet-heading p { margin: 4px 0 0; color: #777b70; }
      .details { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 22px; }
      .detail { padding: 10px 12px; border-radius: 8px; background: #f6f3eb; }
      .detail small { display: block; margin-bottom: 3px; color: #777b70; font-size: 9px; text-transform: uppercase; }
      .detail strong { overflow-wrap: anywhere; }
      h3 { margin: 0 0 9px; font: 19px Georgia, serif; }
      table { width: 100%; border-collapse: collapse; }
      th { padding: 9px 8px; background: #eef1e8; color: #587354; text-align: left; font-size: 9px; text-transform: uppercase; }
      td { padding: 9px 8px; border-bottom: 1px solid #eee9df; vertical-align: top; }
      tr { break-inside: avoid; }
      .status { display: inline-block; padding: 3px 7px; border-radius: 12px; background: #edf2e8; color: #587354; font-size: 9px; }
      .status.due { background: #fbf0d7; color: #987331; }
      .status.overdue { background: #f9e6df; color: #b75540; }
      .status.pending { background: #efedf4; color: #75668e; }
      footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #eee9df; color: #777b70; font-size: 9px; }
      @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
    </style></head><body><main class="card">
    <header><img src="${logoUrl}" alt="Logo Veterinaria CAS"><div><h1>Carnet de vacunación</h1><p>Veterinaria CAS · Chupaca</p></div><p class="generated">Emitido el<br><strong>${new Date().toLocaleDateString("es-PE")}</strong></p></header>
    <section class="pet-heading"><h2>${escapeHtml(SPECIES[pet.species].emoji)} ${escapeHtml(pet.name)}</h2><p>${escapeHtml(pet.species)} · ${escapeHtml(pet.breed || "Mestizo")}</p></section>
    <section class="details">
      <div class="detail"><small>Edad</small><strong>${escapeHtml(age)}</strong></div>
      <div class="detail"><small>Peso</small><strong>${escapeHtml(weight)} kg</strong></div>
      <div class="detail"><small>Responsable</small><strong>${escapeHtml(pet.owner)}</strong></div>
      <div class="detail"><small>DNI</small><strong>${escapeHtml(pet.dni)}</strong></div>
      <div class="detail"><small>Teléfono</small><strong>${escapeHtml(pet.phone)}</strong></div>
      <div class="detail"><small>Dirección</small><strong>${escapeHtml(pet.address || "—")}</strong></div>
    </section>
    <section><h3>Historial de vacunación</h3><table><thead><tr><th>Vacuna</th><th>Fecha aplicada</th><th>Lote</th><th>Seguimiento</th></tr></thead><tbody>${vaccineRows}</tbody></table></section>
    <footer>Este carnet resume las dosis registradas en CAS Vet. Verifica las fechas y el esquema con el profesional veterinario.</footer>
    </main><script>window.addEventListener("load", () => { window.focus(); window.print(); }); window.addEventListener("afterprint", () => window.close());</script></body></html>`);
  printWindow.document.close();
}

document.querySelector("#year").textContent = new Date().getFullYear();
render();
const loginScreen = document.querySelector("#login-screen");
const appShell = document.querySelector("#app-shell");
const authenticated = sessionStorage.getItem("cas-vet-session") === "user";
loginScreen.hidden = authenticated;
appShell.hidden = !authenticated;
document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelectorAll("[data-open-pet]").forEach((button) => button.addEventListener("click", openPetModal));
document.querySelectorAll("[data-close-modal]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelector("#pet-search").addEventListener("input", renderPets);
document.querySelector("#species-filter").addEventListener("change", renderPets);
document.querySelector("#calendar-species").addEventListener("change", renderMatrix);
document.querySelector("#vaccine-pet").addEventListener("change", updateVaccineOptions);
document.querySelector("#export-report").addEventListener("click", downloadReport);
document.querySelector("#login-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const username = document.querySelector("#login-username").value.trim();
  const password = document.querySelector("#login-password").value;
  if (username.toLowerCase() !== "user" || password !== "user") {
    document.querySelector("#login-error").textContent = "Usuario o contraseña incorrectos.";
    document.querySelector("#login-password").select();
    return;
  }
  sessionStorage.setItem("cas-vet-session", "user");
  document.querySelector("#login-error").textContent = "";
  loginScreen.hidden = true;
  appShell.hidden = false;
});
document.querySelector("#toggle-password").addEventListener("click", (event) => {
  const input = document.querySelector("#login-password");
  const visible = input.type === "password";
  input.type = visible ? "text" : "password";
  event.currentTarget.textContent = visible ? "Ocultar" : "Mostrar";
  event.currentTarget.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
});
document.querySelectorAll("#logout, [data-logout]").forEach((button) => button.addEventListener("click", () => {
  sessionStorage.removeItem("cas-vet-session");
  appShell.hidden = true;
  loginScreen.hidden = false;
  document.querySelector("#login-password").value = "";
  document.querySelector("#login-username").focus();
}));
document.querySelector("#search-focus").addEventListener("click", () => {
  showView("mascotas");
  window.setTimeout(() => document.querySelector("#pet-search").focus(), 0);
});
document.querySelector("#menu-toggle").addEventListener("click", (event) => {
  const sidebar = document.querySelector("#sidebar");
  const open = sidebar.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(open));
});
document.querySelector("#pet-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  if (pets.some((pet) => pet.dni === data.get("dni") && pet.name.toLocaleLowerCase("es") === data.get("name").toString().trim().toLocaleLowerCase("es"))) {
    document.querySelector("#pet-form-message").textContent = "Ya existe una mascota con ese nombre y el mismo DNI de su familia.";
    return;
  }
  const pet = {
    id: Date.now(),
    name: data.get("name").toString().trim(),
    species: data.get("species").toString(),
    breed: data.get("breed").toString().trim() || "Mestizo",
    age: Number(data.get("age")),
    weight: Number(data.get("weight")),
    owner: data.get("owner").toString().trim(),
    dni: data.get("dni").toString(),
    phone: data.get("phone").toString(),
    address: data.get("address").toString().trim(),
    doses: []
  };
  pets.push(pet);
  if (!savePets()) {
    pets.pop();
    return;
  }
  form.closest("dialog").close();
  showView("mascotas");
  render();
  showToast(`${pet.name} ya forma parte de CAS Vet.`);
});
document.querySelector("#vaccine-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const pet = pets.find((item) => String(item.id) === data.get("pet"));
  if (!pet) {
    document.querySelector("#vaccine-form-message").textContent = "No encontramos esa mascota. Cierra y vuelve a intentarlo.";
    return;
  }
  pet.doses.push({ vaccine: data.get("vaccine").toString(), date: data.get("date").toString(), batch: data.get("batch").toString().trim() });
  if (!savePets()) {
    pet.doses.pop();
    return;
  }
  form.closest("dialog").close();
  render();
  showToast(`Vacuna registrada para ${pet.name}.`);
});
document.addEventListener("click", (event) => {
  const cardButton = event.target.closest("[data-carnet]");
  if (cardButton) {
    exportVaccineCard(cardButton.dataset.carnet);
    return;
  }
  const vaccineButton = event.target.closest("[data-vaccinate]");
  if (vaccineButton) {
    openVaccineModal(Number(vaccineButton.dataset.vaccinate));
    return;
  }
  const removeButton = event.target.closest("[data-remove]");
  if (removeButton) {
    const pet = pets.find((item) => String(item.id) === removeButton.dataset.remove);
    if (!pet || !window.confirm(`¿Dar de baja a ${pet.name}? Se quitará su ficha de este navegador.`)) return;
    const index = pets.indexOf(pet);
    pets.splice(index, 1);
    if (!savePets()) pets.splice(index, 0, pet);
    else {
      render();
      showToast(`La ficha de ${pet.name} fue dada de baja.`);
    }
  }
});
document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
}));
