(async () => {
    TF.initPasswordToggles();
    TF.initTheme();

    const page = document.body.dataset.page;
    const message = document.getElementById("authMessage");
    const submit = document.getElementById("authSubmit");

    if (page === "login") {
        const { data: { session } } = await sb.auth.getSession();
        if (session) {
            location.replace("../index.html");
            return;
        }

        document.getElementById("authForm").addEventListener("submit", async (event) => {
            event.preventDefault();
            TF.hideMessage(message);
            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;

            TF.setBusy(submit, true, "Ingresando…");
            const { error } = await sb.auth.signInWithPassword({ email, password });

            if (error) {
                TF.setBusy(submit, false);
                TF.showMessage(message, TF.authErrorMessage(error), "error");
                return;
            }
            location.replace("../index.html");
        });

        document.getElementById("forgotButton").addEventListener("click", async () => {
            TF.hideMessage(message);
            const email = document.getElementById("email").value.trim();
            if (!email) {
                TF.showMessage(message, "Escribe tu correo y vuelve a tocar el botón.", "error");
                return;
            }

            const button = document.getElementById("forgotButton");
            TF.setBusy(button, true, "Enviando…");
            const { error } = await sb.auth.resetPasswordForEmail(email, {
                redirectTo: TF.resetRedirectUrl()
            });
            TF.setBusy(button, false);

            if (error) {
                TF.showMessage(message, TF.authErrorMessage(error), "error");
                return;
            }
            TF.showMessage(
                message,
                "Si el correo está registrado, recibirás un enlace para crear una contraseña nueva.",
                "success"
            );
        });
    }

    if (page === "register") {
        const { data: { session } } = await sb.auth.getSession();
        if (session) {
            location.replace("../index.html");
            return;
        }

        document.getElementById("authForm").addEventListener("submit", async (event) => {
            event.preventDefault();
            TF.hideMessage(message);

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;
            const confirmation = document.getElementById("passwordConfirm").value;

            if (password.length < 8) {
                TF.showMessage(message, "La contraseña debe tener al menos 8 caracteres.", "error");
                return;
            }
            if (password !== confirmation) {
                TF.showMessage(message, "Las contraseñas no coinciden.", "error");
                return;
            }

            TF.setBusy(submit, true, "Creando cuenta…");
            const { data, error } = await sb.auth.signUp({ email, password });
            TF.setBusy(submit, false);

            if (error) {
                TF.showMessage(message, TF.authErrorMessage(error), "error");
                return;
            }

            if (data.session) {
                location.replace("../index.html");
                return;
            }

            const alreadyExists = data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
            if (alreadyExists) {
                TF.showMessage(message, "Ya existe una cuenta con ese correo. Inicia sesión.", "error");
                return;
            }

            document.getElementById("authForm").reset();
            TF.showMessage(
                message,
                "Cuenta creada. Revisa tu correo para confirmarla y después inicia sesión.",
                "success"
            );
        });
    }

    if (page === "reset") {
        const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
        const hashError = hash.get("error_description") || hash.get("error");
        const { data: { session } } = await sb.auth.getSession();

        if (!session) {
            if (submit) submit.disabled = true;
            let text = "El enlace no es válido o caducó. Pide uno nuevo desde el inicio de sesión.";
            if (hashError) {
                try {
                    text = decodeURIComponent(hashError.replace(/\+/g, " "));
                } catch (_) {
                    text = hashError;
                }
            }
            TF.showMessage(message, text, "error");
            return;
        }

        const emailField = document.getElementById("resetEmail");
        if (emailField) emailField.textContent = session.user.email || "";

        document.getElementById("authForm").addEventListener("submit", async (event) => {
            event.preventDefault();
            TF.hideMessage(message);

            const password = document.getElementById("password").value;
            const confirmation = document.getElementById("passwordConfirm").value;

            if (password.length < 8) {
                TF.showMessage(message, "La contraseña debe tener al menos 8 caracteres.", "error");
                return;
            }
            if (password !== confirmation) {
                TF.showMessage(message, "Las contraseñas no coinciden.", "error");
                return;
            }

            TF.setBusy(submit, true, "Guardando…");
            const { error } = await sb.auth.updateUser({ password });
            TF.setBusy(submit, false);

            if (error) {
                TF.showMessage(message, TF.authErrorMessage(error), "error");
                return;
            }

            TF.showMessage(message, "Contraseña actualizada. Entrando…", "success");
            setTimeout(() => location.replace("../index.html"), 1200);
        });
    }
})();
