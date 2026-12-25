import type { Priced, Size } from '@/data/services';

interface Props {
  caption: string;
  rowHeader: string;
  rows: { label: string; note?: string; prices: Partial<Record<Size, Priced>> }[];
  columns: Size[];
}

const pad = 'px-2 py-[0.7rem] text-left align-top max-[30rem]:px-[0.3rem] max-[23.5rem]:px-[0.125rem]';
const headCell = `${pad} border-b border-ink/35 text-[0.875rem] font-semibold max-[30rem]:text-[0.8125rem] max-[23.5rem]:text-[0.75rem]`;
const bodyCell = `${pad} border-b border-ink/18`;

export default function PriceMatrix({ caption, rowHeader, rows, columns }: Props) {
  return (
    <div className="overflow-x-auto no-scrollbar">
      <table className="w-full border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${headCell} pl-0 max-[30rem]:pl-0`}>
              {rowHeader}
            </th>
            {columns.map((column) => (
              <th key={column} scope="col" className={headCell}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className={`${bodyCell} pl-0 font-semibold max-[30rem]:pl-0`}>
                {row.label}
                {row.note && (
                  <small className="mt-[0.2rem] block max-w-[34ch] text-[0.875rem] leading-[1.4] font-normal max-[23.5rem]:text-[0.75rem]">
                    {row.note}
                  </small>
                )}
              </th>
              {columns.map((column) => {
                const item = row.prices[column];
                return (
                  <td key={column} className={bodyCell}>
                    {item ? (
                      <span className="text-[clamp(0.9375rem,1.6vw,1.0625rem)] leading-[2] font-medium max-[23.5rem]:text-[0.875rem]">${item.price}</span>
                    ) : (
                      <span aria-label="Not offered">-</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
