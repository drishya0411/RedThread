import type { Severity } from '../types/investigation';

interface SeverityBadgeProps {
  severity: Severity;
}

export function SeverityBadge({ severity }: SeverityBadgeProps) {
  return (
    <span className={`severity-badge severity-${severity}`}>
      <span>{severity}</span>
    </span>
  );
}
