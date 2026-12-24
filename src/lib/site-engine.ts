export type EngineType = 'ai' | 'yandexgpt' | 'engine' | 'gemma' | 'firebase-gemma';
export type LayoutType = 'landing' | 'dashboard' | 'app' | 'shop';

export interface GeneratedSite {
  title: string;
  slug: string;
  html: string;
  screensCount: number;
  engine: EngineType;
  layout: LayoutType;
  modelUsed?: string;
}

export const LAYOUT_OPTIONS: Array<{
  id: LayoutType;
  label: string;
  hint: string;
}> = [
  { id: 'landing', label: 'Лендинг', hint: 'Продающая страница и тарифы' },
  { id: 'dashboard', label: 'SaaS-дашборд', hint: 'Метрики, график и таблица' },
  { id: 'app', label: 'Приложение', hint: 'Вкладки, задачи и экран профиля' },
  { id: 'shop', label: 'Магазин', hint: 'Каталог, фильтры и корзина' },
];

export const STARTER_TEMPLATES: Array<{
  id: string;
  label: string;
  layout: LayoutType;
  prompt: string;
}> = [
  {
    id: 'coffee',
    label: 'Кофейня',
    layout: 'landing',
    prompt:
      'Сайт кофейни «Зерно»: своя обжарка, авторское меню, подписка на доставку зерна домой и бронь столика онлайн.',
  },
  {
    id: 'sales-crm',
    label: 'SaaS-дашборд',
    layout: 'dashboard',
    prompt:
      'Дашборд аналитики «МетрикаПро» для отдела продаж: воронка сделок, план-факт менеджеров, график выручки и таблица клиентов.',
  },
  {
    id: 'lunch-app',
    label: 'Обеды в офис',
    layout: 'app',
    prompt:
      'Веб-приложение корпоративных обедов «Сытый Офис»: меню на неделю, выбор комбо, корзина заказа и история доставок к 12:30.',
  },
  {
    id: 'home-shop',
    label: 'Интернет-магазин',
    layout: 'shop',
    prompt:
      'Магазин минималистичного света и декора «Форма»: каталог ламп и аксессуаров, фильтры по категориям, корзина и быстрый заказ.',
  },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractBrandName(prompt: string, layout: LayoutType): string {
  const quoted = prompt.match(/[«"]([^«"»]{2,36})[»"]/);
  if (quoted?.[1]) return quoted[1].trim();

  const firstClause = prompt.split(/[:.!?\n—]/)[0]?.trim() || '';
  const cleaned = firstClause
    .replace(/^(создай|сделай|собери|нужен|нужно|сайт|лендинг|приложение|магазин|дашборд)\s+/i, '')
    .trim();

  if (cleaned.length >= 2 && cleaned.length <= 36) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  const defaults: Record<LayoutType, string> = {
    landing: 'Прототип Сайта',
    dashboard: 'Аналитика Про',
    app: 'Веб-Сервис',
    shop: 'Онлайн-Каталог',
  };
  return defaults[layout];
}

function makeSlug(title: string): string {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh',
    з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts',
    ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  };
  const translit = title
    .toLowerCase()
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
  return `${translit || 'project'}.site`;
}

function pickPalette(prompt: string): {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
} {
  const lower = prompt.toLowerCase();
  if (/(кофе|пекар|хлеб|зерн|еда|ресторан|кафе|обед)/.test(lower)) {
    return {
      bg: '#110d0a',
      surface: '#1b1410',
      surface2: '#241b15',
      border: 'rgba(255,235,210,0.10)',
      text: '#faf5ef',
      muted: 'rgba(250,245,239,0.62)',
      accent: '#f59e0b',
      accentText: '#140c04',
    };
  }
  if (/(мед|клиник|здоров|фитнес|спорт|йог|психолог)/.test(lower)) {
    return {
      bg: '#081212',
      surface: '#0f1d1d',
      surface2: '#152727',
      border: 'rgba(180,255,245,0.10)',
      text: '#f0fdfa',
      muted: 'rgba(240,253,250,0.62)',
      accent: '#2dd4bf',
      accentText: '#04201c',
    };
  }
  if (/(курс|обуч|школ|универс|образован|студи|дизайн)/.test(lower)) {
    return {
      bg: '#0c0a14',
      surface: '#151224',
      surface2: '#1e1a32',
      border: 'rgba(215,205,255,0.11)',
      text: '#f5f3ff',
      muted: 'rgba(245,243,255,0.62)',
      accent: '#a78bfa',
      accentText: '#140b29',
    };
  }
  return {
    bg: '#09090b',
    surface: '#111114',
    surface2: '#18181c',
    border: 'rgba(255,255,255,0.09)',
    text: '#fafafa',
    muted: 'rgba(250,250,250,0.62)',
    accent: '#c8ff00',
    accentText: '#09090b',
  };
}

function extractHighlights(prompt: string): string[] {
  const afterColon = prompt.includes(':') ? prompt.split(':').slice(1).join(':') : prompt;
  const parts = afterColon
    .split(/[,;\n]/)
    .map((s) => s.replace(/[.!?]+$/, '').trim())
    .filter((s) => s.length >= 4 && s.length <= 58);

  const unique: string[] = [];
  for (const part of parts) {
    const cap = part.charAt(0).toUpperCase() + part.slice(1);
    if (!unique.includes(cap)) unique.push(cap);
    if (unique.length >= 6) break;
  }

  const fallbacks = [
    'Быстрый старт за пару минут',
    'Адаптивный дизайн под смартфоны',
    'Прозрачные условия и поддержка',
    'Интерактивные разделы и формы',
  ];
  for (const fb of fallbacks) {
    if (unique.length >= 4) break;
    unique.push(fb);
  }
  return unique;
}

function baseStyles(p: ReturnType<typeof pickPalette>): string {
  return `
    :root {
      --bg: ${p.bg};
      --surface: ${p.surface};
      --surface2: ${p.surface2};
      --border: ${p.border};
      --text: ${p.text};
      --muted: ${p.muted};
      --accent: ${p.accent};
      --accent-text: ${p.accentText};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    button, input, textarea, select { font: inherit; color: inherit; }
    .container { max-width: 1120px; margin: 0 auto; padding: 0 20px; }
    .header {
      position: sticky; top: 0; z-index: 30;
      border-bottom: 1px solid var(--border);
      background: color-mix(in srgb, var(--bg) 88%, transparent);
      backdrop-filter: blur(12px);
    }
    .header-inner {
      display: flex; align-items: center; justify-content: space-between;
      height: 60px; gap: 16px;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 16px; letter-spacing: -0.02em; }
    .brand-dot {
      width: 24px; height: 24px; border-radius: 7px;
      background: var(--accent); color: var(--accent-text);
      display: grid; place-items: center; font-size: 12px; font-weight: 800;
    }
    .nav { display: flex; align-items: center; gap: 24px; font-size: 14px; color: var(--muted); }
    .nav a:hover { color: var(--text); }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      border-radius: 8px; padding: 10px 18px; font-size: 14px; font-weight: 600;
      border: 1px solid transparent; cursor: pointer; transition: opacity .15s, border-color .15s, background .15s;
    }
    .btn-primary { background: var(--accent); color: var(--accent-text); }
    .btn-primary:hover { opacity: 0.9; }
    .btn-ghost { background: transparent; border-color: var(--border); color: var(--text); }
    .btn-ghost:hover { background: var(--surface2); }
    .badge {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 10px; border-radius: 999px; font-size: 11px; letter-spacing: 0.08em;
      text-transform: uppercase; border: 1px solid var(--border); color: var(--muted);
    }
    .card {
      background: var(--surface); border: 1px solid var(--border);
      border-radius: 14px; padding: 22px;
    }
    .toast {
      position: fixed; right: 20px; bottom: 20px; z-index: 60;
      background: var(--surface2); border: 1px solid var(--accent);
      color: var(--text); border-radius: 10px; padding: 12px 16px;
      font-size: 13px; box-shadow: 0 18px 40px rgba(0,0,0,0.45);
      opacity: 0; pointer-events: none; transform: translateY(8px); transition: all .2s;
    }
    .toast.show { opacity: 1; transform: translateY(0); }
    @media (max-width: 780px) {
      .nav { display: none; }
      .grid-2, .grid-3, .grid-4 { grid-template-columns: 1fr !important; }
    }
  `;
}

function buildLandingHtml(
  brand: string,
  prompt: string,
  highlights: string[],
  p: ReturnType<typeof pickPalette>,
): string {
  const safeBrand = escapeHtml(brand);
  const safeInitial = escapeHtml(brand.charAt(0).toUpperCase() || 'П');
  const safeSummary = escapeHtml(prompt.length > 220 ? `${prompt.slice(0, 217)}…` : prompt);
  const featureCards = highlights
    .slice(0, 4)
    .map(
      (item, idx) => `
        <article class="card">
          <div style="font-size:11px;color:var(--accent);font-family:monospace;margin-bottom:12px;">0${idx + 1}</div>
          <h3 style="font-size:17px;font-weight:600;margin-bottom:8px;">${escapeHtml(item)}</h3>
          <p style="font-size:14px;color:var(--muted);">Продуманный сценарий, понятная подача и моментальное действие на любом устройстве.</p>
        </article>`,
    )
    .join('');

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeBrand}</title>
  <style>
    ${baseStyles(p)}
    .hero { padding: 72px 0 56px; }
    .hero-grid { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 36px; align-items: center; }
    h1 { font-size: clamp(32px, 5vw, 52px); line-height: 1.07; letter-spacing: -0.03em; margin-top: 16px; }
    .lead { margin-top: 18px; font-size: 16px; color: var(--muted); max-width: 560px; }
    .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .section { padding: 56px 0; border-top: 1px solid var(--border); }
    .faq-btn {
      width: 100%; display: flex; justify-content: space-between; align-items: center;
      padding: 16px 0; background: none; border: none; text-align: left;
      font-size: 15px; font-weight: 500; cursor: pointer;
    }
    .faq-body { display: none; padding-bottom: 16px; font-size: 14px; color: var(--muted); }
    .faq-item.open .faq-body { display: block; }
    .faq-item { border-bottom: 1px solid var(--border); }
    .input {
      width: 100%; padding: 11px 14px; border-radius: 8px;
      border: 1px solid var(--border); background: var(--bg);
      font-size: 14px; outline: none;
    }
    .input:focus { border-color: var(--accent); }
    footer { border-top: 1px solid var(--border); padding: 28px 0; color: var(--muted); font-size: 13px; }
  </style>
</head>
<body>
  <header class="header">
    <div class="container header-inner">
      <a href="#top" class="brand"><span class="brand-dot">${safeInitial}</span>${safeBrand}</a>
      <nav class="nav">
        <a href="#features">Возможности</a>
        <a href="#plans">Тарифы</a>
        <a href="#faq">Вопросы</a>
      </nav>
      <a href="#order" class="btn btn-primary" style="padding:8px 14px;font-size:13px;">Оставить заявку</a>
    </div>
  </header>

  <main id="top">
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <span class="badge"><span style="width:6px;height:6px;border-radius:99px;background:var(--accent);"></span>${safeBrand}</span>
          <h1>${safeBrand} — решение, которое работает на результат</h1>
          <p class="lead">${safeSummary}</p>
          <div class="actions">
            <a href="#order" class="btn btn-primary">Попробовать сейчас</a>
            <a href="#features" class="btn btn-ghost">Смотреть разделы</a>
          </div>
        </div>
        <div class="card" style="background:linear-gradient(145deg,var(--surface),var(--surface2));">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
            <span style="font-size:12px;color:var(--muted);font-family:monospace;">СВОДКА</span>
            <span style="font-size:12px;color:var(--accent);">Онлайн</span>
          </div>
          <div class="grid-2" style="gap:12px;">
            <div style="padding:14px;border-radius:10px;border:1px solid var(--border);background:var(--bg);">
              <div style="font-size:26px;font-weight:700;">4.9</div>
              <div style="font-size:12px;color:var(--muted);">средняя оценка</div>
            </div>
            <div style="padding:14px;border-radius:10px;border:1px solid var(--border);background:var(--bg);">
              <div style="font-size:26px;font-weight:700;">15 мин</div>
              <div style="font-size:12px;color:var(--muted);">время ответа</div>
            </div>
          </div>
          <div style="margin-top:14px;padding:14px;border-radius:10px;border:1px solid var(--border);background:var(--bg);font-size:13px;color:var(--muted);">
            Акцент проекта: <strong style="color:var(--text);">${escapeHtml(highlights[0] || safeBrand)}</strong>
          </div>
        </div>
      </div>
    </section>

    <section id="features" class="section">
      <div class="container">
        <span class="badge">Преимущества</span>
        <h2 style="font-size:30px;margin:14px 0 28px;letter-spacing:-0.02em;">Всё ключевое — на одном экране</h2>
        <div class="grid-2">${featureCards}</div>
      </div>
    </section>

    <section id="plans" class="section">
      <div class="container">
        <span class="badge">Тарифы</span>
        <h2 style="font-size:30px;margin:14px 0 28px;letter-spacing:-0.02em;">Понятные условия</h2>
        <div class="grid-3">
          <div class="card">
            <h3 style="font-size:18px;">Базовый</h3>
            <div style="font-size:28px;font-weight:700;margin:12px 0;">0 ₽</div>
            <p style="font-size:13px;color:var(--muted);margin-bottom:18px;">Для знакомства и первого запуска без обязательств.</p>
            <button type="button" class="btn btn-ghost" style="width:100%;" data-toast="Выбран тариф «Базовый»">Выбрать</button>
          </div>
          <div class="card" style="border-color:var(--accent);">
            <h3 style="font-size:18px;">Оптимальный</h3>
            <div style="font-size:28px;font-weight:700;margin:12px 0;color:var(--accent);">2 900 ₽</div>
            <p style="font-size:13px;color:var(--muted);margin-bottom:18px;">Полный функционал, приоритетная поддержка и гибкие настройки.</p>
            <button type="button" class="btn btn-primary" style="width:100%;" data-toast="Выбран тариф «Оптимальный»">Начать</button>
          </div>
          <div class="card">
            <h3 style="font-size:18px;">Команда</h3>
            <div style="font-size:28px;font-weight:700;margin:12px 0;">9 900 ₽</div>
            <p style="font-size:13px;color:var(--muted);margin-bottom:18px;">Совместная работа, интеграции и персональное сопровождение.</p>
            <button type="button" class="btn btn-ghost" style="width:100%;" data-toast="Выбран тариф «Команда»">Обсудить</button>
          </div>
        </div>
      </div>
    </section>

    <section id="faq" class="section">
      <div class="container" style="max-width:760px;">
        <span class="badge">Вопросы</span>
        <h2 style="font-size:28px;margin:14px 0 20px;">Частые вопросы</h2>
        <div class="faq-item open">
          <button type="button" class="faq-btn">Как быстро можно начать работу?<span>+</span></button>
          <div class="faq-body">Оставьте заявку ниже — мы свяжемся и поможем запустить первый сценарий в течение дня.</div>
        </div>
        <div class="faq-item">
          <button type="button" class="faq-btn">Подходит ли решение для мобильных устройств?<span>+</span></button>
          <div class="faq-body">Да, все экраны и формы автоматически подстраиваются под смартфоны, планшеты и десктоп.</div>
        </div>
        <div class="faq-item">
          <button type="button" class="faq-btn">Можно ли изменить структуру и наполнение позже?<span>+</span></button>
          <div class="faq-body">Конечно — вы можете обновлять тексты, блоки и тарифы по мере развития проекта.</div>
        </div>
      </div>
    </section>

    <section id="order" class="section">
      <div class="container">
        <div class="card grid-2" style="gap:28px;align-items:center;">
          <div>
            <h2 style="font-size:26px;letter-spacing:-0.02em;">Готовы обсудить ${safeBrand}?</h2>
            <p style="margin-top:10px;color:var(--muted);font-size:14px;">Оставьте контакт — пришлём расчёт и демонстрацию возможностей.</p>
          </div>
          <form id="lead-form" style="display:grid;gap:10px;">
            <input class="input" type="text" required placeholder="Ваше имя" />
            <input class="input" type="email" required placeholder="Email или телефон" />
            <button type="submit" class="btn btn-primary">Отправить заявку</button>
          </form>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <span>© ${new Date().getFullYear()} ${safeBrand}</span>
      <span>Собрано встроенным движком Прототипика</span>
    </div>
  </footer>

  <div id="toast" class="toast"></div>
  <script>
    const toast = document.getElementById('toast');
    let toastTimer;
    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
    }
    document.querySelectorAll('[data-toast]').forEach((btn) => {
      btn.addEventListener('click', () => showToast(btn.getAttribute('data-toast')));
    });
    document.querySelectorAll('.faq-btn').forEach((btn) => {
      btn.addEventListener('click', () => btn.parentElement.classList.toggle('open'));
    });
    document.getElementById('lead-form').addEventListener('submit', (e) => {
      e.preventDefault();
      e.target.reset();
      showToast('Заявка принята! Это интерактивный прототип.');
    });
  </script>
