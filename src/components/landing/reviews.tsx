import { Star } from "lucide-react";
import { Reveal } from "./reveal";
import { SectionHeading } from "./section-heading";

const REVIEWS = [
  {
    name: "Марина Ковалёва",
    role: "продакт-менеджер, финтех «Расчёт»",
    avatar: "/avatars/marina.webp",
    quote:
      "Собрали прототип личного кабинета за вечер до показа инвесторам. Правки вносили текстом прямо на встрече — это сработало сильнее любых слайдов.",
  },
  {
    name: "Дмитрий Соколов",
    role: "владелец кофейни «Зерно»",
    avatar: "/avatars/dmitry.webp",
    quote:
      "Я не дизайнер и не программист. Описал кофейню двумя абзацами, получил сайт с меню и доставкой и показал подрядчику. Договорились за день, а не за месяц.",
  },
  {
    name: "Анна Лебедева",
    role: "руководитель дизайна, «Точка Опоры»",
    avatar: "/avatars/anna.webp",
    quote:
      "Используем Прототипику на этапе брифов: первый вариант структуры готов раньше, чем джун откроет Figma. Доводим сами, но старт всегда есть.",
  },
  {
    name: "Игорь Савельев",
    role: "тимлид разработки, «ГудВейв»",
    avatar: "/avatars/igor.webp",
    quote:
      "Главная польза — заказчик перестал спорить о том, как «примерно вот так». Кликает по прототипу и формулирует задачи конкретно. Спринты стали спокойнее.",
  },
];

export function Reviews() {
  return (
    <section
      id="reviews"
      className="scroll-mt-20 border-t border-white/[0.06] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <SectionHeading
          index="05"
          kicker="Отзывы"
          title="Команды показывают прототипы, а не описания"
          description="Продакты, владельцы бизнеса, дизайнеры и разработчики — каждый экономит свой этап согласования."
        />
        <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.06] md:grid-cols-2 lg:mt-12">
          {REVIEWS.map((review, i) => (
            <Reveal
              key={review.name}
              delay={(i % 2) * 80}
              className="bg-background p-6 sm:p-7"
            >
              <figure className="flex h-full flex-col">
                <div
                  className="flex gap-0.5"
                  aria-label="Оценка: 5 из 5"
                  role="img"
                >
                  {Array.from({ length: 5 }).map((_, star) => (
                    <Star
                      key={star}
                      className="h-3.5 w-3.5 fill-acid text-acid"
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-white/80">
                  «{review.quote}»
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-white/[0.06] pt-4">
                  <img
                    src={review.avatar}
                    alt={review.name}
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-full border border-white/10 object-cover"
                  />
                  <div>
                    <div className="text-sm font-medium text-white">
                      {review.name}
                    </div>
                    <div className="mt-0.5 text-xs text-white/45">
                      {review.role}
                    </div>
                  </div>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
