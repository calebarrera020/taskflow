(async () => {
    const $ = (id) => document.getElementById(id);
    const state = {
        tasks: [],
        filter: "all",
        dateFilter: "all",
        sort: localStorage.getItem("taskflow.sort") || "newest",
        editingId: null,
        user: null
    };

    const priorityLabels = { Low: "Baja", Medium: "Media", High: "Alta" };
    const categoryLabels = { Work: "Trabajo", Personal: "Personal", Study: "Estudio", Other: "Otra" };
    const priorityWeight = { High: 3, Medium: 2, Low: 1 };

    TF.initTheme();
    TF.initPasswordToggles();

    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
        location.replace("auth/login.html");
        return;
    }

    state.user = session.user;
    $("welcome").textContent = session.user.email || "";
    $("accountEmail").textContent = session.user.email || "";
    $("loadingPanel").classList.add("hidden");
    $("appPanel").classList.remove("hidden");

    sb.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") location.replace("auth/login.html");
    });

    function handleError(error) {
        const message = (error && error.message) || "";
        if ((error && (error.code === "PGRST301" || error.code === "401")) || /jwt|session/i.test(message)) {
            location.replace("auth/login.html");
            return;
        }
        TF.toast(message || "No se pudo completar la operación.");
    }

    async function loadTasks() {
        const { data, error } = await sb
            .from("tasks")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            handleError(error);
            return;
        }
        state.tasks = data || [];
        render();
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

    function visibleTasks() {
        const search = $("searchInput").value.trim().toLowerCase();
        const tasks = state.tasks.filter((task) => {
            const statusOk = state.filter === "all"
                || (state.filter === "pending" ? !task.completed : task.completed);
            return statusOk
                && String(task.title).toLowerCase().includes(search)
                && matchesDate(task);
        });

        tasks.sort((a, b) => {
            if (state.sort === "priority") {
                return (priorityWeight[b.priority] || 0) - (priorityWeight[a.priority] || 0);
            }
            if (state.sort === "reminder") {
                const aTime = a.reminder_at ? new Date(a.reminder_at).getTime() : Number.MAX_SAFE_INTEGER;
                const bTime = b.reminder_at ? new Date(b.reminder_at).getTime() : Number.MAX_SAFE_INTEGER;
                return aTime - bTime;
            }
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

        return tasks;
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
            overdue: state.tasks.filter(TF.isOverdue).length
        };

        document.querySelectorAll("[data-count]").forEach((element) => {
            element.textContent = counts[element.dataset.count] ?? 0;
        });
    }

    function taskElement(task) {
        const overdue = TF.isOverdue(task);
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
        title.addEventListener("click", () => toggleTask(task));
        title.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleTask(task);
            }
        });

        const details = document.createElement("div");
        details.className = "task-details";

        const priority = document.createElement("span");
        priority.className = `pill priority-${task.priority || "Low"}`;
        priority.textContent = priorityLabels[task.priority] || task.priority || "Baja";

        const category = document.createElement("span");
        category.className = "pill";
        category.textContent = categoryLabels[task.category] || task.category || "Otra";

        const date = document.createElement("span");
        date.className = `pill${overdue ? " overdue-pill" : ""}`;
        date.textContent = TF.formatReminder(task.reminder_at);

        details.append(priority, category, date);

        if (overdue) {
            const overduePill = document.createElement("span");
            overduePill.className = "pill overdue-pill";
            overduePill.textContent = "Vencida";
            details.append(overduePill);
        }

        info.append(title, details);

        const actions = document.createElement("div");
        actions.className = "task-actions";

        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "ghost";
        edit.textContent = "Editar";
        edit.setAttribute("aria-label", `Editar ${task.title}`);
        edit.addEventListener("click", () => beginEdit(task));

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "danger";
        remove.textContent = "Eliminar";
        remove.setAttribute("aria-label", `Eliminar ${task.title}`);
        remove.addEventListener("click", () => deleteTask(task));

        actions.append(edit, remove);
        item.append(check, info, actions);
        return item;
    }

    function render() {
        const tasks = visibleTasks();
        const list = $("taskList");
        list.replaceChildren(...tasks.map(taskElement));

        const empty = $("emptyState");
        empty.classList.toggle("hidden", tasks.length !== 0);
        if (tasks.length === 0) {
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
        $("reminderInput").value = TF.toLocalInput(task.reminder_at);
        $("priorityInput").value = task.priority || "Low";
        $("categoryInput").value = task.category || "Other";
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
        const { error } = await sb
            .from("tasks")
            .update({ completed })
            .eq("id", task.id);

        if (error) {
            handleError(error);
            return;
        }
        await loadTasks();
        TF.toast(completed
            ? "Tarea terminada. Se queda en tu lista hasta que tú la borres."
            : "Tarea marcada como pendiente");
    }

    async function deleteTask(task) {
        const ok = await TF.confirm(`¿Eliminar «${task.title}»?\n\nEsta acción no se puede deshacer.`, { heading: "Eliminar tarea" });
        if (!ok) return;

        const { error } = await sb.from("tasks").delete().eq("id", task.id);
        if (error) {
            handleError(error);
            return;
        }
        if (state.editingId === task.id) endEdit();
        await loadTasks();
        TF.toast("Tarea eliminada");
    }

    $("taskForm").addEventListener("submit", async (event) => {
        event.preventDefault();

        const title = $("taskInput").value.trim();
        if (!title) {
            TF.toast("Escribe una tarea primero");
            return;
        }

        const reminder = $("reminderInput").value;
        const values = {
            title,
            priority: $("priorityInput").value,
            category: $("categoryInput").value,
            reminder_at: reminder ? new Date(reminder).toISOString() : null
        };

        let error;
        if (state.editingId) {
            ({ error } = await sb.from("tasks").update(values).eq("id", state.editingId));
        } else {
            ({ error } = await sb.from("tasks").insert({ ...values, user_id: state.user.id }));
        }

        if (error) {
            handleError(error);
            return;
        }

        const edited = Boolean(state.editingId);
        endEdit();
        await loadTasks();
        $("saveTaskButton").done?.();
        TF.toast(edited ? "Tarea actualizada" : "Tarea agregada");
    });

    $("taskForm").addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || event.isComposing || event.target.tagName !== "INPUT") return;
        event.preventDefault();
        $("taskForm").requestSubmit();
    });

    $("cancelEditButton").addEventListener("click", endEdit);
    $("searchInput").addEventListener("input", render);

    $("sortInput").value = state.sort;
    $("sortInput").addEventListener("change", (event) => {
        state.sort = event.target.value;
        localStorage.setItem("taskflow.sort", state.sort);
        render();
    });

    const statusValues = ["all", "pending", "completed"];
    $("statusFilter").addEventListener("change", (event) => {
        state.filter = statusValues[event.detail?.index] || "all";
        render();
    });

    document.querySelectorAll("[data-date-filter]").forEach((button) => {
        button.addEventListener("click", () => {
            state.dateFilter = button.dataset.dateFilter;
            document.querySelectorAll("[data-date-filter]").forEach((item) => {
                item.classList.toggle("active", item === button);
            });
            render();
        });
    });

    $("clearCompletedButton").addEventListener("confirm", async () => {
        const button = $("clearCompletedButton");
        const completed = state.tasks.filter((task) => task.completed).length;
        if (!completed) {
            TF.toast("No hay tareas terminadas");
            button.reset?.();
            return;
        }
        const ok = await TF.confirm(`Se eliminarán ${completed} tarea(s) terminada(s).\n\nLas tareas terminadas se conservan hasta que tú decidas borrarlas. Esta acción no se puede deshacer.\n\n¿Continuar?`, { heading: "Borrar terminadas" });
        if (!ok) {
            button.reset?.();
            return;
        }

        const { error } = await sb.from("tasks").delete().eq("completed", true);
        if (error) {
            handleError(error);
            button.reset?.();
            return;
        }
        await loadTasks();
        TF.toast("Tareas terminadas eliminadas");
        setTimeout(() => button.reset?.(), 900);
    });

    const dialog = $("accountDialog");
    $("accountButton").addEventListener("click", () => dialog.showModal());
    $("closeAccountButton").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
    });

    $("passwordForm").addEventListener("submit", async (event) => {
        event.preventDefault();
        const password = $("newPassword").value;
        const confirmation = $("newPassword2").value;

        if (password.length < 8) {
            TF.toast("La contraseña debe tener al menos 8 caracteres");
            return;
        }
        if (password !== confirmation) {
            TF.toast("Las contraseñas no coinciden");
            return;
        }

        const button = event.target.querySelector("button[type=submit]");
        TF.setBusy(button, true, "Guardando…");
        const { error } = await sb.auth.updateUser({ password });
        TF.setBusy(button, false);

        if (error) {
            TF.toast(TF.authErrorMessage(error));
            return;
        }
        $("passwordForm").reset();
        TF.toast("Contraseña actualizada");
    });

    $("logoutButton").addEventListener("click", async () => {
        await sb.auth.signOut();
        location.replace("auth/login.html");
    });

    await loadTasks();
})();
