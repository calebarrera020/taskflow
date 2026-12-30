import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { createClient } from "@supabase/supabase-js";

const $ = (id) => document.getElementById(id);
const SUPABASE_URL = "https://avjmbfekhxizwdznwcjr.supabase.co";
const SUPABASE_KEY = "sb_publishable_F5IDP7BsLwCSLVa_pxbJwQ_rSu2jKwp";
const RESET_REDIRECT = "https://calebarrera020.github.io/taskflow/auth/reset.html";

const state = {
  supabase: null,
  tasks: [],
  filter: "all",
  dateFilter: "all",
  sort: localStorage.getItem("taskflow.sort") || "newest",
  authMode: "login",
  editingId: null,
  user: null
};

const priorityLabels = { Low: "Baja", Medium: "Media", High: "Alta" };
const categoryLabels = { Work: "Trabajo", Personal: "Personal", Study: "Estudio", Other: "Otra" };
const priorityWeight = { High: 3, Medium: 2, Low: 1 };

const AUTH_MESSAGES = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  email_not_confirmed: "Confirma tu correo antes de ingresar. Revisa tu bandeja de entrada.",
  email_exists: "Ya existe una cuenta con ese correo.",
  user_already_exists: "Ya existe una cuenta con ese correo.",
  weak_password: "La contraseña es demasiado débil. Usa al menos 8 caracteres.",
  over_email_send_rate_limit: "Pediste demasiados correos. Espera unos minutos.",
  over_request_rate_limit: "Demasiados intentos. Espera un momento.",
  same_password: "La nueva contraseña debe ser diferente a la anterior.",
  session_expired: "Tu sesión caducó. Vuelve a iniciar sesión."
};

function toast(message) {
  const element = $("toast");
  if (!element) return;
  if (typeof element.show === "function") {
    element.show(message);
    return;
  }
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove("show"), 3400);
}

function askConfirm(message, { heading = "Confirmar" } = {}) {
  const dialog = $("confirmDialog");
  if (!dialog || typeof dialog.close !== "function") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      dialog.removeEventListener("close", onClose);
      document.removeEventListener("keydown", onKeydown, true);
      resolve(value);
    };
    const onClose = (event) => finish(Boolean(event.detail && event.detail.reason === "confirm"));
    const onKeydown = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      dialog.close("cancel");
    };
    dialog.setAttribute("heading", heading);
    dialog.setAttribute("message", message);
    dialog.addEventListener("close", onClose);
    document.addEventListener("keydown", onKeydown, true);
    if (!dialog.hasAttribute("open")) dialog.setAttribute("open", "");
  });
}

function authErrorMessage(error) {
  if (!error) return "Ocurrió un error inesperado.";
  return AUTH_MESSAGES[error.code] || error.message || "Ocurrió un error inesperado.";
}

function setBusy(button, busy, busyLabel) {
  if (!button) return;
  if (busy) {
    button.dataset.idleLabel = button.textContent;
    button.disabled = true;
    button.textContent = busyLabel;
  } else {
    button.disabled = false;
    if (button.dataset.idleLabel) button.textContent = button.dataset.idleLabel;
  }
}

function showAuthMessage(text, type) {
  const element = $("authMessage");
  element.textContent = text;
  element.classList.remove("hidden", "error", "success");
  element.classList.add(type === "success" ? "success" : "error");
}

function hideAuthMessage() {
  $("authMessage").classList.add("hidden");
}

function setView(view) {
  $("authPanel").classList.toggle("hidden", view !== "auth");
  $("appPanel").classList.toggle("hidden", view !== "app");
  $("accountButton").classList.toggle("hidden", view !== "app");
  if (view === "auth") {
    $("welcome").textContent = "Organiza tu tiempo y recibe recordatorios.";
  }
}

function connectSupabase() {
  state.supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });
  state.supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session) {
      state.user = null;
      setView("auth");
      return;
    }
    state.user = session.user;
  });
}

/* ---------- Recordatorios ---------- */

const NOTIFICATION_MAP_KEY = "taskflow.notificationIds";

function loadNotificationMap() {
  try {
    return JSON.parse(localStorage.getItem(NOTIFICATION_MAP_KEY) || "{}") || {};
  } catch (_) {
    return {};
  }
}

