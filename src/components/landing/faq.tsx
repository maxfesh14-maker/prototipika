"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SectionHeading } from "./section-heading";

const FAQS = [
  {
    q: "Чем это отличается от конструктора сайтов?",
    a: "В конструкторе вы собираете всё руками: расставляете блоки, подбираете стили. Прототипика сама предлагает структуру и экраны по описанию, а вы проверяете и правите. Это быстрее на старте и полезнее, когда дизайн-решений ещё нет.",
  },
  {
    q: "Нужны ли навыки дизайна или программирования?",
    a: "Нет. Достаточно описать продукт обычным языком — как коллеге. Навыки пригодятся на этапе тонкой настройки стилей, но и без них прототип будет аккуратным и презентабельным.",
  },
  {
    q: "Что я получу на выходе?",
    a: "Кликабельный прототип с мобильной и десктопной версиями, ссылку для заказчика с комментированием, а на платных тарифах — экспорт в Figma и React-код.",
  },
  {
    q: "ИИ поймёт описание из специфичной предметной области?",
    a: "В большинстве случаев да. Если чего-то не хватает, сервис задаст уточняющие вопросы до сборки. Непонятные термины можно пояснить прямо в описании или добавить в правила проекта.",
  },
  {
    q: "Можно ли использовать прототип как готовый сайт?",
    a: "Прототип — инструмент проверки гипотез и согласования. Для продакшена заберите React-код или передайте прототип разработке: он снимает половину вопросов по объёму работ.",
  },
  {
    q: "Сколько стоит попробовать?",
    a: "Тариф «Старт» бесплатный: три проекта и до пяти экранов в каждом. Карта не нужна, ограничений по времени нет.",
  },
];

export function Faq() {
  return (
    <section
      id="faq"
      className="scroll-mt-20 border-t border-white/[0.06] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <SectionHeading
            index="06"
            kicker="Вопросы"
            title="Коротко о главном"
            description="Собрали то, что чаще всего спрашивают перед первым проектом."
          />
        </div>
        <Accordion type="single" collapsible className="mt-1">
          {FAQS.map((item, i) => (
            <AccordionItem
              key={item.q}
              value={`q-${i}`}
              className="border-white/[0.08]"
            >
              <AccordionTrigger className="py-4 text-left text-[15px] font-medium text-white/85 hover:no-underline hover:text-white">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="pb-4 text-sm leading-relaxed text-white/55">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
