import type { IconProps } from "@opal/types";

// Wordmark: the previous vector paths spelled "Onyx". The brand is now
// Nelth-IA, so the mark is rendered as text while keeping the same box.
const SvgOnyxTyped = ({ size, ...props }: IconProps) => (
  <svg
    height={size}
    width={size !== undefined ? size * (152 / 64) : undefined}
    viewBox="0 0 152 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <text
      x="0"
      y="50"
      textLength="150"
      lengthAdjust="spacingAndGlyphs"
      fill="var(--theme-primary-05)"
      style={{
        fontFamily: "var(--font-chat-message)",
        fontWeight: 700,
        fontSize: "48px",
      }}
    >
      Nelth-IA
    </text>
  </svg>
);
export default SvgOnyxTyped;