</body>
</html>`;
}

function buildDashboardHtml(
  brand: string,
  prompt: string,
  highlights: string[],
  p: ReturnType<typeof pickPalette>,
): string {
  const safeBrand = escapeHtml(brand);
  const safeInitial = escapeHtml(brand.charAt(0).toUpperCase() || 'Д');
  const rows = highlights.slice(0, 5).map((h, i) => ({
    id: `PRJ-10${i + 1}`,
    name: h,
    owner: ['Марина К.', 'Алексей В.', 'Дмитрий С.', 'Анна Л.', 'Игорь П.'][i % 5],
    status: i % 3 === 0 ? 'Активен' : i % 3 === 1 ? 'В работе' : 'Готово',
    value: `${(42 + i * 19)} 000 ₽`,
  }));

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeBrand} — Дашборд</title>
  <style>
    ${baseStyles(p)}
    .shell { display: grid; grid-template-columns: 220px 1fr; min-height: 100vh; }
    aside { border-right: 1px solid var(--border); background: var(--surface); padding: 20px 14px; display: flex; flex-direction: column; gap: 6px; }
    .side-btn { text-align: left; padding: 9px 12px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--muted); cursor: pointer; font-size: 13px; }
    .side-btn.active, .side-btn:hover { background: var(--surface2); color: var(--text); border-color: var(--border); }
    main { padding: 24px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .grid-2 { display: grid; grid-template-columns: 1.4fr 1fr; gap: 14px; margin-top: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 11px 10px; border-bottom: 1px solid var(--border); text-align: left; }
    th { color: var(--muted); font-weight: 500; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; }
    .pill { display: inline-flex; padding: 2px 8px; border-radius: 999px; font-size: 11px; background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); }
    .input { padding: 8px 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); font-size: 13px; }
    @media (max-width: 820px) { .shell { grid-template-columns: 1fr; } aside { flex-direction: row; overflow-x: auto; border-right: none; border-bottom: 1px solid var(--border); } }
  </style>
</head>
<body>
  <div class="shell">
    <aside>
      <div class="brand" style="padding:4px 8px 16px;"><span class="brand-dot">${safeInitial}</span>${safeBrand}</div>
      <button class="side-btn active" type="button" data-tab="overview">Обзор</button>
      <button class="side-btn" type="button" data-tab="items">Задачи и сделки</button>
      <button class="side-btn" type="button" data-tab="team">Команда</button>
      <button class="side-btn" type="button" data-tab="settings">Настройки</button>
    </aside>
    <main>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:20px;">
        <div>
          <h1 style="font-size:22px;letter-spacing:-0.02em;">${safeBrand}</h1>
          <p style="font-size:13px;color:var(--muted);margin-top:4px;">${escapeHtml(prompt.slice(0, 110))}</p>
        </div>
        <button class="btn btn-primary" type="button" id="add-btn">+ Новая запись</button>
      </div>

      <section class="grid-4">
        <div class="card" style="padding:16px;"><div style="font-size:12px;color:var(--muted);">Выручка</div><div style="font-size:24px;font-weight:700;margin-top:6px;">1,24 млн ₽</div><div style="font-size:11px;color:var(--accent);margin-top:4px;">+18% за месяц</div></div>
        <div class="card" style="padding:16px;"><div style="font-size:12px;color:var(--muted);">Активных</div><div style="font-size:24px;font-weight:700;margin-top:6px;">48</div><div style="font-size:11px;color:var(--muted);margin-top:4px;">из 54 задач</div></div>
        <div class="card" style="padding:16px;"><div style="font-size:12px;color:var(--muted);">Конверсия</div><div style="font-size:24px;font-weight:700;margin-top:6px;">32.4%</div><div style="font-size:11px;color:var(--accent);margin-top:4px;">+4.1 п.п.</div></div>
        <div class="card" style="padding:16px;"><div style="font-size:12px;color:var(--muted);">SLA ответа</div><div style="font-size:24px;font-weight:700;margin-top:6px;">14 мин</div><div style="font-size:11px;color:var(--muted);margin-top:4px;">норма до 20 мин</div></div>
      </section>

      <section class="grid-2">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <strong style="font-size:14px;">Динамика показателей</strong>
            <span style="font-size:11px;color:var(--muted);">Последние 7 дней</span>
          </div>
          <svg viewBox="0 0 420 140" style="width:100%;height:auto;">
            <polyline fill="none" stroke="var(--border)" stroke-width="1" points="10,120 410,120"/>
            <polyline fill="none" stroke="var(--border)" stroke-width="1" stroke-dasharray="4 4" points="10,70 410,70"/>
            <polyline fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="15,105 78,88 142,95 205,58 268,66 332,34 398,22"/>
            <circle cx="398" cy="22" r="5" fill="var(--accent)"/>
          </svg>
        </div>
        <div class="card">
          <strong style="font-size:14px;">Выполнение плана</strong>
          <div style="margin-top:16px;display:grid;gap:14px;font-size:13px;">
            <div><div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Продажи</span><span>84%</span></div><div style="height:7px;border-radius:99px;background:var(--surface2);"><div style="width:84%;height:100%;border-radius:99px;background:var(--accent);"></div></div></div>
            <div><div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Удержание</span><span>71%</span></div><div style="height:7px;border-radius:99px;background:var(--surface2);"><div style="width:71%;height:100%;border-radius:99px;background:var(--accent);opacity:.75;"></div></div></div>
            <div><div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Новые лиды</span><span>92%</span></div><div style="height:7px;border-radius:99px;background:var(--surface2);"><div style="width:92%;height:100%;border-radius:99px;background:var(--accent);"></div></div></div>
          </div>
        </div>
      </section>

      <section class="card" style="margin-top:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
          <strong style="font-size:14px;">Реестр элементов</strong>
          <input id="search" class="input" type="search" placeholder="Поиск по названию…" />
        </div>
        <div style="overflow-x:auto;">
          <table>
            <thead><tr><th>Код</th><th>Направление</th><th>Ответственный</th><th>Статус</th><th>Сумма</th></tr></thead>
            <tbody id="rows">
              ${rows
                .map(
                  (r) => `<tr><td style="font-family:monospace;color:var(--muted);">${r.id}</td><td>${escapeHtml(r.name)}</td><td>${r.owner}</td><td><span class="pill">${r.status}</span></td><td>${r.value}</td></tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  </div>
  <div id="toast" class="toast"></div>
  <script>
    const toast = document.getElementById('toast');
    let timer;
    function show(msg) { toast.textContent = msg; toast.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove('show'), 2200); }
    document.querySelectorAll('.side-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.side-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        show('Раздел: ' + btn.textContent);
      });
    });
    document.getElementById('search').addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase();
      document.querySelectorAll('#rows tr').forEach((tr) => {
        tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
      });
    });
    document.getElementById('add-btn').addEventListener('click', () => {
      const tr = document.createElement('tr');
      const id = 'PRJ-' + Math.floor(200 + Math.random() * 799);
      tr.innerHTML = '<td style="font-family:monospace;color:var(--muted);">' + id + '</td><td>Новая запись</td><td>Вы</td><td><span class="pill">Активен</span></td><td>35 000 ₽</td>';
      document.getElementById('rows').prepend(tr);
      show('Добавлена запись ' + id);
    });
  </script>
