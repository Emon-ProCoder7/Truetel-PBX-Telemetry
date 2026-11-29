// Minimal single-family line-icon set for the AI Call Notes page. Inline SVG,
// no icon-library dependency: 20x20 viewBox, 1.6 stroke, round caps/joins,
// currentColor so each usage site controls tint via CSS.

import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  width: 16,
  height: 16,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function IconPhoneIn(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7 3l3 3-3 3M10 6H3" transform="translate(0 0)" />
      <path d="M4 4v3a9 9 0 0 0 9 9h3a1.5 1.5 0 0 0 1.5-1.5v-1.3a1 1 0 0 0-.76-.97l-2.2-.55a1 1 0 0 0-1 .27l-.7.7a7 7 0 0 1-4.45-4.45l.7-.7a1 1 0 0 0 .27-1l-.55-2.2A1 1 0 0 0 7.8 4H6.5A2.5 2.5 0 0 0 4 4Z" />
    </svg>
  );
}

export function IconPhoneOut(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7 9l3-3-3-3M10 6H3" />
      <path d="M4 4v3a9 9 0 0 0 9 9h3a1.5 1.5 0 0 0 1.5-1.5v-1.3a1 1 0 0 0-.76-.97l-2.2-.55a1 1 0 0 0-1 .27l-.7.7a7 7 0 0 1-4.45-4.45l.7-.7a1 1 0 0 0 .27-1l-.55-2.2A1 1 0 0 0 7.8 4H6.5A2.5 2.5 0 0 0 4 4Z" />
    </svg>
  );
}

export function IconDeviceApp(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="6" y="2.5" width="8" height="15" rx="1.6" />
      <path d="M9.3 14.7h1.4" />
    </svg>
  );
}

export function IconDeviceDesk(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="6" width="14" height="9" rx="1.4" />
      <path d="M7 9.2h.01M10 9.2h.01M13 9.2h.01M7 12h.01M10 12h.01M13 12h.01M8.5 3.2l-1 2.8M11.5 3.2l1 2.8" />
    </svg>
  );
}

export function IconDeviceUnknown(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <path d="M7.8 7.8a2.2 2.2 0 1 1 3.3 1.9c-.8.5-1.1.9-1.1 1.8" />
      <path d="M10 14.1h.01" />
    </svg>
  );
}

export function IconClock(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <path d="M10 6v4.2l2.8 1.8" />
    </svg>
  );
}

export function IconCheckCircle(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <path d="M6.8 10.2l2.1 2.1 4.3-4.6" />
    </svg>
  );
}

export function IconAlertTriangle(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 3.3l7.2 12.7a1 1 0 0 1-.87 1.5H3.67a1 1 0 0 1-.87-1.5L10 3.3Z" />
      <path d="M10 8.2v3.2M10 14.1h.01" />
    </svg>
  );
}

export function IconSkip(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 5v10l7-5-7-5Z" />
      <path d="M14 5v10" />
    </svg>
  );
}

export function IconMail(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.6" y="4.5" width="14.8" height="11" rx="1.6" />
      <path d="M3.2 5.3L10 10.8l6.8-5.5" />
    </svg>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="7.5" y="7.5" width="9" height="9.5" rx="1.4" />
      <path d="M12.6 7.1V4.9a1.4 1.4 0 0 0-1.4-1.4H4.9a1.4 1.4 0 0 0-1.4 1.4v6.3a1.4 1.4 0 0 0 1.4 1.4h2.1" />
    </svg>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="9" cy="9" r="5.6" />
      <path d="M13.2 13.2L17 17" />
    </svg>
  );
}

export function IconChevronDown(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 7.5l5 5 5-5" />
    </svg>
  );
}

export function IconSparkle(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 2.5l1.4 4.1 4.1 1.4-4.1 1.4L10 13.5l-1.4-4.1-4.1-1.4 4.1-1.4L10 2.5Z" />
      <path d="M15.8 13.5l.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6.6-1.7Z" />
    </svg>
  );
}

export function IconPlay(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <path d="M8.3 7.2l4.8 2.8-4.8 2.8V7.2Z" />
    </svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  );
}

export function IconClipboard(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="4.2" y="4" width="11.6" height="13.5" rx="1.6" />
      <rect x="7.2" y="2.5" width="5.6" height="3" rx="1" />
    </svg>
  );
}

export function IconSpinner(props: IconProps) {
  return (
    <svg {...base} {...props} strokeWidth={1.8}>
      <path d="M10 3.2a6.8 6.8 0 1 0 6.8 6.8" />
    </svg>
  );
}