function saveNotificationMap(map) {
  try {
    localStorage.setItem(NOTIFICATION_MAP_KEY, JSON.stringify(map));
  } catch (_) {
    /* sin almacenamiento */
  }
}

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
  await LocalNotifications.schedule({
    notifications: [{
      id,
      title: "Recordatorio de TaskFlow",
      body: task.title,
      channelId: "taskflow-reminders",
      actionTypeId: "TASK_ACTIONS",
      schedule: { at, allowWhileIdle: true },
      extra: { taskId: task.id }
    }]
  });
}

async function cancelReminder(taskId) {
  if (!Capacitor.isNativePlatform()) return;
  const existing = loadNotificationMap()[String(taskId)];
  if (!existing) return;
  await LocalNotifications.cancel({ notifications: [{ id: Number(existing) }] });
  releaseNotificationId(taskId);
}

async function cancelAllReminders() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications && notifications.length) {
      await LocalNotifications.cancel({ notifications: notifications.map((item) => ({ id: item.id })) });
    }
    saveNotificationMap({});
  } catch (_) {
    /* ignorar */
  }
}

async function configureNativeNotifications() {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.createChannel({
    id: "taskflow-reminders",
    name: "Recordatorios",
    description: "Alarmas de las tareas de TaskFlow",
    importance: 5,
    visibility: 1,
    vibration: true
  });
  await LocalNotifications.registerActionTypes({
    types: [{ id: "TASK_ACTIONS", actions: [{ id: "COMPLETE", title: "Completar" }, { id: "SNOOZE", title: "Posponer 5 min" }] }]
  });
  await LocalNotifications.addListener("localNotificationActionPerformed", async ({ actionId, notification }) => {
    const taskId = notification.extra?.taskId;
    if (!taskId || !state.supabase) return;
    if (actionId === "COMPLETE") {
      const { error } = await state.supabase.from("tasks").update({ completed: true }).eq("id", taskId);
      if (!error) {
        await cancelReminder(taskId);
        await loadTasks();
        toast("Tarea completada");
      }
    }
    if (actionId === "SNOOZE") {
      const reminderAt = new Date(Date.now() + 5 * 60000);
      const { data, error } = await state.supabase
        .from("tasks")
        .update({ reminder_at: reminderAt.toISOString() })
        .eq("id", taskId)
        .select()
        .single();
      if (!error) {
        await scheduleReminder(data, reminderAt);
        await loadTasks();
        toast("Recordatorio pospuesto 5 minutos");
      }
    }
  });
}

/* ---------- Datos y tareas ---------- */

async function loadTasks() {
  const { data, error } = await state.supabase.from("tasks").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  state.tasks = data || [];
  render();
}

async function syncReminders() {
  await Promise.all(
    state.tasks.filter((task) => !task.completed && task.reminder_at).map((task) => scheduleReminder(task))
  );
}

function isOverdue(task) {
  return Boolean(task.reminder_at) && !task.completed && new Date(task.reminder_at) < new Date();
}