</body>
</html>`;
}

function buildAppOrShopHtml(
  brand: string,
  prompt: string,
  highlights: string[],
  layout: 'app' | 'shop',
  p: ReturnType<typeof pickPalette>,
): string {
  const safeBrand = escapeHtml(brand);
  const safeInitial = escapeHtml(brand.charAt(0).toUpperCase() || 'П');
  const isShop = layout === 'shop';
  const catalog = highlights.slice(0, 6).map((title, idx) => ({
    id: idx + 1,
    title,
    cat: idx % 2 === 0 ? (isShop ? 'Новинки' : 'Популярное') : (isShop ? 'Хиты' : 'Наборы'),
    price: 490 + idx * 350,
  }));

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeBrand}</title>
  <style>
    ${baseStyles(p)}
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
    .chip { padding: 7px 14px; border-radius: 999px; border: 1px solid var(--border); background: transparent; color: var(--muted); font-size: 13px; cursor: pointer; }
    .chip.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); }
    .thumb { height: 110px; border-radius: 10px; background: linear-gradient(135deg, var(--surface2), color-mix(in srgb, var(--accent) 22%, var(--surface))); border: 1px solid var(--border); display: flex; align-items: flex-end; padding: 10px; font-size: 11px; font-family: monospace; color: var(--muted); }
    .drawer { position: fixed; top: 0; right: 0; width: 320px; max-width: 92vw; height: 100vh; background: var(--surface); border-left: 1px solid var(--border); padding: 20px; display: flex; flex-direction: column; transform: translateX(100%); transition: transform .22s; z-index: 50; }
    .drawer.open { transform: translateX(0); }
  </style>
</head>
<body>
  <header class="header">
    <div class="container header-inner">
      <div class="brand"><span class="brand-dot">${safeInitial}</span>${safeBrand}</div>
      <button id="cart-open" class="btn btn-primary" type="button" style="padding:8px 14px;font-size:13px;">${isShop ? 'Корзина' : 'Выбрано'} (<span id="cart-count">0</span>)</button>
    </div>
  </header>

  <main class="container" style="padding:36px 20px 64px;">
    <span class="badge">${isShop ? 'Каталог магазина' : 'Веб-приложение'}</span>
    <h1 style="font-size:clamp(28px,4vw,40px);margin-top:14px;letter-spacing:-0.02em;">${safeBrand}</h1>
    <p style="margin-top:10px;color:var(--muted);max-width:640px;font-size:15px;">${escapeHtml(prompt.slice(0, 200))}</p>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:24px 0 20px;">
      <button class="chip active" type="button" data-filter="all">Все</button>
      <button class="chip" type="button" data-filter="${isShop ? 'Новинки' : 'Популярное'}">${isShop ? 'Новинки' : 'Популярное'}</button>
      <button class="chip" type="button" data-filter="${isShop ? 'Хиты' : 'Наборы'}">${isShop ? 'Хиты' : 'Наборы'}</button>
    </div>

    <div class="grid-3" id="catalog">
      ${catalog
        .map(
          (item) => `
          <article class="card" data-cat="${item.cat}" style="display:flex;flex-direction:column;gap:12px;">
            <div class="thumb">${item.cat}</div>
            <div>
              <h3 style="font-size:16px;font-weight:600;">${escapeHtml(item.title)}</h3>
              <p style="font-size:12px;color:var(--muted);margin-top:4px;">Доступно к заказу онлайн</p>
            </div>
            <div style="margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <strong>${item.price.toLocaleString('ru-RU')} ₽</strong>
              <button type="button" class="btn btn-ghost add-item" style="padding:7px 12px;font-size:12px;" data-title="${escapeHtml(item.title)}" data-price="${item.price}">Добавить</button>
            </div>
          </article>`,
        )
        .join('')}
    </div>
  </main>

  <aside id="drawer" class="drawer">
    <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:1px solid var(--border);">
      <strong>${isShop ? 'Корзина' : 'Ваш выбор'}</strong>
      <button id="cart-close" class="btn btn-ghost" type="button" style="padding:4px 10px;font-size:12px;">Закрыть</button>
    </div>
    <ul id="cart-list" style="list-style:none;margin-top:14px;display:grid;gap:10px;overflow:auto;flex:1;"></ul>
    <div style="border-top:1px solid var(--border);padding-top:14px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:12px;font-size:14px;">
        <span style="color:var(--muted);">Итого</span><strong id="cart-total">0 ₽</strong>
      </div>
      <button id="checkout" class="btn btn-primary" type="button" style="width:100%;">Оформить заказ</button>
    </div>
  </aside>

  <div id="toast" class="toast"></div>
  <script>
    const cart = [];
    const drawer = document.getElementById('drawer');
    const list = document.getElementById('cart-list');
    const countEl = document.getElementById('cart-count');
    const totalEl = document.getElementById('cart-total');
    const toast = document.getElementById('toast');
    let t;
    function show(m){ toast.textContent = m; toast.classList.add('show'); clearTimeout(t); t = setTimeout(() => toast.classList.remove('show'), 2200); }
    function renderCart(){
      countEl.textContent = String(cart.length);
      const sum = cart.reduce((s, i) => s + i.price, 0);
      totalEl.textContent = sum.toLocaleString('ru-RU') + ' ₽';
      list.textContent = '';
      if (!cart.length) {
        const empty = document.createElement('li');
        empty.style.cssText = 'font-size:13px;color:var(--muted);';
        empty.textContent = 'Пока пусто';
        list.appendChild(empty);
        return;
      }
      cart.forEach((i) => {
        const li = document.createElement('li');
        li.style.cssText = 'display:flex;justify-content:space-between;font-size:13px;padding:8px 0;border-bottom:1px solid var(--border);';
        const span = document.createElement('span');
        span.textContent = i.title;
        const strong = document.createElement('strong');
        strong.textContent = i.price + ' ₽';
        li.appendChild(span);
        li.appendChild(strong);
        list.appendChild(li);
      });
    }
    document.querySelectorAll('.add-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        cart.push({ title: btn.dataset.title, price: Number(btn.dataset.price) });
        renderCart();
        show('Добавлено: ' + btn.dataset.title);
      });
    });
    document.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        const f = chip.dataset.filter;
        document.querySelectorAll('#catalog article').forEach((el) => {
          el.style.display = f === 'all' || el.dataset.cat === f ? 'flex' : 'none';
        });
      });
    });
    document.getElementById('cart-open').addEventListener('click', () => { renderCart(); drawer.classList.add('open'); });
    document.getElementById('cart-close').addEventListener('click', () => drawer.classList.remove('open'));
    document.getElementById('checkout').addEventListener('click', () => {
      if (!cart.length) return show('Сначала добавьте позицию');
      cart.length = 0; renderCart(); drawer.classList.remove('open');
      show('Заказ оформлен в демо-режиме!');
    });
  </script>
</body>
</html>`;
}

