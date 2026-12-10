export default function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      className="logo-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="ER Diagram Studio"
    >
      <rect x="1.6" y="10.4" width="9.2" height="11.2" rx="2.2" />
      <line x1="4.4" y1="14.3" x2="8" y2="14.3" />
      <line x1="4.4" y1="17.7" x2="7" y2="17.7" />
      <path d="M16 7.4 21.3 16 16 24.6 10.7 16Z" />
      <rect x="21.2" y="10.4" width="9.2" height="11.2" rx="2.2" />
      <line x1="24" y1="14.3" x2="27.6" y2="14.3" />
      <line x1="24" y1="17.7" x2="26.6" y2="17.7" />
    </svg>
  );
}
