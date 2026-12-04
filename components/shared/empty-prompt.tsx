import type { ReactNode } from "react";

export function EmptyPrompt({
  children,
  action,
  className = "",
}: {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`reading-lookup-prompt ${className}`.trim()}>
      <span className="reading-lookup-mark" aria-hidden="true">
        ?
      </span>
      <div className="empty-prompt-copy">
        <span>{children}</span>
        {action}
      </div>
    </div>
  );
}
