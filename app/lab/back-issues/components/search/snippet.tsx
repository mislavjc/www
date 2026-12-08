/** IA marks matches as {{{match}}}; set them in ink and strong. */
export const Snippet = ({ text }: { text: string }) => (
  <>
    {text.split(/(\{\{\{.*?\}\}\})/).map((part, i) =>
      part.startsWith('{{{') ? (
        <strong
          key={i}
          className="text-(--ds-ink)"
          style={{ fontWeight: 'var(--ds-strong)' }}
        >
          {part.slice(3, -3)}
        </strong>
      ) : (
        <span key={i}>{part}</span>
      ),
    )}
  </>
);
