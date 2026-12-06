(async () => {
    const form = document.getElementById('loginForm') || document.getElementById('registerForm');
    if (!form) return;

    const isLogin = form.id === 'loginForm';
    const endpoint = isLogin ? '../backend/login.php' : '../backend/register.php';
    let csrfToken = '';

    try {
        const response = await fetch('../backend/csrf.php', { credentials: 'same-origin' });
        const data = await response.json();
        if (data.success) csrfToken = data.token;
    } catch (_) {
        // El POST fallará con 403 y se mostrará el error.
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = form.querySelector('button');
        button.disabled = true;

        try {
            const body = {
                username: document.getElementById('username').value.trim(),
                password: document.getElementById('password').value
            };
            const codeInput = document.getElementById('registrationCode');
            if (!isLogin && codeInput) body.registration_code = codeInput.value.trim();

            const response = await fetch(endpoint, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-Token': csrfToken
                },
                body: JSON.stringify(body)
            });

            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.error || 'Error');

            if (isLogin) {
                window.location.href = '../index.php';
            } else {
                alert('Cuenta creada');
                window.location.href = 'login.html';
            }
        } catch (error) {
            alert(error.message || 'Error');
        } finally {
            button.disabled = false;
        }
    });
})();
