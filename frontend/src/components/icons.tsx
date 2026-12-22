const icon = (path: React.ReactNode) =>
  function Icon({ size = 16 }: { size?: number }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {path}
      </svg>
    )
  }

export const EditIcon = icon(<path d="M10.8 2.8l2.4 2.4L5.6 12.8l-3 .6.6-3z" />)
export const DeleteIcon = icon(
  <path d="M2.8 4.4h10.4M6.4 4.2V2.8h3.2v1.4M4.2 4.6l.6 8.6h6.4l.6-8.6M6.8 7v3.8M9.2 7v3.8" />,
)
export const PlusIcon = icon(<path d="M8 3v10M3 8h10" />)
export const SearchIcon = icon(<path d="M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM10.6 10.6L14 14" />)
export const CloseIcon = icon(<path d="M4 4l8 8M12 4l-8 8" />)
export const UpIcon = icon(<path d="M8 13V3.4M4 7l4-4 4 4" />)
export const DownIcon = icon(<path d="M8 3v9.6M4 9l4 4 4-4" />)
export const ChevronIcon = icon(<path d="M4 6l4 4 4-4" />)
export const CalendarIcon = icon(
  <path d="M2.6 3.8h10.8v9.4H2.6zM2.6 6.8h10.8M5.4 2.2v2.6M10.6 2.2v2.6" />,
)
export const CallIcon = icon(
  <path d="M5.4 2.4L3 3.2c-.2 5 4.8 10 9.8 9.8l.8-2.4-3-1.6-1.4 1.2C7.600 9.400 6.600 8.400 5.800 6.800L7 5.400z" />,
)
export const EmailIcon = icon(<path d="M2 3.800h12v8.400H2zM2.200 4.200L8 8.800l5.800-4.600" />)
export const NoteIcon = icon(
  <path d="M3.200 2.400h9.600v7.800l-3.200 3.400H3.200zM5.600 5.600h4.800M5.600 8.200h3" />,
)
export const CheckIcon = icon(<path d="M3.400 8.400l3 3 6.200-6.600" />)
export const AlertIcon = icon(
  <path d="M8 14.400A6.400 6.400 0 1 0 8 1.600a6.400 6.400 0 0 0 0 12.800zM8 4.800v3.800M8 11.200v.01" />,
)
export const MoonIcon = icon(<path d="M13.6 9.9A5.8 5.8 0 0 1 6.1 2.4a5.8 5.8 0 1 0 7.5 7.5z" />)
export const SunIcon = icon(
  <path d="M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM8 1.4v1.3M8 13.3v1.3M1.4 8h1.3M13.3 8h1.3M3.3 3.3l.9.9M11.8 11.8l.9.9M3.3 12.7l.9-.9M11.8 4.2l.9-.9" />,
)
