interface CampusAssistLogoProps {
  /** Controls the emblem size: "sm" (chat avatar), "md" (header/sidebar), "lg" (welcome screen) */
  size?: "sm" | "md" | "lg";
  /** Show the CampusAssist title text next to the emblem */
  showText?: boolean;
  /** Light text variant for dark-blue surfaces */
  variant?: "default" | "light";
}

const SIZE_CLASSES = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-10 w-10 rounded-xl",
  lg: "h-16 w-16 rounded-2xl",
};

const ICON_SIZES = {
  sm: "h-5 w-5",
  md: "h-6 w-6",
  lg: "h-9 w-9",
};

/**
 * Custom SVG emblem for CampusAssist combining a university graduation cap
 * with an AI chat spark in our blue-and-white theme.
 */
export function CampusAssistLogo({
  size = "md",
  showText = false,
  variant = "default",
}: CampusAssistLogoProps) {
  const titleColor =
    variant === "light" ? "text-white" : "text-slate-900";
  const subtitleColor =
    variant === "light" ? "text-blue-200" : "text-blue-700";

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center bg-gradient-to-br from-blue-600 via-blue-700 to-blue-900 shadow-md shadow-blue-900/20 ring-2 ring-blue-100`}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={ICON_SIZES[size]}
          aria-hidden="true"
        >
          {/* Graduation cap top */}
          <path
            d="M16 6L4 11.5L16 17L28 11.5L16 6Z"
            fill="white"
            fillOpacity="0.96"
          />
          {/* Cap base / academic shield curve */}
          <path
            d="M9 14.5V20.2C9 22.1 12.1 24 16 24C19.9 24 23 22.1 23 20.2V14.5L16 17.7L9 14.5Z"
            fill="white"
            fillOpacity="0.82"
          />
          {/* Tassel */}
          <path
            d="M25.5 13V19.5"
            stroke="#BFDBFE"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="25.5" cy="20.5" r="1.4" fill="#DBEAFE" />
          {/* Small AI sparkle */}
          <path
            d="M26 5.5L26.6 7.1L28.2 7.7L26.6 8.3L26 9.9L25.4 8.3L23.8 7.7L25.4 7.1L26 5.5Z"
            fill="#93C5FD"
          />
        </svg>
      </div>

      {showText && (
        <div className="leading-tight text-left">
          <span className={`block text-base font-bold tracking-tight ${titleColor}`}>
            CampusAssist
          </span>
          <span className={`block text-xs font-medium ${subtitleColor}`}>
            Parul University Helpdesk
          </span>
        </div>
      )}
    </div>
  );
}
