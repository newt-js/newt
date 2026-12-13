import type { Report } from '../../changes/change-outcome'

export function jsonReport(report: Report): string {
  return JSON.stringify(report, null, 2)
}
