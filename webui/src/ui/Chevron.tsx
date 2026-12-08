/** Стрелка раскрытия строки дерева. */
export function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={open ? "tw-chev" : "tw-chev shut"}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5.5 7.5 4.5 4.5 4.5-4.5" />
    </svg>
  );
}

/** Стрелка кнопки, которая открывает список. */
export function ButtonChevron() {
  return (
    <svg
      className="btn-chev"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5.5 7.75 4.5 4.5 4.5-4.5" />
    </svg>
  );
}
