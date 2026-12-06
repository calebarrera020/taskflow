const API = 'backend/';
const csrfToken = document.querySelector('meta[name="csrf-token"]').content;
let currentFilter = 'all';
let allTasks = [];

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

async function apiRequest(path, options = {}) {
    const request = { credentials: 'same-origin', ...options };
    request.headers = { ...(options.headers || {}) };
    if (request.method && request.method !== 'GET') {
        request.headers['Content-Type'] = 'application/json';
        request.headers['X-CSRF-Token'] = csrfToken;
    }
    const response = await fetch(API + path, request);
    let data;
    try {
        data = await response.json();
    } catch (_) {
        throw new Error('Respuesta inesperada del servidor');
    }
    if (response.status === 401) {
        window.location.href = 'auth/login.html';
        throw new Error('Sesion finalizada');
    }
    if (!response.ok || data.success === false) {
        throw new Error(data.error || 'No se pudo completar la operacion');
    }
    return data;
}

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function renderTasks() {
    const searchText = document.getElementById('searchInput').value.trim().toLowerCase();
    const taskList = document.getElementById('taskList');
    taskList.replaceChildren();

    const pending = allTasks.filter(task => Number(task.completed) === 0);
    const completed = allTasks.filter(task => Number(task.completed) === 1);
    document.getElementById('pendingCount').textContent = `Pending: ${pending.length}`;
    document.getElementById('completedCount').textContent = `Completed: ${completed.length}`;

    allTasks.filter(task => {
        if (!String(task.title).toLowerCase().includes(searchText)) return false;
        if (currentFilter === 'pending') return Number(task.completed) === 0;
        if (currentFilter === 'completed') return Number(task.completed) === 1;
        return true;
    }).forEach(task => {
        const li = element('li', 'task');
        const info = element('div', 'task-info');
        const title = element('div', `task-title${Number(task.completed) === 1 ? ' completed' : ''}`, `${Number(task.completed) === 1 ? '✅' : '📌'} ${task.title}`);
        title.tabIndex = 0;
        title.setAttribute('role', 'button');
        title.addEventListener('click', () => toggleTask(task.id, task.completed));
        title.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') toggleTask(task.id, task.completed);
        });

        const details = element('div', 'task-details');
        const priority = element('span', 'priority', task.priority || 'Low');
        priority.style.background = task.priority === 'High' ? '#ef4444' : task.priority === 'Medium' ? '#f59e0b' : '#22c55e';
        details.append(priority, element('span', 'date', `📅 ${task.due_date || 'No date'}`), element('span', 'category', `🗂️ ${task.category || 'Other'}`));
        info.append(title, details);

        const actions = element('div', 'task-actions');
        const edit = element('button', 'edit-btn', 'Edit');
        edit.type = 'button';
        edit.addEventListener('click', () => editTask(task.id, task.title));
        const remove = element('button', 'delete-btn', 'Delete');
        remove.type = 'button';
        remove.addEventListener('click', () => deleteTask(task.id));
        actions.append(edit, remove);
        li.append(info, actions);
        taskList.appendChild(li);
    });
}

async function loadTasks() {
    try {
        const data = await apiRequest('get_tasks.php', { method: 'GET' });
        allTasks = data.tasks;
        renderTasks();
    } catch (error) {
        showToast(error.message);
    }
}

async function addTask() {
    const input = document.getElementById('taskInput');
    const title = input.value.trim();
    if (!title) return showToast('Write a task first');
    try {
        await apiRequest('add_task.php', {
            method: 'POST',
            body: JSON.stringify({
                title,
                priority: document.getElementById('priorityInput').value,
                category: document.getElementById('categoryInput').value,
                due_date: document.getElementById('dateInput').value
            })
        });
        input.value = '';
        document.getElementById('dateInput').value = '';
        document.getElementById('priorityInput').value = 'Low';
        document.getElementById('categoryInput').value = 'Other';
        await loadTasks();
        showToast('Task added successfully');
    } catch (error) { showToast(error.message); }
}

async function deleteTask(id) {
    if (!confirm('Delete this task?')) return;
    try {
        await apiRequest('delete_task.php', { method: 'POST', body: JSON.stringify({ id }) });
        await loadTasks();
        showToast('Task deleted');
    } catch (error) { showToast(error.message); }
}

async function toggleTask(id, completed) {
    try {
        await apiRequest('toggle_task.php', { method: 'POST', body: JSON.stringify({ id, completed: Number(completed) === 1 ? 0 : 1 }) });
        await loadTasks();
        showToast('Task updated');
    } catch (error) { showToast(error.message); }
}

async function editTask(id, currentTitle) {
    const title = prompt('Edit task:', currentTitle);
    if (title === null || !title.trim()) return;
    try {
        await apiRequest('update_task.php', { method: 'POST', body: JSON.stringify({ id, title: title.trim() }) });
        await loadTasks();
        showToast('Task edited');
    } catch (error) { showToast(error.message); }
}

async function logout() {
    try {
        await apiRequest('logout.php', { method: 'POST', body: '{}' });
    } finally {
        window.location.href = 'auth/login.html';
    }
}

document.getElementById('addButton').addEventListener('click', addTask);
document.getElementById('logoutButton').addEventListener('click', logout);
document.getElementById('searchInput').addEventListener('input', renderTasks);
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    currentFilter = button.dataset.filter;
    renderTasks();
}));
document.getElementById('themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
});
if (localStorage.getItem('theme') === 'dark') document.body.classList.add('dark-mode');
loadTasks();
