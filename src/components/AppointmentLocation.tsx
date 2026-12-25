import { site } from '@/data/site';

export default function AppointmentLocation({ address, homeService }: { address: string; homeService: boolean }) {
  if (homeService) return <p className="mt-4">Home Service: confirm your visit address with {site.owner} in Messages.</p>;
  if (!address) return <p className="mt-4 text-soft">Message {site.owner} for the appointment address.</p>;
  return <div className="mt-4"><p className="whitespace-pre-line">{address}</p><a className="inline-flex min-h-11 items-center" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer">View directions</a></div>;
}
