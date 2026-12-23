// ===== Настройки базы данных (Supabase). Вставь свои значения из Project Settings → API =====
const SUPABASE_URL = "https://ВАШ-ПРОЕКТ.supabase.co";
const SUPABASE_KEY = "ВАШ_ANON_PUBLIC_KEY";
// Без Supabase отзывы хранятся в браузере посетителя (localStorage). Режим включается сам, пока ключи не заполнены.
const USE_DB = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(SUPABASE_URL);
const LS_KEY = "portfolio_reviews";
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch (e) { return []; } };
const writeLocal = list => { try { localStorage.setItem(LS_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// 1. Светлая и тёмная тема (запоминается в браузере)
const themeBtn = $("#themeBtn");
function applyTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem("theme", t); } catch (e) {} }
let saved = "light"; try { saved = localStorage.getItem("theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); } catch (e) {}
applyTheme(saved);
themeBtn.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

// Меню на смартфоне
$("#menuBtn").addEventListener("click", e => {
  const open = $("#nav").classList.toggle("open");
  e.currentTarget.setAttribute("aria-expanded", open);
});
$$("#nav a").forEach(a => a.addEventListener("click", () => $("#nav").classList.remove("open")));

// 2. Фильтр по темам + поиск по названию + счётчик работ
let cat = "all";
function filterWorks() {
  if (!$("#workGrid")) return;
  const q = $("#search").value.trim().toLowerCase();
  let shown = 0;
  $$("#workGrid .card").forEach(c => {
    const ok = (cat === "all" || c.dataset.cat === cat) && $("h3", c).textContent.toLowerCase().includes(q);
    c.hidden = !ok; if (ok) shown++;
  });
  $("#counter").textContent = "Показано работ: " + shown;
  $("#empty").hidden = shown > 0;
}
$$(".chip").forEach(b => b.addEventListener("click", () => {
  $$(".chip").forEach(x => x.classList.remove("active"));
  b.classList.add("active"); cat = b.dataset.cat; filterWorks();
}));
$("#search")?.addEventListener("input", filterWorks);
filterWorks();

// 3. Показать и скрыть результат работы
$$(".toggle").forEach(b => b.addEventListener("click", () => {
  const box = b.nextElementSibling, open = box.hidden;
  box.hidden = !open;
  b.closest(".card").classList.toggle("open", open);
  b.textContent = open ? "Скрыть результат" : "Показать результат";
  b.setAttribute("aria-expanded", open);
}));

// 4. Форма: проверка и отправка в базу данных
const api = (path, opt = {}) => fetch(SUPABASE_URL + "/rest/v1/" + path, {
  ...opt, headers: { apikey: SUPABASE_KEY, ...(SUPABASE_KEY.startsWith("eyJ") ? { Authorization: "Bearer " + SUPABASE_KEY } : {}), "Content-Type": "application/json", ...(opt.headers || {}) }
});
const form = $("#form"), status = $("#status");
function say(text, ok) { status.textContent = text; status.className = ok ? "ok" : "err"; }
form?.addEventListener("submit", async e => {
  e.preventDefault();
  let valid = true;
  $$("input,select,textarea", form).forEach(f => { const bad = !f.checkValidity(); f.classList.toggle("invalid", bad); if (bad) valid = false; });
  if (!valid) return say("Заполните обязательные поля: имя, тема и сообщение (от 5 символов).", false);
  const data = Object.fromEntries(new FormData(form));
  if (!data.email) delete data.email;
  try {
    if (USE_DB) {
      const r = await api("messages", { method: "POST", body: JSON.stringify(data), headers: { Prefer: "return=minimal" } });
      if (!r.ok) throw new Error(r.status);
    } else {
      const list = readLocal();
      list.push({ id: Date.now(), name: data.name, topic: data.topic, message: data.message, created_at: new Date().toISOString() });
      if (!writeLocal(list)) throw new Error("storage");
    }
    form.reset(); say("Спасибо! Отзыв отправлен.", true); loadMessages();
  } catch (err) { say("Не удалось отправить отзыв. Проверьте интернет и попробуйте ещё раз.", false); }
});

// 5. Получение данных из базы и вывод без ручных карточек
let messages = [];
function renderMessages() {
  const list = $("#msgList"); list.innerHTML = "";
  const sorted = [...messages].sort((a, b) => ($("#sort").value === "new" ? 1 : -1) * (new Date(b.created_at) - new Date(a.created_at)));
  $("#msgCount").textContent = sorted.length ? "Всего отзывов: " + sorted.length : "Отзывов пока нет. Станьте первым.";
  if (!USE_DB) $("#msgCount").textContent += " Отзывы хранятся в этом браузере.";
  sorted.forEach(m => {
    const li = document.createElement("li");
    const t = document.createElement("strong"); t.textContent = m.name;
    const s = document.createElement("small"); s.textContent = " · " + m.topic + " · " + new Date(m.created_at).toLocaleDateString("ru-RU");
    const p = document.createElement("p"); p.textContent = m.message; p.style.margin = ".3rem 0 0";
    li.append(t, s, p);
    if (!USE_DB) {
      const del = document.createElement("button");
      del.className = "link-btn"; del.textContent = "Удалить";
      del.addEventListener("click", () => { writeLocal(readLocal().filter(x => x.id !== m.id)); loadMessages(); });
      li.append(del);
    }
    list.append(li);
  });
}
async function loadMessages() {
  if (!USE_DB) { messages = readLocal(); renderMessages(); return; }
  try {
    const r = await api("public_messages?select=name,topic,message,created_at&order=created_at.desc");
    if (!r.ok) throw new Error(r.status);
    messages = await r.json(); renderMessages();
  } catch (err) { $("#msgCount").textContent = "Не удалось загрузить отзывы. Обновите страницу позже."; }
}
$("#sort")?.addEventListener("change", renderMessages);
if ($("#msgList")) loadMessages();
