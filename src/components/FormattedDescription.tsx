import { Fragment } from 'react';

/** Renders **bold** segments safely (no HTML injection). */
const renderInline = (text: string) =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={i} className="font-semibold text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    )
  );

interface Props {
  text: string;
  className?: string;
}

/**
 * Displays product descriptions with paragraphs, bullet lists (•, -, *),
 * numbered lists (1.) and **bold** — all rendered as React nodes (XSS-safe).
 */
export default function FormattedDescription({ text, className = '' }: Props) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');

  return (
    <div className={`space-y-1.5 ${className}`}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-2" />;

        const bullet = line.match(/^[•\-*○◦▪]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={idx} className="flex gap-2 pl-1">
              <span className="text-primary mt-[1px] shrink-0">•</span>
              <span>{renderInline(bullet[1])}</span>
            </div>
          );
        }

        const numbered = line.match(/^(\d+)[.)]\s+(.*)$/);
        if (numbered) {
          return (
            <div key={idx} className="flex gap-2 pl-1">
              <span className="text-primary font-semibold shrink-0 tabular-nums">{numbered[1]}.</span>
              <span>{renderInline(numbered[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