function formatReminder(value) {
  if (!value) return "Sin recordatorio";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin recordatorio";

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startTomorrow = new Date(startToday);
  startTomorrow.setDate(startTomorrow.getDate() + 1);
  const startDayAfter = new Date(startTomorrow);
  startDayAfter.setDate(startDayAfter.getDate() + 1);

  const time = date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  if (date >= startToday && date < startTomorrow) return `Hoy, ${time}`;
  if (date >= startTomorrow && date < startDayAfter) return `Mañana, ${time}`;
  return date.toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function toLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function matchesDate(task) {
  if (state.dateFilter === "all") return true;
  if (!task.reminder_at) return false;

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endToday = new Date(startToday);
  endToday.setDate(endToday.getDate() + 1);
  const reminder = new Date(task.reminder_at);

  if (state.dateFilter === "today") return reminder >= startToday && reminder < endToday;
  if (state.dateFilter === "upcoming") return reminder >= endToday && !task.completed;
  return reminder < now && !task.completed;
}

function updateCounts() {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endToday = new Date(startToday);
  endToday.setDate(endToday.getDate() + 1);

  const counts = {
    all: state.tasks.length,
    pending: state.tasks.filter((task) => !task.completed).length,
    completed: state.tasks.filter((task) => task.completed).length,
    today: state.tasks.filter((task) => task.reminder_at
      && new Date(task.reminder_at) >= startToday
      && new Date(task.reminder_at) < endToday).length,
    upcoming: state.tasks.filter((task) => task.reminder_at
      && new Date(task.reminder_at) >= endToday
      && !task.completed).length,
    overdue: state.tasks.filter(isOverdue).length
  };

  document.querySelectorAll("[data-count]").forEach((element) => {
    element.textContent = counts[element.dataset.count] ?? 0;
  });
}

function taskElement(task) {
  const overdue = isOverdue(task);
  const item = document.createElement("li");
  item.className = `task${overdue ? " overdue" : ""}`;

  const check = document.createElement("sakuga-checkbox");
  if (task.completed) check.setAttribute("checked", "");
  const checkLabel = document.createElement("span");
  checkLabel.className = "sr-only";
  checkLabel.textContent = task.completed ? "Marcar como pendiente" : "Marcar como terminada";
  check.append(checkLabel);
  check.addEventListener("change", () => toggleTask(task));

  const info = document.createElement("div");

  const title = document.createElement("div");
  title.className = `task-title${task.completed ? " done" : ""}`;
  title.textContent = task.title;
  title.tabIndex = 0;
  title.setAttribute("role", "button");
  title.setAttribute("aria-label", "Cambiar estado de la tarea");
  title.onclick = () => toggleTask(task);
  title.onkeydown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleTask(task);
    }
  };

  const meta = document.createElement("div");
  meta.className = "meta";

  const priority = document.createElement("span");
  priority.className = `pill priority-${task.priority || "Low"}`;
  priority.textContent = priorityLabels[task.priority] || task.priority;

  const category = document.createElement("span");
  category.className = "pill";
  category.textContent = categoryLabels[task.category] || task.category;

  const date = document.createElement("span");
  date.className = `pill${overdue ? " overdue-pill" : ""}`;
  date.textContent = formatReminder(task.reminder_at);

  meta.append(priority, category, date);
  if (overdue) {
    const overduePill = document.createElement("span");
    overduePill.className = "pill overdue-pill";
    overduePill.textContent = "Vencida";
    meta.append(overduePill);
  }

  info.append(title, meta);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const edit = document.createElement("button");
  edit.type = "button";
  edit.textContent = "Editar";
  edit.setAttribute("aria-label", `Editar ${task.title}`);
  edit.onclick = () => beginEdit(task);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "danger";
  remove.textContent = "Eliminar";
  remove.setAttribute("aria-label", `Eliminar ${task.title}`);
  remove.onclick = () => deleteTask(task);

  actions.append(edit, remove);
  item.append(check, info, actions);
  return item;
}

