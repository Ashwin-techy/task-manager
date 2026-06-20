const API_URL = 'http://127.0.0.1:5000';

// ---------- Element references ----------
const authContainer = document.getElementById('authContainer');
const appContainer = document.getElementById('appContainer');
const authTitle = document.getElementById('authTitle');
const authUsername = document.getElementById('authUsername');
const authPassword = document.getElementById('authPassword');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authError = document.getElementById('authError');
const switchText = document.getElementById('switchText');
const switchLink = document.getElementById('switchLink');
const logoutBtn = document.getElementById('logoutBtn');

const taskInput = document.getElementById('taskInput');
const addBtn = document.getElementById('addBtn');
const taskList = document.getElementById('taskList');

let isLoginMode = true; // toggles between login and signup screen

// ---------- On page load ----------
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    if (token) {
        showApp();
        loadTasks();
    } else {
        showAuth();
    }
});

// ---------- Switch between Login / Signup ----------
switchLink.addEventListener('click', (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    authTitle.textContent = isLoginMode ? 'Login' : 'Sign Up';
    authSubmitBtn.textContent = isLoginMode ? 'Login' : 'Sign Up';
    switchText.textContent = isLoginMode ? "Don't have an account?" : "Already have an account?";
    switchLink.textContent = isLoginMode ? 'Sign up' : 'Login';
    authError.textContent = '';
});

// ---------- Login / Signup submit ----------
authSubmitBtn.addEventListener('click', async () => {
    const username = authUsername.value.trim();
    const password = authPassword.value.trim();
    authError.textContent = '';

    if (!username || !password) {
        authError.textContent = 'Please fill in both fields';
        return;
    }

    if (isLoginMode) {
        await loginUser(username, password);
    } else {
        await signupUser(username, password);
    }
});

authUsername.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') authSubmitBtn.click();
});

authPassword.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') authSubmitBtn.click();
});

async function signupUser(username, password) {
    try {
        const res = await fetch(`${API_URL}/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (res.status === 201) {
            await loginUser(username, password);
        } else {
            authError.textContent = data.message || 'Signup failed';
        }
    } catch (err) {
        authError.textContent = 'Could not connect to server';
    }
}

async function loginUser(username, password) {
    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (res.status === 200) {
            localStorage.setItem('token', data.access_token);
            localStorage.setItem('username', data.username);
            authUsername.value = '';
            authPassword.value = '';
            showApp();
            loadTasks();
        } else {
            authError.textContent = data.message || 'Login failed';
        }
    } catch (err) {
        authError.textContent = 'Could not connect to server';
    }
}

// ---------- Logout ----------
logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    taskList.innerHTML = '';
    showAuth();
});

// ---------- Show/hide screens ----------
function showApp() {
    authContainer.classList.add('hidden');
    appContainer.classList.remove('hidden');
}

function showAuth() {
    appContainer.classList.add('hidden');
    authContainer.classList.remove('hidden');
}

// ---------- Helper: build auth headers with token ----------
function authHeaders() {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
}

// ---------- Task events ----------
addBtn.addEventListener('click', addTask);
taskInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addTask();
});

// ---------- CRUD using token ----------
function loadTasks() {
    fetch(`${API_URL}/tasks`, { headers: authHeaders() })
        .then(res => {
            if (res.status === 401) {
                localStorage.removeItem('token');
                localStorage.removeItem('username');
                showAuth();
                throw new Error('Session expired');
            }
            return res.json();
        })
        .then(tasks => {
            taskList.innerHTML = '';
            tasks.forEach(task => renderTask(task));
            updateTaskCount();
        })
        .catch(err => {
            console.error('Error loading tasks:', err);
            if (err.message !== 'Session expired') {
                taskList.innerHTML = '<p class="error" style="text-align:center;">Could not connect to server. Is it running?</p>';
            }
        });
}

function addTask() {
    const title = taskInput.value.trim();
    if (title === '') return;

    fetch(`${API_URL}/tasks`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ title })
    })
        .then(res => res.json())
        .then(task => {
            renderTask(task);
            taskInput.value = '';
        })
        .catch(err => console.error('Error adding task:', err));
}

function toggleDone(id, currentStatus, listItem) {
    fetch(`${API_URL}/tasks/${id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ done: !currentStatus })
    })
        .then(res => res.json())
        .then(updatedTask => {
            listItem.classList.toggle('done', updatedTask.done);
            listItem.dataset.done = updatedTask.done;
        })
        .catch(err => console.error('Error updating task:', err));
}

function deleteTask(id, listItem) {
    fetch(`${API_URL}/tasks/${id}`, {
        method: 'DELETE',
        headers: authHeaders()
    })
        .then(res => res.json())
        .then(() => {
            listItem.remove();
            updateTaskCount();
        })
        .catch(err => console.error('Error deleting task:', err));
}

function renderTask(task) {
    const li = document.createElement('li');
    li.dataset.id = task.id;
    li.dataset.done = task.done;
    if (task.done) li.classList.add('done');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.done;
    checkbox.addEventListener('change', () => toggleDone(task.id, task.done, li));

    const span = document.createElement('span');
    span.textContent = task.title;
    span.addEventListener('dblclick', () => editTask(task.id, span));

    const editBtn = document.createElement('button');
    editBtn.textContent = '✏️';
    editBtn.title = 'Edit task';
    editBtn.addEventListener('click', () => editTask(task.id, span));

    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = '🗑️';
    deleteBtn.title = 'Delete task';
    deleteBtn.addEventListener('click', () => deleteTask(task.id, li));

    li.appendChild(checkbox);
    li.appendChild(span);
    li.appendChild(editBtn);
    li.appendChild(deleteBtn);
    taskList.appendChild(li);

    updateTaskCount();
}

function editTask(id, span) {
    const currentTitle = span.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentTitle;
    input.className = 'edit-input';

    span.replaceWith(input);
    input.focus();

    function saveEdit() {
        const newTitle = input.value.trim();
        if (newTitle === '' || newTitle === currentTitle) {
            input.replaceWith(span);
            return;
        }
        fetch(`${API_URL}/tasks/${id}`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ title: newTitle })
        })
            .then(res => res.json())
            .then(updatedTask => {
                span.textContent = updatedTask.title;
                input.replaceWith(span);
            })
            .catch(err => console.error('Error editing task:', err));
    }

    input.addEventListener('blur', saveEdit);
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') input.blur();
    });
}

function updateTaskCount() {
    const total = taskList.children.length;
    const done = taskList.querySelectorAll('li.done').length;

    let counter = document.getElementById('taskCounter');
    if (!counter) {
        counter = document.createElement('p');
        counter.id = 'taskCounter';
        taskList.insertAdjacentElement('beforebegin', counter);
    }

    if (total === 0) {
        counter.textContent = 'No tasks yet — add one above';
    } else {
        counter.textContent = `${done} of ${total} tasks completed`;
    }
}