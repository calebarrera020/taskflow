import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { createClient } from "@supabase/supabase-js";

const $ = (id) => document.getElementById(id);
const SUPABASE_URL = "https://avjmbfekhxizwdznwcjr.supabase.co";
const SUPABASE_KEY = "sb_publishable_F5IDP7BsLwCSLVa_pxbJwQ_rSu2jKwp";
const state = { supabase: null, tasks: [], filter: "all", dateFilter: "all", sort: "newest", authMode: "login", editingId: null };
const priorityLabels = { Low: "Baja", Medium: "Media", High: "Alta" };
const categoryLabels = { Work: "Trabajo", Personal: "Personal", Study: "Estudio", Other: "Otra" };

function toast(message) { const el = $("toast"); el.textContent = message; el.classList.add("show"); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 3200); }
function setView(view) { $("authPanel").classList.toggle("hidden", view !== "auth"); $("appPanel").classList.toggle("hidden", view !== "app"); $("logoutButton").classList.toggle("hidden", view !== "app"); }
function connectSupabase(url, key) {
  state.supabase = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  state.supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session) setView("auth");
  });
}
const NOTIFICATION_MAP_KEY = "taskflow.notificationIds";
function loadNotificationMap() { try { return JSON.parse(localStorage.getItem(NOTIFICATION_MAP_KEY) || "{}") || {}; } catch (_) { return {}; } }
function saveNotificationMap(map) { try { localStorage.setItem(NOTIFICATION_MAP_KEY, JSON.stringify(map)); } catch (_) { /* sin almacenamiento */ } }
function notificationId(taskId) {
  const key = String(taskId);
  const map = loadNotificationMap();
  if (map[key]) return Number(map[key]);
  const used = new Set(Object.values(map).map(Number));
  let candidate = 1;
  while (used.has(candidate)) candidate += 1;
  map[key] = candidate;
  saveNotificationMap(map);
  return candidate;
}
function releaseNotificationId(taskId) {
  const key = String(taskId);
  const map = loadNotificationMap();
  if (!map[key]) return;
  delete map[key];
  saveNotificationMap(map);
}

async function ensureNotificationPermission() {
  if (!Capacitor.isNativePlatform()) return false;
  let permission = await LocalNotifications.checkPermissions();
  if (permission.display !== "granted") permission = await LocalNotifications.requestPermissions();
  if (permission.display !== "granted") return false;
  const exact = await LocalNotifications.checkExactNotificationSetting();
  if (exact.exact_alarm !== "granted") {
    toast("Activa 'Alarmas y recordatorios' para avisos puntuales");
    await LocalNotifications.changeExactNotificationSetting();
    return false;
  }
  return true;
}

async function scheduleReminder(task, overrideDate = null) {
  if ((!task.reminder_at && !overrideDate) || task.completed || !Capacitor.isNativePlatform()) return;
  const at = overrideDate || new Date(task.reminder_at);
  if (at <= new Date() || !await ensureNotificationPermission()) return;
  const id = notificationId(task.id);
  await LocalNotifications.cancel({ notifications: [{ id }] });
  await LocalNotifications.schedule({ notifications: [{ id, title: "Recordatorio de TaskFlow", body: task.title,
    channelId: "taskflow-reminders", actionTypeId: "TASK_ACTIONS", schedule: { at, allowWhileIdle: true }, extra: { taskId: task.id } }] });
}

async function cancelReminder(taskId) {
  if (!Capacitor.isNativePlatform()) return;
  const map = loadNotificationMap();
  const existing = map[String(taskId)];
  if (!existing) return;
  await LocalNotifications.cancel({ notifications: [{ id: Number(existing) }] });
  releaseNotificationId(taskId);
}
async function loadTasks() {
  const { data, error } = await state.supabase.from("tasks").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  state.tasks = data || [];
  render();
}
async function syncReminders() {
  await Promise.all(state.tasks.filter((task) => !task.completed && task.reminder_at).map((task) => scheduleReminder(task)));
}
function localDateTimeValue(value) { if (!value) return ""; const date = new Date(value); const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 16); }