export function generateWithBuiltinEngine(
  prompt: string,
  layout: LayoutType,
  refinement?: string,
): GeneratedSite {
  const combinedPrompt = refinement ? `${prompt}. Доработка: ${refinement}` : prompt;
  const brand = extractBrandName(prompt, layout);
  const slug = makeSlug(brand);
  const palette = pickPalette(combinedPrompt);
  const highlights = extractHighlights(combinedPrompt);

  let html = '';
  let screensCount = 6;
  if (layout === 'dashboard') {
    html = buildDashboardHtml(brand, combinedPrompt, highlights, palette);
    screensCount = 4;
  } else if (layout === 'app' || layout === 'shop') {
    html = buildAppOrShopHtml(brand, combinedPrompt, highlights, layout, palette);
    screensCount = layout === 'shop' ? 5 : 4;
  } else {
    html = buildLandingHtml(brand, combinedPrompt, highlights, palette);
    screensCount = 6;
  }

  return {
    title: brand,
    slug,
    html,
    screensCount,
    engine: 'engine',
    layout,
  };
}

export function downloadHtmlFile(filename: string, html: string): boolean {
  try {
    const safeName =
      filename.replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]+/g, '-').replace(/^-+|-+$/g, '') || 'site';
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.html`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export interface ChatEngineResult {
  reply: string;
  updatedSite?: GeneratedSite;
  suggestions: string[];
  layout: LayoutType;
}

function replaceCssVar(html: string, varName: string, value: string): string {
  const re = new RegExp(`(${varName}\\s*:\\s*)([^;]+)(;)`, 'i');
  if (re.test(html)) {
    return html.replace(re, `$1${value}$3`);
  }
  return html;
}

function insertBeforeClosingMainOrFooter(html: string, sectionHtml: string): string {
  if (/<\/main>/i.test(html)) {
    return html.replace(/<\/main>/i, `${sectionHtml}\n  </main>`);
  }
  if (/<footer[\s>]/i.test(html)) {
    return html.replace(/<footer([\s>])/i, `${sectionHtml}\n  <footer$1`);
  }
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${sectionHtml}\n</body>`);
  }
  return `${html}\n${sectionHtml}`;
}

