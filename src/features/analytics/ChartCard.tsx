import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';

export interface ChartTable {
  head: string[];
  rows: (string | number)[][];
}

/** A chart with its numbers underneath, for screen readers and for exact values. */
export function ChartCard({ title, note, table, children }: {
  title: string;
  note?: string;
  table?: ChartTable;
  children: ReactNode;
}) {
  return (
    <Card className="space-y-3 p-4 print:break-inside-avoid" role="group" aria-label={title}>
      <div>
        <h3 className="font-semibold">{title}</h3>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
      {table && table.rows.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-primary">View as table</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{title}</caption>
              <thead className="border-b border-border text-muted-foreground">
                <tr>{table.head.map((h) => <th key={h} scope="col" className="py-1.5 pr-4 font-medium whitespace-nowrap">{h}</th>)}</tr>
              </thead>
              <tbody>
                {table.rows.map((row, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    {row.map((cell, j) => j === 0
                      ? <th key={j} scope="row" className="py-1.5 pr-4 font-medium">{cell}</th>
                      : <td key={j} className="py-1.5 pr-4 whitespace-nowrap tabular-nums">{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </Card>
  );
}

export const NotEnough = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);
