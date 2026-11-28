import { useId } from 'react';

const CAMERA_PATH =
  'M14 30 a6 6 0 0 1 6 -6 h10 l4 -7 a3 3 0 0 1 2.6 -1.5 h22.8 a3 3 0 0 1 2.6 1.5 l4 7 h10 a6 6 0 0 1 6 6 v38 a6 6 0 0 1 -6 6 h-62 a6 6 0 0 1 -6 -6 z ' +
  'M50 38 a14 14 0 1 0 0.01 0 z';

export function CameraFill() {
  const clipId = useId();
  return (
    <svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true" data-testid="camera-fill">
      <defs>
        <clipPath id={clipId}>
          <path d={CAMERA_PATH} clipRule="evenodd" />
        </clipPath>
      </defs>
      <path d={CAMERA_PATH} fillRule="evenodd" fill="none" strokeWidth="3" strokeLinejoin="round" className="stroke-line" />
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="100" height="100" className="pg-fill fill-accent-ink" />
      </g>
    </svg>
  );
}