function detectThemeOverride(lower: string): {
  label: string;
  vars: Record<string, string>;
} | null {
  if (/(светл|бел[а-я]*\s+тем|дневн[а-я]*\s+тем|light)/.test(lower)) {
    return {
      label: 'светлую тему',
      vars: {
        '--bg': '#f8fafc',
        '--surface': '#ffffff',
        '--surface2': '#f1f5f9',
        '--border': 'rgba(15,23,42,0.10)',
        '--text': '#0f172a',
        '--muted': 'rgba(15,23,42,0.62)',
        '--accent': '#16a34a',
        '--accent-text': '#ffffff',
      },
    };
  }
  if (/(т[её]мн|ночн[а-я]*\s+тем|dark)/.test(lower)) {
    return {
      label: 'тёмную тему',
      vars: {
        '--bg': '#09090b',
        '--surface': '#111114',
        '--surface2': '#18181c',
        '--border': 'rgba(255,255,255,0.09)',
        '--text': '#fafafa',
        '--muted': 'rgba(250,250,250,0.62)',
        '--accent': '#c8ff00',
        '--accent-text': '#09090b',
      },
    };
  }
  if (/(син[ийя]|голуб|лазур|небесн)/.test(lower)) {
    return { label: 'синий акцент', vars: { '--accent': '#38bdf8', '--accent-text': '#082f49' } };
  }
  if (/(красн|алый|бордо|рубин)/.test(lower)) {
    return { label: 'красный акцент', vars: { '--accent': '#fb7185', '--accent-text': '#2c0711' } };
  }
  if (/(зелен|изумруд|мята|бирюз)/.test(lower)) {
    return { label: 'зелёный акцент', vars: { '--accent': '#34d399', '--accent-text': '#022c22' } };
  }
  if (/(фиолет|сирен|лавандов|пурпур)/.test(lower)) {
    return { label: 'фиолетовый акцент', vars: { '--accent': '#a78bfa', '--accent-text': '#140b29' } };
  }
  if (/(оранж|золот|ж[её]лт|янтар|т[её]пл)/.test(lower)) {
    return { label: 'тёплый оранжевый акцент', vars: { '--accent': '#f59e0b', '--accent-text': '#140c04' } };
  }
  if (/(лайм|кислот|неон)/.test(lower)) {
    return { label: 'кислотно-лаймовый акцент', vars: { '--accent': '#c8ff00', '--accent-text': '#09090b' } };
  }
  return null;
}

