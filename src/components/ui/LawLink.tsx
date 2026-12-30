import { LAWS } from '@/config/laws'
import { cn } from '@/lib/cn'

/** Link to the official text of a law. Opens in a new tab so nothing typed on the page is lost. */
export function LawLink({ law = 'dataPrivacy', children, className }: { law?: keyof typeof LAWS; children?: string; className?: string }) {
  return (
    <a href={LAWS[law].url} target="_blank" rel="noopener noreferrer" className={cn('font-semibold text-info underline', className)}>
      {children ?? LAWS[law].name}<span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}
