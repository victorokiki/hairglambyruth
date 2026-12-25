// Ruth's notes for a style, one line each, in her own wording.
export default function StyleNote({ note, className = '' }: { note: string[]; className?: string }) {
  return (
    <span className={`block ${className}`}>
      {note.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </span>
  );
}
