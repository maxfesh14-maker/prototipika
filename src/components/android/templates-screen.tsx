import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { type LayoutType } from '@/lib/site-engine';
import { ProtoMockup } from '@/components/landing/proto-mockup';
import { plural } from '@/lib/plural';
import { triggerHaptic } from '@/lib/android-settings';

interface TemplateItem {
  id: string;
  title: string;
  category: LayoutType;
  kind: string;
  headline: string;
  description: string;
  screens: number;
  prompt: string;
}

const CATEGORIES: Array<{ id: 'all' | LayoutType; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'landing', label: 'Лендинги' },
  { id: 'shop', label: 'Магазины' },
  { id: 'app', label: 'Приложения' },
  { id: 'dashboard', label: 'Дашборды' },
];

const TEMPLATES: TemplateItem[] = [
  {
    id: 'coffee',
    title: 'Кофейня «Зерно»',
    category: 'landing',
    kind: 'Лендинг',
    headline: 'Своя обжарка и бронь столика',
    description: 'Авторское меню, подписка на доставку зерна домой и онлайн-бронь.',
    screens: 5,
    prompt:
      'Сайт кофейни «Зерно»: своя обжарка, авторское меню, подписка на доставку зерна домой и бронь столика онлайн.',
  },
  {
    id: 'metrika',
    title: '«МетрикаПро»',
    category: 'dashboard',
    kind: 'Дашборд',
    headline: 'План-факт по менеджерам',
    description: 'Воронка сделок, график выручки и таблица активных клиентов.',
    screens: 4,
    prompt:
      'Дашборд аналитики «МетрикаПро» для отдела продаж: воронка сделок, план-факт менеджеров, график выручки и таблица клиентов.',
  },
  {
    id: 'lunch-app',
    title: '«Сытый Офис»',
    category: 'app',
    kind: 'Приложение',
    headline: 'Обеды на неделю к 12:30',
    description: 'Меню комбо по дням, корзина заказа и история доставок в офис.',
    screens: 6,
    prompt:
      'Веб-приложение корпоративных обедов «Сытый Офис»: меню на неделю, выбор комбо, корзина заказа и история доставок к 12:30.',
  },
  {
    id: 'forma-shop',
    title: '«Форма Свет»',
    category: 'shop',
    kind: 'Магазин',
    headline: 'Минималистичный свет и декор',
    description: 'Каталог ламп и аксессуаров, фильтры по категориям и быстрый заказ.',
    screens: 6,
    prompt:
      'Магазин минималистичного света и декора «Форма»: каталог ламп и аксессуаров, фильтры по категориям, корзина и быстрый заказ.',
  },
  {
    id: 'severny-veter',
    title: '«Северный ветер»',
    category: 'landing',
    kind: 'Лендинг',
    headline: 'Выходные в карельском лесу',
    description: 'Сайт турбазы: домики, бани, прокат лодок и бронирование.',
    screens: 5,
    prompt:
      'Сайт турбазы «Северный ветер» в Карелии: домики, бани, прокат и бронирование через форму без звонков.',
  },
  {
    id: 'medkarta',
    title: '«МедКарта»',
    category: 'app',
    kind: 'Приложение',
    headline: 'Приём сегодня, 14:20',
    description: 'Расписание врачей, карта приёмов и напоминания перед визитом.',
    screens: 8,
    prompt:
      'Приложение клиники «МедКарта»: запись к врачу, расписание специалистов, карта приёмов и напоминания перед визитом.',
  },
  {
    id: 'lavka-remesel',
    title: '«Лавка Ремёсел»',
    category: 'shop',
    kind: 'Магазин',
    headline: 'Керамика ручной работы',
    description: 'Каталог мастеров, карточки товаров, корзина и доставка.',
    screens: 6,
    prompt:
      'Магазин керамики ручной работы «Лавка Ремёсел»: каталог мастеров, карточки товаров, корзина и доставка.',
  },
];

export function TemplatesScreen({
  hapticsEnabled,
  onUseTemplate,
}: {
  hapticsEnabled: boolean;
  onUseTemplate: (prompt: string, layout: LayoutType) => void;
}) {
  const [filter, setFilter] = useState<'all' | LayoutType>('all');

  const visible =
    filter === 'all'
      ? TEMPLATES
      : TEMPLATES.filter((item) => item.category === filter);

  return (
    <div className="a-fade-up space-y-5">
      {/* Swipeable category tabs */}
      <div
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0"
        role="group"
        aria-label="Фильтр шаблонов"
      >
        {CATEGORIES.map((cat) => {
          const active = filter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                triggerHaptic(8, hapticsEnabled);
                setFilter(cat.id);
              }}
              aria-pressed={active}
              className={cn(
                'm3-press min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-medium',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-surface-container text-muted-foreground hover:text-foreground',
              )}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((tpl) => (
          <article
            key={tpl.id}
            className="flex flex-col overflow-hidden rounded-[24px] border border-border bg-surface-container"
          >
            <div className="aspect-[16/10] border-b border-border bg-background p-3.5">
              <ProtoMockup layout={tpl.category} headline={tpl.headline} />
            </div>
            <div className="flex flex-1 flex-col p-4">
              <div className="text-xs text-muted-foreground">
                {tpl.kind} · {tpl.screens}{' '}
                {plural(tpl.screens, 'экран', 'экрана', 'экранов')}
              </div>
              <h3 className="mt-1 text-base font-semibold text-foreground">
                {tpl.title}
              </h3>
              <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted-foreground">
                {tpl.description}
              </p>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(12, hapticsEnabled);
                  onUseTemplate(tpl.prompt, tpl.category);
                }}
                className="m3-press mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-surface-high text-sm font-semibold text-foreground hover:bg-primary hover:text-primary-foreground"
              >
                Собрать по шаблону
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