function render() {
  const search = $("searchInput").value.trim().toLowerCase();
  const visible = state.tasks.filter((task) => {
    const statusOk = state.filter === "all"
      || (state.filter === "pending" ? !task.completed : task.completed);
    return statusOk && task.title.toLowerCase().includes(search) && matchesDate(task);
  });

  visible.sort((a, b) => {
    if (state.sort === "priority") return (priorityWeight[b.priority] || 0) - (priorityWeight[a.priority] || 0);
    if (state.sort === "reminder") {
      const aTime = a.reminder_at ? new Date(a.reminder_at).getTime() : Number.MAX_SAFE_INTEGER;
      const bTime = b.reminder_at ? new Date(b.reminder_at).getTime() : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  $("taskList").replaceChildren(...visible.map(taskElement));

  const empty = $("emptyState");
  empty.classList.toggle("hidden", visible.length !== 0);
  if (visible.length === 0) {
    $("emptyText").textContent = state.tasks.length === 0
      ? "Aún no tienes tareas. Escribe una arriba y pulsa «Agregar tarea»."
      : "Ninguna tarea coincide con el filtro o la búsqueda.";
  }

  const completed = state.tasks.filter((task) => task.completed).length;
  $("stats").textContent = `${state.tasks.length - completed} pendientes · ${completed} terminadas`;
  updateCounts();
}

function beginEdit(task) {
  state.editingId = task.id;
  $("taskInput").value = task.title;
  $("reminderInput").value = toLocalInput(task.reminder_at);
  $("priorityInput").value = task.priority;
  $("categoryInput").value = task.category;
  $("saveTaskButton").textContent = "Guardar cambios";
  $("cancelEditButton").classList.remove("hidden");
  $("taskInput").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function endEdit() {
  state.editingId = null;
  $("taskForm").reset();
  $("saveTaskButton").textContent = "Agregar tarea";
  $("cancelEditButton").classList.add("hidden");
}

async function toggleTask(task) {
  const completed = !task.completed;
  const { error } = await state.supabase.from("tasks").update({ completed }).eq("id", task.id);
  if (error) return toast(error.message);
  if (completed) await cancelReminder(task.id);
  else await scheduleReminder({ ...task, completed: false });
  try {
    await loadTasks();
  } catch (error) {
    toast(error.message);
  }
  toast(completed
    ? "Tarea terminada. Se queda en tu lista hasta que tú la borres."
    : "Tarea marcada como pendiente");
}

async function deleteTask(task) {
  const ok = await askConfirm(`¿Eliminar «${task.title}»?\n\nEsta acción no se puede deshacer.`, { heading: "Eliminar tarea" });
  if (!ok) return;
  const { error } = await state.supabase.from("tasks").delete().eq("id", task.id);
  if (error) return toast(error.message);
  await cancelReminder(task.id);
  if (state.editingId === task.id) endEdit();
  try {
    await loadTasks();
  } catch (error) {
    toast(error.message);
  }
  toast("Tarea eliminada");
}

/* ---------- Autenticación ---------- */

function initPasswordToggles() {
  document.querySelectorAll(".reveal").forEach((button) => {
    button.onclick = () => {
      const input = $(button.dataset.target);
      if (!input) return;
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      button.textContent = showing ? "Ver" : "Ocultar";
      button.setAttribute("aria-label", showing ? "Mostrar contraseña" : "Ocultar contraseña");
    };
  });
}

function setAuthMode(mode) {
  state.authMode = mode;
  const recovering = mode === "recover";

  $("loginTab").classList.toggle("active", mode === "login");
  $("registerTab").classList.toggle("active", mode === "register");
  document.querySelector(".tabs").classList.toggle("hidden", recovering);
  $("passwordLabel").classList.toggle("hidden", recovering);
  $("confirmLabel").classList.toggle("hidden", mode !== "register");
  $("password").required = !recovering;
  $("confirmPassword").required = mode === "register";
  $("password").autocomplete = mode === "login" ? "current-password" : "new-password";
  $("authButton").textContent = recovering ? "Enviar enlace" : mode === "login" ? "Ingresar" : "Crear cuenta";
  $("forgotButton").classList.toggle("hidden", mode !== "login");
  $("backButton").classList.toggle("hidden", !recovering);
  hideAuthMessage();
}

async function enterApp(session) {
  state.user = session?.user || null;
  if (!state.user) return setView("auth");
  $("welcome").textContent = state.user.email || "";
  $("accountEmail").textContent = state.user.email || "";
  setView("app");
  try {
    await loadTasks();
    await syncReminders();
  } catch (error) {
    toast(error.message);
  }
}

function initAuth() {
  $("loginTab").onclick = () => setAuthMode("login");
  $("registerTab").onclick = () => setAuthMode("register");
  $("forgotButton").onclick = () => setAuthMode("recover");
  $("backButton").onclick = () => setAuthMode("login");

  $("authForm").onsubmit = async (event) => {
    event.preventDefault();
    hideAuthMessage();

    const email = $("email").value.trim();
    if (!email) return showAuthMessage("Escribe tu correo electrónico.", "error");

    const button = $("authButton");

    if (state.authMode === "recover") {
      setBusy(button, true, "Enviando…");
      const { error } = await state.supabase.auth.resetPasswordForEmail(email, { redirectTo: RESET_REDIRECT });
      setBusy(button, false);
      if (error) return showAuthMessage(authErrorMessage(error), "error");
      return showAuthMessage("Si el correo está registrado, recibirás un enlace para crear una contraseña nueva.", "success");
    }

    const password = $("password").value;
    if (password.length < 8) return showAuthMessage("La contraseña debe tener al menos 8 caracteres.", "error");
    if (state.authMode === "register" && password !== $("confirmPassword").value) {
      return showAuthMessage("Las contraseñas no coinciden.", "error");
    }

    setBusy(button, true, state.authMode === "login" ? "Ingresando…" : "Creando cuenta…");
    const result = state.authMode === "register"
      ? await state.supabase.auth.signUp({ email, password })
      : await state.supabase.auth.signInWithPassword({ email, password });
    setBusy(button, false);

    if (result.error) return showAuthMessage(authErrorMessage(result.error), "error");

    if (state.authMode === "register" && !result.data.session) {
      const alreadyExists = result.data.user
        && Array.isArray(result.data.user.identities)
        && result.data.user.identities.length === 0;
      if (alreadyExists) return showAuthMessage("Ya existe una cuenta con ese correo. Inicia sesión.", "error");
      $("authForm").reset();
      setAuthMode("login");
      return showAuthMessage("Cuenta creada. Revisa tu correo para confirmarla antes de ingresar.", "success");
    }

    await enterApp(result.data.session);
  };
}

function initAccount() {
  const dialog = $("accountDialog");
  $("accountButton").onclick = () => {
    $("accountEmail").textContent = state.user?.email || "";
    dialog.showModal();
  };
  $("closeAccountButton").onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog) dialog.close();
  };

  $("passwordForm").onsubmit = async (event) => {
    event.preventDefault();
    const password = $("newPassword").value;
    if (password.length < 8) return toast("La contraseña debe tener al menos 8 caracteres");
    if (password !== $("newPassword2").value) return toast("Las contraseñas no coinciden");

    const button = event.target.querySelector('button[type="submit"]');
    setBusy(button, true, "Guardando…");
    const { error } = await state.supabase.auth.updateUser({ password });
    setBusy(button, false);

    if (error) return toast(authErrorMessage(error));
    $("passwordForm").reset();
    toast("Contraseña actualizada");
  };

  $("logoutButton").onclick = async () => {
    await cancelAllReminders();
    await state.supabase.auth.signOut();
    dialog.close();
    setAuthMode("login");
    setView("auth");
  };
}

function initTaskUi() {
  $("taskForm").onsubmit = async (event) => {
    event.preventDefault();
    if (!state.user) return setView("auth");

    const reminder = $("reminderInput").value;
    const values = {
      title: $("taskInput").value.trim(),
      priority: $("priorityInput").value,
      category: $("categoryInput").value,
      reminder_at: reminder ? new Date(reminder).toISOString() : null
    };

    if (!values.title) return toast("Escribe una tarea primero");

    let data;
    let error;
    if (state.editingId) {
      ({ data, error } = await state.supabase.from("tasks").update(values).eq("id", state.editingId).select().single());
      if (!error) await cancelReminder(state.editingId);
    } else {
      ({ data, error } = await state.supabase.from("tasks").insert({ ...values, user_id: state.user.id }).select().single());
    }

    if (error) return toast(error.message);
    await scheduleReminder(data);
    const edited = Boolean(state.editingId);
    endEdit();
    await loadTasks();
    $("saveTaskButton").done?.();
    toast(edited ? "Tarea actualizada" : "Tarea agregada");
  };

  $("taskForm").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing || event.target.tagName !== "INPUT") return;
    event.preventDefault();
    $("taskForm").requestSubmit();
  });

  $("cancelEditButton").onclick = endEdit;
  $("searchInput").oninput = render;

  $("sortInput").value = state.sort;
  $("sortInput").onchange = (event) => {
    state.sort = event.target.value;
    localStorage.setItem("taskflow.sort", state.sort);
    render();
  };

  const statusValues = ["all", "pending", "completed"];
  $("statusFilter").addEventListener("change", (event) => {
    state.filter = statusValues[event.detail?.index] || "all";
    render();
  });

  document.querySelectorAll(".date-filter").forEach((button) => {
    button.onclick = () => {
      state.dateFilter = button.dataset.dateFilter;
      document.querySelectorAll(".date-filter").forEach((item) => item.classList.toggle("active", item === button));
      render();
    };
  });

  $("clearCompletedButton").addEventListener("confirm", async () => {
    const button = $("clearCompletedButton");
    const completed = state.tasks.filter((task) => task.completed).length;
    if (!completed) {
      button.reset?.();
      return toast("No hay tareas terminadas");
    }
    const ok = await askConfirm(`Se eliminarán ${completed} tarea(s) terminada(s).\n\nLas tareas terminadas se conservan hasta que tú decidas borrarlas. Esta acción no se puede deshacer.\n\n¿Continuar?`, { heading: "Borrar terminadas" });
    if (!ok) {
      button.reset?.();
      return;
    }

    const { error } = await state.supabase.from("tasks").delete().eq("completed", true);
    if (error) {
      button.reset?.();
      return toast(error.message);
    }
    await Promise.all(state.tasks.filter((task) => task.completed).map((task) => cancelReminder(task.id)));
    await loadTasks();
    toast("Tareas terminadas eliminadas");
    setTimeout(() => button.reset?.(), 900);
  });
}

async function start() {
  await configureNativeNotifications();
  connectSupabase();
  initPasswordToggles();
  initAuth();
  initAccount();
  initTaskUi();
  setAuthMode("login");

  const { data: { session } } = await state.supabase.auth.getSession();
  if (!session) return setView("auth");
  await enterApp(session);
}

start();
