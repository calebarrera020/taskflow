/* Utilidades compartidas por la web. */
window.TF = (() => {
    const AUTH_MESSAGES = {
        invalid_credentials: "Correo o contraseña incorrectos.",
        email_not_confirmed: "Debes confirmar tu correo antes de ingresar. Revisa tu bandeja de entrada.",
        email_exists: "Ya existe una cuenta con ese correo.",
        user_already_exists: "Ya existe una cuenta con ese correo.",
        weak_password: "La contraseña es demasiado débil. Usa al menos 8 caracteres.",
        over_email_send_rate_limit: "Pediste demasiados correos. Espera unos minutos.",
        over_request_rate_limit: "Demasiados intentos. Espera un momento.",
        same_password: "La nueva contraseña debe ser diferente a la anterior.",
        otp_expired: "El enlace caducó. Pide uno nuevo.",
        session_expired: "Tu sesión caducó. Vuelve a iniciar sesión."
    };

    function toast(message) {
        const element = document.getElementById("toast");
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

    function showMessage(element, text, type) {
        if (!element) return;
        element.textContent = text;
        element.classList.remove("hidden", "error", "success");
        element.classList.add(type === "success" ? "success" : "error");
    }

    function hideMessage(element) {
        if (element) element.classList.add("hidden");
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

    function confirmAction(message, { heading = "Confirmar" } = {}) {
        const dialog = document.getElementById("confirmDialog");
        if (!dialog || typeof dialog.close !== "function") {
            return Promise.resolve(window.confirm(message));
        }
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

    function formatReminder(value) {
        if (!value) return "Sin fecha";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "Sin fecha";

        const now = new Date();
        const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startTomorrow = new Date(startToday);
        startTomorrow.setDate(startTomorrow.getDate() + 1);
        const startDayAfter = new Date(startTomorrow);
        startDayAfter.setDate(startDayAfter.getDate() + 1);

        const time = date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
        if (date >= startToday && date < startTomorrow) return `Hoy, ${time}`;
        if (date >= startTomorrow && date < startDayAfter) return `Mañana, ${time}`;
        return date.toLocaleString("es", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function toLocalInput(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
        return local.toISOString().slice(0, 16);
    }

    function isOverdue(task) {
        return Boolean(task.reminder_at) && !task.completed && new Date(task.reminder_at) < new Date();
    }

    function resetRedirectUrl() {
        const relative = document.body.dataset.resetRedirect || "auth/reset.html";
        return new URL(relative, location.href).href;
    }

    function initPasswordToggles() {
        document.querySelectorAll(".reveal").forEach((button) => {
            button.addEventListener("click", () => {
                const input = document.getElementById(button.dataset.target);
                if (!input) return;
                const showing = input.type === "text";
                input.type = showing ? "password" : "text";
                button.textContent = showing ? "Ver" : "Ocultar";
                button.setAttribute("aria-label", showing ? "Mostrar contraseña" : "Ocultar contraseña");
            });
        });
    }

    function initTheme() {
        const key = "taskflow.theme";
        const saved = localStorage.getItem(key);
        document.documentElement.dataset.theme = saved === "light" ? "light" : "dark";

        const button = document.getElementById("themeButton");
        if (!button) return;

        const paint = () => {
            const dark = document.documentElement.dataset.theme === "dark";
            button.textContent = dark ? "☀️" : "🌙";
            button.setAttribute("aria-label", dark ? "Cambiar a tema claro" : "Cambiar a tema oscuro");
        };

        button.addEventListener("click", () => {
            const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
            document.documentElement.dataset.theme = next;
            localStorage.setItem(key, next);
            paint();
        });

        paint();
    }

    return {
        toast,
        showMessage,
        hideMessage,
        authErrorMessage,
        setBusy,
        confirm: confirmAction,
        formatReminder,
        toLocalInput,
        isOverdue,
        resetRedirectUrl,
        initPasswordToggles,
        initTheme
    };
})();
