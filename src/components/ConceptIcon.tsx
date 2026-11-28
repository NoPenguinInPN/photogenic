import type { ConceptId } from '../shared/style-profile';

export function ConceptIcon({ id }: { id: ConceptId }) {
  const props = {
    width: 44,
    height: 44,
    viewBox: '0 0 44 44',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    className: 'shrink-0 text-accent-ink',
    'aria-hidden': true,
  } as const;
  const frame = <rect x="3" y="7" width="38" height="30" rx="3" />;
  switch (id) {
    case 'ruleOfThirds':
      return <svg {...props}>{frame}<path d="M15.7 7v30M28.3 7v30M3 17h38M3 27h38" /><circle cx="28.3" cy="17" r="2.5" fill="currentColor" /></svg>;
    case 'leadingLines':
      return <svg {...props}>{frame}<path d="M7 37 22 15 37 37" /><circle cx="22" cy="13" r="2.5" fill="currentColor" /></svg>;
    case 'subframing':
      return <svg {...props}>{frame}<rect x="12" y="13" width="20" height="18" rx="2" /><circle cx="22" cy="22" r="3" fill="currentColor" /></svg>;
    case 'apertureDof':
      return <svg {...props}><circle cx="22" cy="22" r="15" /><circle cx="22" cy="22" r="6" /><path d="M22 7v9M37 22h-9M22 37v-9M7 22h9" /></svg>;
    case 'shutterMotion':
      return <svg {...props}><circle cx="29" cy="22" r="7" fill="currentColor" /><path d="M5 15h14M3 22h15M5 29h14" /></svg>;
    case 'iso':
      return <svg {...props}>{frame}<text x="22" y="27" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor" stroke="none">ISO</text></svg>;
  }
}
