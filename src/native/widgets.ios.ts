import { todayVietnam, solarToLunar, isValidDate, vietnamHour } from '../lib/calendar';
import { dailyQuote } from '../data/quotes';
export async function refreshWidgets() {
  const { default: DayWidget } = await import('../widgets/LunarDayWidget');
  const nowMs = Date.now();
  const baseHourMs = Math.floor(nowMs / 3600000) * 3600000;
  const entries = [];
  // Keep only 2 entries (current hour + next hour boundary) so WidgetKit never exceeds the 30MB Jetsam limit when archiving background images
  for (let i = 0; i < 2; i++) {
    const entryMs = baseHourMs + i * 3600000;
    const entryDate = new Date(entryMs);
    const d = todayVietnam(entryDate);
    if (!isValidDate(d)) break;
    const h = vietnamHour(entryDate);
    const lunar = solarToLunar(d), quote = dailyQuote(d, h);
    entries.push({
      date: i === 0 ? new Date(nowMs) : entryDate,
      props: {
        solar: `Tháng ${d.month} · ${d.year}`,
        day: String(d.day),
        lunar: `${lunar.day}/${lunar.month}${lunar.leap ? ' nhuận' : ''}`,
        quote: quote.poem,
        poem: quote.poem,
        chapter: quote.chapter,
        stale: false,
      },
    });
  }
  DayWidget.updateTimeline(entries);
  return true;
}
