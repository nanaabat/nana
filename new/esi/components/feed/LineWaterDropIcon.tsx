type Props = {
  className?: string;
};

/** Water drop for Drop a Line (ladder feels like a drop landing on a rung). */
export function LineWaterDropIcon({ className = "" }: Props) {
  return (
    <svg
      className={`ii1-line-drop ${className}`.trim()}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <path
        d="M12 3.2c0 0 6.4 7.1 6.4 11.2A6.4 6.4 0 0 1 12 20.8 6.4 6.4 0 0 1 5.6 14.4C5.6 10.3 12 3.2 12 3.2Z"
        fill="currentColor"
      />
    </svg>
  );
}
