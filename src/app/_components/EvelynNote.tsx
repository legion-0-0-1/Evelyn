/* eslint-disable @next/next/no-img-element */

export default function EvelynNote({ text }: { text: string | null }) {
  return (
    <section className="glass note" aria-label="A note from Evelyn">
      <img className="note-avatar" src="/evelyn.jpg" alt="" />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="note-name">Evelyn</div>
        {text ? (
          <p className="note-text" aria-live="polite">{text}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            <div className="skeleton" style={{ height: 16, width: '92%' }} />
            <div className="skeleton" style={{ height: 16, width: '70%' }} />
          </div>
        )}
      </div>
    </section>
  );
}
