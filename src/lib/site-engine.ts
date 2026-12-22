export type EngineType = 'yandexgpt' | 'engine';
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

export function downloadHtmlFile(filename: string, html: string) {
  const safeName = filename.replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]+/g, '-').replace(/^-+|-+$/g, '') || 'site';
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
