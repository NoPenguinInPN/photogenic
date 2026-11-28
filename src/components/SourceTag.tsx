export function SourceTag({ source }: { source: 'exif' | 'estimate' | 'mixed' }) {
  const label = source === 'exif' ? 'From photo data' : source === 'mixed' ? 'Photo data + AI estimate' : 'AI estimate';
  const tone = source === 'exif' ? 'bg-accent text-accent-ink' : 'bg-ai text-ai-ink';
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{label}</span>;
}
