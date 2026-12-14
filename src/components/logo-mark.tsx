import type { CSSProperties } from "react";

/**
 * Renders the organization logo as a solid theme-coloured mark: the file's alpha
 * channel is used as a mask and `currentColor` fills it, so the logo always
 * matches the palette (gold on the dark sidebar and on the ivory login screen).
 */
export function LogoMark({
  src,
  className,
  label = "لوگوی سازمان",
}: {
  src: string;
  className: string;
  label?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`logo-mask ${className}`}
      style={{ "--logo-src": `url(${src})` } as CSSProperties}
    />
  );
}
