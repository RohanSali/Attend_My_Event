export function renderFormattedDescription(text) {
  if (!text) return null;
  const lines = String(text).split("\n");
  return lines.map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|https?:\/\/[^\s)]+)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? "mt-1.5" : ""}>
        {tokens.map((tok, i) => {
          if (!tok) return null;
          if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
            return (
              <strong key={i} className="font-semibold text-[#17324d]">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (
            tok.startsWith("*") &&
            tok.endsWith("*") &&
            !tok.startsWith("**") &&
            tok.length > 2
          ) {
            return (
              <em key={i} className="italic text-[#1e3a56]">
                {tok.slice(1, -1)}
              </em>
            );
          }
          if (/^https?:\/\//.test(tok)) {
            return (
              <a
                key={i}
                href={tok}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#2f6f96] underline break-all hover:text-[#17324d]"
              >
                {tok}
              </a>
            );
          }
          return <span key={i}>{tok}</span>;
        })}
      </p>
    );
  });
}
