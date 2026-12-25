import StyleNote from '@/components/StyleNote';
import type { ListItem } from '@/data/services';

export default function PriceList({ items }: { items: ListItem[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-baseline justify-between gap-4 border-b border-ink/18 py-[0.6rem] font-semibold"
        >
          <span>
            {item.name}
            {item.note && <StyleNote note={item.note} className="mt-[0.2rem] text-[0.875rem] leading-[1.4] font-normal" />}
          </span>
          <span className="text-[1.0625rem] leading-[1.3] font-semibold">${item.price}</span>
        </li>
      ))}
    </ul>
  );
}