function detectLayoutSwitch(lower: string): LayoutType | null {
  if (/(магазин|каталог|интернет-магазин|корзин[аы]|e-?commerce)/.test(lower)) return 'shop';
  if (/(дашборд|аналитик|crm|админк|таблиц[аы]\s+продаж)/.test(lower)) return 'dashboard';
  if (/(приложени[ея]|сервис|кабинет|трекер|меню\s+на\s+недел)/.test(lower)) return 'app';
  if (/(лендинг|одностраничн|промо-?страниц)/.test(lower)) return 'landing';
  return null;
}

function countSectionsClient(html: string): number {
  const matches = html.match(/<(section|header|footer|main|article)\b/gi);
  return Math.max(1, Math.min(24, matches ? matches.length : 4));
}

export function converseWithBuiltinEngine(params: {
  message: string;
  currentPrompt: string;
  currentLayout: LayoutType;
  currentTitle: string;
  currentSlug: string;
  currentHtml: string;
}): ChatEngineResult {
  const msg = params.message.trim();
  const lower = msg.toLowerCase();
  const hasSite = Boolean(params.currentHtml && params.currentHtml.trim().length > 50);

  // 1. Pure greeting / help / brainstorming (without modifying the site)
  const isGreeting =
    /^(привет|здравствуй|здравствуйте|хай|добрый\s+(день|вечер|утро)|ку|йоу|hello|hi)[!.,\s]*$/i.test(msg);
  const isHelpQuestion =
    /(что ты умеешь|как (ты|это) работаешь|чем можешь помочь|что добавить|посоветуй|иде[яи]|какие разделы)/.test(
      lower,
    ) && !/(создай|сделай|добавь|поменяй|измени|переделай|собери)/.test(lower);

  if (isGreeting) {
    return {
      layout: params.currentLayout,
      reply: hasSite
        ? `Привет! Работаем над «${params.currentTitle || 'проектом'}». Напиши, что поменять — например, тему, цвета, название или какой новый блок добавить.`
        : 'Привет! Я встроенный движок «Прототипики» — работаю мгновенно и без токенов. Опиши, какой сайт или приложение тебе нужно, и я сразу соберу рабочий прототип и буду дорабатывать его с тобой в чате!',
      suggestions: hasSite
        ? ['Добавь отзывы', 'Сделай светлую тему', 'Добавь калькулятор стоимости']
        : ['Лендинг кофейни «Зерно»', 'SaaS-дашборд для продаж', 'Магазин света и декора'],
    };
  }

  if (isHelpQuestion) {
    return {
      layout: params.currentLayout,
      reply: hasSite
        ? `Для «${params.currentTitle || 'сайта'}» я могу сразу в чате: переключить светлую/тёмную тему или цвет акцента, поменять название бренда, переделать формат (лендинг, дашборд, приложение, магазин) и добавить блоки — отзывы, калькулятор, контакты, гарантии или галерею. Что сделаем первым?`
        : 'Я умею собирать адаптивные лендинги, SaaS-дашборды, веб-приложения и интернет-магазины прямо в чате: можно обсудить структуру, поменять палитру, переименовать бренд и добавлять готовые интерактивные блоки.',
      suggestions: hasSite
        ? ['Добавь контакты', 'Добавь гарантию и преимущества', 'Сделай синий акцент']
        : ['Опиши проект кофейни', 'Собери интернет-магазин', 'Собери веб-приложение'],
    };
  }

  // 2. If there is no site yet, generate one and introduce it!
  if (!hasSite) {
    const requestedLayout = detectLayoutSwitch(lower) ?? params.currentLayout;
    const site = generateWithBuiltinEngine(msg, requestedLayout);
    const layoutNames: Record<LayoutType, string> = {
      landing: 'лендинг',
      dashboard: 'SaaS-дашборд',
      app: 'веб-приложение',
      shop: 'интернет-магазин',
    };
    return {
      layout: requestedLayout,
      updatedSite: site,
      reply: `Собрал ${layoutNames[requestedLayout]} «${site.title}» (${site.screensCount} блоков) — уже можно кликать в предпросмотре справа! Хочешь поменять цвета, название или добавить отзывы, калькулятор или контакты?`,
      suggestions: ['Сделай светлую тему', 'Добавь отзывы', 'Добавь калькулятор стоимости'],
    };
  }

  // 3. Apply targeted conversational edits to the existing site!
  let nextHtml = params.currentHtml;
  let nextTitle = params.currentTitle || 'Проект';
  let nextSlug = params.currentSlug || 'project.site';
  let nextLayout = params.currentLayout;
  const changes: string[] = [];

  // 3a. Layout conversion explicitly requested
  const wantsLayoutSwitch =
    /(переделай|преврати|сделай|поменяй|измени).*(магазин|каталог|дашборд|приложени|лендинг)/.test(lower) ||
    /^(магазин|дашборд|приложение|лендинг)[!.]?$/i.test(msg);
  const switchedLayout = wantsLayoutSwitch ? detectLayoutSwitch(lower) : null;
  if (switchedLayout && switchedLayout !== params.currentLayout) {
    const rebuilt = generateWithBuiltinEngine(
      params.currentPrompt || msg,
      switchedLayout,
      msg,
    );
    const layoutNames: Record<LayoutType, string> = {
      landing: 'лендинг',
      dashboard: 'SaaS-дашборд',
      app: 'веб-приложение',
      shop: 'интернет-магазин',
    };
    return {
      layout: switchedLayout,
      updatedSite: rebuilt,
      reply: `Пересобрал проект «${rebuilt.title}» в формате «${layoutNames[switchedLayout]}». Проверь навигацию и интерактивные элементы справа — если нужно, допилим детали!`,
      suggestions: ['Поменяй цвет на синий', 'Добавь контакты', 'Добавь отзывы'],
    };
  }

  // 3b. Brand rename
  const renameMatch = msg.match(
    /(?:назови|переименуй|поменяй\s+название(?:\s+на)?|новое\s+название)\s+[«"']?([^«"'»\n]{2,36})[»"']?/i,
  );
  if (renameMatch?.[1]) {
    const newBrand = renameMatch[1].replace(/[.!?]+$/, '').trim();
    if (newBrand && newBrand !== nextTitle) {
      const oldTitle = nextTitle;
      const safeOld = oldTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (oldTitle.length >= 2) {
        nextHtml = nextHtml.replace(new RegExp(safeOld, 'g'), escapeHtml(newBrand));
      }
      nextTitle = newBrand;
      nextSlug = makeSlug(newBrand);
      changes.push(`переименовал проект в «${newBrand}»`);
    }
  }

  // 3c. Theme / accent change
  const theme = detectThemeOverride(lower);
  if (theme) {
    for (const [k, v] of Object.entries(theme.vars)) {
      nextHtml = replaceCssVar(nextHtml, k, v);
    }
    changes.push(`применил ${theme.label}`);
  }

  // 3d. Add sections requested in chat
  if (/(отзыв|клиент[аы]\s+пиш|комментари)/.test(lower) && !/id="chat-reviews"/.test(nextHtml)) {
    const reviewsBlock = `
    <section id="chat-reviews" class="section" style="padding:52px 20px;border-top:1px solid var(--border);max-width:1120px;margin:0 auto;">
      <span class="badge">Отзывы</span>
      <h2 style="font-size:28px;margin:14px 0 24px;letter-spacing:-0.02em;">Что говорят клиенты</h2>
      <div class="grid-3" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;">
        <article class="card">
          <p style="font-size:14px;color:var(--text);">«Всё запустили быстрее, чем планировали. Интерфейс понятный, команда сразу включилась.»</p>
          <p style="margin-top:14px;font-size:12px;color:var(--muted);">Анна Соколова · Руководитель продукта</p>
        </article>
        <article class="card">
          <p style="font-size:14px;color:var(--text);">«Отлично выглядит и на телефоне, и на ноутбуке. Заявки пошли в первый же вечер.»</p>
          <p style="margin-top:14px;font-size:12px;color:var(--muted);">Дмитрий Волков · Основатель студии</p>
        </article>
        <article class="card">
          <p style="font-size:14px;color:var(--text);">«Приятный дизайн без лишнего шума и быстрая обратная связь. Рекомендую коллегам.»</p>
          <p style="margin-top:14px;font-size:12px;color:var(--muted);">Мария Орлова · Маркетолог</p>
        </article>
      </div>
    </section>`;
    nextHtml = insertBeforeClosingMainOrFooter(nextHtml, reviewsBlock);
    changes.push('добавил блок с отзывами клиентов');
  }

  if (/(калькулятор|расч[её]т\s+стоимости|посчитать\s+цен)/.test(lower) && !/id="chat-calc"/.test(nextHtml)) {
    const calcBlock = `
    <section id="chat-calc" class="section" style="padding:52px 20px;border-top:1px solid var(--border);max-width:1120px;margin:0 auto;">
      <div class="card" style="display:grid;gap:18px;max-width:680px;">
        <div>
          <span class="badge">Калькулятор</span>
          <h2 style="font-size:26px;margin-top:12px;letter-spacing:-0.02em;">Оцените стоимость за 10 секунд</h2>
        </div>
        <label style="display:grid;gap:8px;font-size:14px;">
          <span>Объём / количество единиц: <strong id="calc-units-val">5</strong></span>
          <input id="calc-units" type="range" min="1" max="30" value="5" style="accent-color:var(--accent);" />
        </label>
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid var(--border);">
          <span style="font-size:14px;color:var(--muted);">Ориентировочная цена</span>
          <strong id="calc-total" style="font-size:26px;color:var(--accent);">14 500 ₽</strong>
        </div>
      </div>
      <script>
        (function(){
          var slider = document.getElementById('calc-units');
          var valEl = document.getElementById('calc-units-val');
          var totalEl = document.getElementById('calc-total');
          if (!slider) return;
          slider.addEventListener('input', function(){
            var n = Number(slider.value || 1);
            valEl.textContent = String(n);
            totalEl.textContent = (n * 2900).toLocaleString('ru-RU') + ' ₽';
          });
        })();
      </script>
    </section>`;
    nextHtml = insertBeforeClosingMainOrFooter(nextHtml, calcBlock);
    changes.push('добавил интерактивный калькулятор стоимости');
  }

  if (/(контакт|адрес|телефон|карт[ау]|где\s+находи|связ[аь])/.test(lower) && !/id="chat-contacts"/.test(nextHtml)) {
    const contactsBlock = `
    <section id="chat-contacts" class="section" style="padding:52px 20px;border-top:1px solid var(--border);max-width:1120px;margin:0 auto;">
      <div class="card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px;">
        <div>
          <span class="badge">Контакты</span>
          <h2 style="font-size:24px;margin-top:12px;">Всегда на связи</h2>
          <p style="margin-top:8px;font-size:13px;color:var(--muted);">Отвечаем ежедневно с 09:00 до 21:00 по Москве.</p>
        </div>
        <div style="display:grid;gap:8px;font-size:14px;align-content:center;">
          <div><strong>Телефон:</strong> +7 (900) 123-45-67</div>
          <div><strong>Email:</strong> hello@${escapeHtml(nextSlug)}</div>
          <div><strong>Адрес:</strong> Москва, ул. Примерная, д. 12</div>
        </div>
      </div>
    </section>`;
    nextHtml = insertBeforeClosingMainOrFooter(nextHtml, contactsBlock);
    changes.push('добавил блок с контактами');
  }

  if (/(гарант|безопасн|доставк|услови[яй]|преимуществ)/.test(lower) && !/id="chat-guarantee"/.test(nextHtml)) {
    const guaranteeBlock = `
    <section id="chat-guarantee" class="section" style="padding:52px 20px;border-top:1px solid var(--border);max-width:1120px;margin:0 auto;">
      <span class="badge">Гарантии</span>
      <h2 style="font-size:26px;margin:14px 0 22px;letter-spacing:-0.02em;">Почему нам доверяют</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;">
        <div class="card"><strong>Быстрый запуск</strong><p style="margin-top:6px;font-size:13px;color:var(--muted);">Первый результат уже в день обращения.</p></div>
        <div class="card"><strong>Прозрачная цена</strong><p style="margin-top:6px;font-size:13px;color:var(--muted);">Никаких скрытых платежей и доплат.</p></div>
        <div class="card"><strong>Поддержка 7/7</strong><p style="margin-top:6px;font-size:13px;color:var(--muted);">Помогаем на каждом этапе запуска.</p></div>
      </div>
    </section>`;
    nextHtml = insertBeforeClosingMainOrFooter(nextHtml, guaranteeBlock);
    changes.push('добавил блок с гарантиями');
  }

  if (/(галере|портфолио|кейс|примеры\s+работ|фото)/.test(lower) && !/id="chat-gallery"/.test(nextHtml)) {
    const galleryBlock = `
    <section id="chat-gallery" class="section" style="padding:52px 20px;border-top:1px solid var(--border);max-width:1120px;margin:0 auto;">
      <span class="badge">Галерея</span>
      <h2 style="font-size:26px;margin:14px 0 22px;letter-spacing:-0.02em;">Примеры и кейсы</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;">
        <div class="card" style="padding:0;overflow:hidden;"><div style="height:120px;background:linear-gradient(135deg,var(--surface2),var(--accent));opacity:.85;"></div><div style="padding:14px;"><strong>Кейс №1</strong><p style="font-size:12px;color:var(--muted);margin-top:4px;">Рост заявок ×2.3 за месяц</p></div></div>
        <div class="card" style="padding:0;overflow:hidden;"><div style="height:120px;background:linear-gradient(135deg,var(--accent),var(--surface2));opacity:.75;"></div><div style="padding:14px;"><strong>Кейс №2</strong><p style="font-size:12px;color:var(--muted);margin-top:4px;">Запуск нового направления</p></div></div>
        <div class="card" style="padding:0;overflow:hidden;"><div style="height:120px;background:linear-gradient(135deg,var(--surface),var(--accent));opacity:.8;"></div><div style="padding:14px;"><strong>Кейс №3</strong><p style="font-size:12px;color:var(--muted);margin-top:4px;">Автоматизация заказов</p></div></div>
      </div>
    </section>`;
    nextHtml = insertBeforeClosingMainOrFooter(nextHtml, galleryBlock);
    changes.push('добавил галерею кейсов');
  }

  // 3e. Update headline if explicitly asked
  const headlineMatch = msg.match(/(?:заголовок|h1)\s+(?:на\s+)?[«"']([^«"'»\n]{3,90})[»"']/i);
  if (headlineMatch?.[1]) {
    const nextH1 = escapeHtml(headlineMatch[1].trim());
    if (/<h1[^>]*>[\s\S]*?<\/h1>/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(/(<h1[^>]*>)[\s\S]*?(<\/h1>)/i, `$1${nextH1}$2`);
      changes.push(`обновил заголовок на «${headlineMatch[1].trim()}»`);
    }
  }

  // 4. If we made concrete patches, return updated site and conversational summary!
  if (changes.length > 0) {
    return {
      layout: nextLayout,
      updatedSite: {
        title: nextTitle,
        slug: nextSlug,
        html: nextHtml,
        screensCount: countSectionsClient(nextHtml),
        engine: 'engine',
        layout: nextLayout,
      },
      reply: `Готово! Я ${changes.join(', ')}. Посмотри, как обновился макет справа. Что ещё доработаем?`,
      suggestions: ['Добавь контакты', 'Добавь калькулятор стоимости', 'Сделай светлую тему'].filter(
        (s) => !changes.some((c) => c.toLowerCase().includes(s.toLowerCase().split(' ')[1] || '___')),
      ).slice(0, 3),
    };
  }

  // 5. Otherwise, treat descriptive messages as a fresh refinement rebuild
  if (msg.length >= 16) {
    const rebuilt = generateWithBuiltinEngine(params.currentPrompt || msg, params.currentLayout, msg);
    return {
      layout: params.currentLayout,
      updatedSite: rebuilt,
      reply: `Обновил прототип «${rebuilt.title}» с учётом твоего пожелания: «${msg.slice(0, 80)}${msg.length > 80 ? '…' : ''}». Если хочешь точечно поправить цвета, название или добавить отзывы/калькулятор — просто напиши!`,
      suggestions: ['Добавь отзывы', 'Добавь контакты', 'Сделай синий акцент'],
    };
  }

  // 6. Short conversational remark — answer politely and suggest next steps!
  return {
    layout: params.currentLayout,
    reply: `Понял тебя! Для «${nextTitle}» могу сейчас поменять тему (светлую или тёмную), цвет акцента (синий, зелёный, фиолетовый, оранжевый), переименовать проект или добавить отзывы, калькулятор, гарантии, галерею или контакты. Напиши, с чего начнём.`,
    suggestions: ['Добавь отзывы', 'Сделай светлую тему', 'Добавь контакты'],
  };
}
