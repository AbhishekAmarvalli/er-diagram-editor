export default function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <img
      className="logo-mark"
      src="/app-icon-96.png"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
