import type { ReactNode } from "react";

export function StartCard({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`reading-start-card ${className}`.trim()}>
      <div className="reading-start-copy">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
        {children}
        {action}
      </div>
    </div>
  );
}