function render() {
  const search = $("searchInput").value.trim().toLowerCase();
  const now = new Date(); const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()); const endToday = new Date(startToday); endToday.setDate(endToday.getDate() + 1);
  const matchesDate = (task) => {
    if (state.dateFilter === "all") return true;
    if (!task.reminder_at) return false;
    const reminder = new Date(task.reminder_at);
    if (state.dateFilter === "today") return reminder >= startToday && reminder < endToday;
    if (state.dateFilter === "upcoming") return reminder >= endToday && !task.completed;
    return reminder < now && !task.completed;
  };
  const priorityWeight = { High: 3, Medium: 2, Low: 1 };
  const visible = state.tasks.filter((task) => task.title.toLowerCase().includes(search)
    && (state.filter === "all" || (state.filter === "pending" ? !task.completed : task.completed)) && matchesDate(task));
  visible.sort((a, b) => {
    if (state.sort === "priority") return (priorityWeight[b.priority] || 0) - (priorityWeight[a.priority] || 0);
    if (state.sort === "reminder") return (a.reminder_at ? new Date(a.reminder_at).getTime() : Number.MAX_SAFE_INTEGER) - (b.reminder_at ? new Date(b.reminder_at).getTime() : Number.MAX_SAFE_INTEGER);
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  $("taskList").replaceChildren(...visible.map((task) => {
    const li = document.createElement("li"); const overdue = task.reminder_at && !task.completed && new Date(task.reminder_at) < now; li.className = `task ${overdue ? "overdue" : ""}`;
    const check = document.createElement("button"); check.type = "button"; check.textContent = task.completed ? "✓" : "○"; check.setAttribute("aria-label", "Cambiar estado"); check.onclick = () => toggleTask(task);
    const info = document.createElement("div"); const title = document.createElement("div"); title.className = `task-title ${task.completed ? "done" : ""}`; title.textContent = task.title;
    const meta = document.createElement("div"); meta.className = "meta";
    [priorityLabels[task.priority] || task.priority, categoryLabels[task.category] || task.category, task.reminder_at ? new Date(task.reminder_at).toLocaleString() : "Sin recordatorio", overdue ? "Vencida" : null].filter(Boolean).forEach((value) => { const span = document.createElement("span"); span.className = `pill ${value === "Vencida" ? "overdue-pill" : ""}`; span.textContent = value; meta.append(span); });
    info.append(title, meta); const actions = document.createElement("div"); actions.className = "task-actions";
    const edit = document.createElement("button"); edit.type = "button"; edit.textContent = "Editar"; edit.onclick = () => beginEdit(task);
    const del = document.createElement("button"); del.type = "button"; del.className = "danger"; del.textContent = "Eliminar"; del.onclick = () => deleteTask(task);
    actions.append(edit, del); li.append(check, info, actions); return li;
  }));
  $("emptyState").classList.toggle("hidden", visible.length !== 0);
  const completed = state.tasks.filter((task) => task.completed).length;
  $("stats").textContent = `${state.tasks.length - completed} pendientes · ${completed} terminadas`;
}

function beginEdit(task) { state.editingId = task.id; $("taskInput").value = task.title; $("reminderInput").value = localDateTimeValue(task.reminder_at); $("priorityInput").value = task.priority; $("categoryInput").value = task.category; $("saveTaskButton").textContent = "Guardar cambios"; $("cancelEditButton").classList.remove("hidden"); $("taskInput").focus(); window.scrollTo({ top: 0, behavior: "smooth" }); }
function endEdit() { state.editingId = null; $("taskForm").reset(); $("saveTaskButton").textContent = "Agregar tarea"; $("cancelEditButton").classList.add("hidden"); }
async function toggleTask(task) {
  const completed = !task.completed;
  const { error } = await state.supabase.from("tasks").update({ completed }).eq("id", task.id);
  if (error) return toast(error.message);
  if (completed) await cancelReminder(task.id);
  else await scheduleReminder({ ...task, completed: false });
  try { await loadTasks(); } catch (error) { toast(error.message); }
}
async function deleteTask(task) { if (!confirm(`¿Eliminar “${task.title}”?`)) return; const { error } = await state.supabase.from("tasks").delete().eq("id", task.id); if (error) return toast(error.message); await cancelReminder(task.id); if (state.editingId === task.id) endEdit(); try { await loadTasks(); } catch (error) { toast(error.message); } toast("Tarea eliminada"); }

async function configureNativeNotifications() {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.createChannel({ id: "taskflow-reminders", name: "Recordatorios", description: "Alarmas de las tareas de TaskFlow", importance: 5, visibility: 1, vibration: true });
  await LocalNotifications.registerActionTypes({ types: [{ id: "TASK_ACTIONS", actions: [{ id: "COMPLETE", title: "Completar" }, { id: "SNOOZE", title: "Posponer 5 min" }] }] });
  await LocalNotifications.addListener("localNotificationActionPerformed", async ({ actionId, notification }) => {
    const taskId = notification.extra?.taskId;
    if (!state.supabase) connectSupabase(SUPABASE_URL, SUPABASE_KEY);
    if (!taskId || !state.supabase) return;
    if (actionId === "COMPLETE") { const { error } = await state.supabase.from("tasks").update({ completed: true }).eq("id", taskId); if (!error) { await cancelReminder(taskId); await loadTasks(); toast("Tarea completada"); } }
    if (actionId === "SNOOZE") { const reminderAt = new Date(Date.now() + 5 * 60000); const { data, error } = await state.supabase.from("tasks").update({ reminder_at: reminderAt.toISOString() }).eq("id", taskId).select().single(); if (!error) { await scheduleReminder(data, reminderAt); await loadTasks(); toast("Recordatorio pospuesto 5 minutos"); } }
  });
}

function setAuthMode(mode) { state.authMode = mode; $("loginTab").classList.toggle("active", mode === "login"); $("registerTab").classList.toggle("active", mode === "register"); $("authButton").textContent = mode === "login" ? "Ingresar" : "Crear cuenta"; $("password").autocomplete = mode === "login" ? "current-password" : "new-password"; }
$("loginTab").onclick = () => setAuthMode("login"); $("registerTab").onclick = () => setAuthMode("register");
$("authForm").onsubmit = async (event) => { event.preventDefault(); const credentials = { email: $("email").value.trim(), password: $("password").value }; const result = state.authMode === "register" ? await state.supabase.auth.signUp(credentials) : await state.supabase.auth.signInWithPassword(credentials); if (result.error) return toast(result.error.message); if (state.authMode === "register" && !result.data.session) { toast("Cuenta creada. Confirma tu correo antes de ingresar."); setAuthMode("login"); return; } setView("app"); await loadTasks(); await syncReminders(); };

$("taskForm").onsubmit = async (event) => {
  event.preventDefault(); const reminder = $("reminderInput").value;
  if (reminder && new Date(reminder) <= new Date()) return toast("El recordatorio debe ser una fecha futura");
  const values = { title: $("taskInput").value.trim(), priority: $("priorityInput").value, category: $("categoryInput").value, reminder_at: reminder ? new Date(reminder).toISOString() : null };
  let data; let error;
  if (state.editingId) { ({ data, error } = await state.supabase.from("tasks").update(values).eq("id", state.editingId).select().single()); if (!error) await cancelReminder(state.editingId); }
  else { const { data: { user } } = await state.supabase.auth.getUser(); if (!user) return setView("auth"); ({ data, error } = await state.supabase.from("tasks").insert({ ...values, user_id: user.id }).select().single()); }
  if (error) return toast(error.message);
  await scheduleReminder(data); const edited = Boolean(state.editingId); endEdit(); await loadTasks(); toast(edited ? "Tarea actualizada" : "Tarea agregada");
};

$("cancelEditButton").onclick = endEdit; $("searchInput").oninput = render; $("sortInput").onchange = (event) => { state.sort = event.target.value; render(); };
document.querySelectorAll(".filter").forEach((button) => button.onclick = () => { state.filter = button.dataset.filter; document.querySelectorAll(".filter").forEach((item) => item.classList.toggle("active", item === button)); render(); });
document.querySelectorAll(".date-filter").forEach((button) => button.onclick = () => { state.dateFilter = button.dataset.dateFilter; document.querySelectorAll(".date-filter").forEach((item) => item.classList.toggle("active", item === button)); render(); });
$("logoutButton").onclick = async () => { await state.supabase.auth.signOut(); setView("auth"); };

async function start() {
  await configureNativeNotifications();
  connectSupabase(SUPABASE_URL, SUPABASE_KEY);
  const { data: { session } } = await state.supabase.auth.getSession();
  if (!session) return setView("auth");
  setView("app");
  try {
    await loadTasks();
    await syncReminders();
  } catch (error) {
    toast(error.message);
  }
}
start();
