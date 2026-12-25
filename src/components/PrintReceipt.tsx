'use client';
export default function PrintReceipt() {
  return <button className="btn print:hidden" onClick={() => window.print()}>Print or save PDF</button>;
}
