function series<T>(count: number, draw: (i: number) => T) {
  return Array.from({ length: count }, (_, i) => draw(i));
}

function dot(col: number, row: number) {
  const x = (col - 9) * 8;
  const y = (row - 7) * 7.8;
  const fade = Math.max(0, Math.min(1, 1.31 - Math.hypot(x * 0.76, y) / 58));
  const wave = (1 + Math.cos((y + 14 * Math.sin(x / 24)) * 0.105)) / 2;
  const radius = Math.max(0.28, 3.38 * Math.sqrt(fade) * (0.32 + 0.68 * wave));
  // Combine all 285 dots in one path, in thousandths of a viewBox unit.
  const r = Math.round(radius * 1000);
  const arc = `a${r} ${r} 0 0 1 0`;
  return `M${x * 1000} ${Math.round(y * 1000) - r}${arc} ${2 * r}${arc} ${-2 * r}Z`;
}

const outline = { stroke: 'currentColor', fill: 'none' };

// The skill ID selects an index, so changing the order reassigns existing covers.
const patterns = [
  <g key="tiles" transform="translate(104 54) scale(0.95)">
    {series(2, i => (
      <path
        key={i}
        transform={`rotate(${180 * i})`}
        d="M-61 -27Q-61 -35 -53 -35H-35Q-28 -35 -28 -42V-48Q-28 -54 -22 -54H-11Q-5 -54 -5 -48V-38Q-5 -32 -11 -32H-18Q-25 -32 -25 -25V-11Q-25 -3 -17 -3H-10Q-2 -3 -2 5V23Q-2 31 -10 31H-20Q-28 31 -28 23V8Q-28 0 -36 0H-53Q-61 0 -61 -8Z"
      />
    ))}
  </g>,
  <path
    key="orbit"
    fillRule="evenodd"
    transform="translate(104 54) scale(0.93) rotate(-56)"
    d="M-55 0a55 55 0 1 0 110 0a55 55 0 1 0 -110 0ZM-49 0a40 40 0 1 0 80 0a40 40 0 1 0 -80 0ZM-44 0a27 27 0 1 0 54 0a27 27 0 1 0 -54 0ZM-38 0a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z"
  />,
  <path
    key="infinity"
    {...outline}
    strokeWidth={12}
    transform="translate(104 54) scale(0.86)"
    d="M-31 11C-52 35 -71 26 -71 0C-71 -26 -54 -38 -33 -14C-10 12 11 45 39 45C82 45 82 -45 39 -45C21 -45 3 -30 -13 -11"
  />,
  <g key="pinwheel" transform="translate(104 54) scale(0.97)">
    {series(4, i => <path key={i} transform={`rotate(${90 * i})`} d="M-15 -17A35 35 0 0 1 55 -17Z" />)}
  </g>,
  <g key="rings" transform="translate(108 51)" {...outline} strokeWidth={2.85}>
    {series(8, i => <circle key={i} cx={2.65 * i} cy={-1.35 * i} r={56 - i * 6.1} />)}
  </g>,
  <path
    key="field"
    transform="translate(108 51) scale(.001)"
    d={series(15, row => series(19, col => dot(col, row)).join('')).join('')}
  />,
  <g key="layers" transform="translate(108 51)" {...outline} strokeWidth={3}>
    {series(8, i => {
      const half = 11 + i * 5.55;
      return (
        <rect
          key={i}
          transform={`rotate(${-14 + i * 4.2})`}
          x={-half}
          y={-half}
          width={2 * half}
          height={2 * half}
          rx={3 + i * 1.82}
        />
      );
    })}
  </g>,
  <path
    key="arches"
    transform="translate(108 51)"
    {...outline}
    strokeWidth={4.4}
    d={series(7, i => {
      const r = 10 + i * 7.6;
      return `M${-r} 51V4a${r} ${r} 0 0 1 ${2 * r} 0V51`;
    }).join('')}
  />,
  <path
    key="pavilion"
    {...outline}
    strokeWidth={6.4}
    d={series(8, i => {
      const r = 93 - 10 * i;
      return `M${112 - r} 115V67A${r} ${r} 0 0 1 112 ${67 - r}H200`;
    }).join('')}
  />,
  <path
    key="turn"
    transform="translate(108 51)"
    {...outline}
    strokeWidth={4}
    d={series(8, i => {
      const a = 56 - i * 6.7;
      const b = 65 - a;
      return `M-74 ${-a}H-32A${a} ${a} 0 0 1 ${a - 32} 0A${b} ${b} 0 0 0 33 ${b}H74`;
    }).join('')}
  />,
  <g key="waves" transform="translate(108 51)" {...outline} strokeWidth={3.6}>
    {series(10, i => (
      <path key={i} transform={`translate(0 ${i * 7 - 31.5})`} d="M-76 8C-24 65 20 -65 76 -8" />
    ))}
  </g>,
  <path
    key="star"
    fillRule="evenodd"
    transform="translate(104 54) scale(0.94)"
    d="M-10 -52Q-10 -55 -7 -55L7 -55Q10 -55 10 -52L10 -24.142L29.698 -43.841Q31.820 -45.962 33.941 -43.841L43.841 -33.941Q45.962 -31.820 43.841 -29.698L24.142 -10L52 -10Q55 -10 55 -7L55 7Q55 10 52 10L24.142 10L43.841 29.698Q45.962 31.820 43.841 33.941L33.941 43.841Q31.820 45.962 29.698 43.841L10 24.142L10 52Q10 55 7 55L-7 55Q-10 55 -10 52L-10 24.142L-29.698 43.841Q-31.820 45.962 -33.941 43.841L-43.841 33.941Q-45.962 31.820 -43.841 29.698L-24.142 10L-52 10Q-55 10 -55 7L-55 -7Q-55 -10 -52 -10L-24.142 -10L-43.841 -29.698Q-45.962 -31.820 -43.841 -33.941L-33.941 -43.841Q-31.820 -45.962 -29.698 -43.841L-10 -24.142ZM0 -20C1 -7 7 -1 20 0C7 1 1 7 0 20C-1 7 -7 1 -20 0C-7 -1 -1 -7 0 -20Z"
  />,
];

export function MagazinePattern({ index, className }: { index: number; className: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 180 100" fill="currentColor">
      {patterns[index]}
    </svg>
  );
}
