import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { LEGAL_UPDATED, LEGAL_VERSION, PRIVACY_NOTICE, TERMS_OF_USE, type LegalBlock, type LegalDoc } from '@/config/legal'
import { ArrowLeft } from '@/icons'
import { PublicLayout } from './PublicLayout'

export const PrivacyPage = () => <LegalPage doc={PRIVACY_NOTICE} />
export const TermsPage = () => <LegalPage doc={TERMS_OF_USE} />

const jumpTo = (id: string) => {
  const el = document.getElementById(id)
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  el?.focus({ preventScroll: true })
}

function LegalPage({ doc }: { doc: LegalDoc }) {
  const navigate = useNavigate()
  useEffect(() => { window.scrollTo({ top: 0 }) }, [doc])
  // Opened from a link in a new tab: there is no page to go back to.
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/'))
  return (
    <PublicLayout minimal>
      <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-8 sm:py-10">
        <button type="button" onClick={back} className="bmis-press inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-[length:calc(15px*var(--fs))] font-semibold text-ink-muted hover:text-navy-900">
          <ArrowLeft className="size-4" /> Back
        </button>
        <h1 className="mt-3 font-display text-[length:calc(32px*var(--fs))] leading-tight font-extrabold tracking-tight text-navy-900">{doc.title}</h1>
        <p className="mt-1 text-[length:calc(14.5px*var(--fs))] text-ink-muted">Version {LEGAL_VERSION.slice(1)} · Last updated {LEGAL_UPDATED}</p>
        <p className="mt-4 max-w-[760px] text-[length:calc(17px*var(--fs))] leading-relaxed text-ink-nav">{doc.intro}</p>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:items-start lg:gap-10">
          <nav aria-label="On this page" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
            <p className="label-caps mb-1">On this page</p>
            <ol>
              {doc.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} onClick={(e) => { e.preventDefault(); jumpTo(s.id) }} className="flex min-h-11 items-center text-[length:calc(15px*var(--fs))] text-ink-nav hover:text-navy-900 hover:underline lg:min-h-9">{s.title}</a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="rounded-[var(--radius-card)] border border-line bg-surface px-5 sm:px-8">
            {doc.sections.map((s) => (
              <section key={s.id} aria-labelledby={s.id} className="border-t border-line-soft py-7 first:border-t-0">
                <h2 id={s.id} tabIndex={-1} className="scroll-mt-24 font-display text-[length:calc(20px*var(--fs))] font-extrabold text-navy-900 outline-none">{s.title}</h2>
                <div className="mt-3 max-w-[720px] space-y-3 text-[length:calc(16px*var(--fs))] leading-relaxed text-ink-nav">
                  {s.blocks.map((b, i) => <Block key={i} block={b} />)}
                </div>
              </section>
            ))}
          </article>
        </div>
      </div>
    </PublicLayout>
  )
}

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === 'string') return <p>{block}</p>
  if ('list' in block) return <ul className="list-disc space-y-1.5 pl-5 marker:text-ink-muted">{block.list.map((t) => <li key={t}>{t}</li>)}</ul>
  return (
    <dl className="divide-y divide-line-soft border-y border-line-soft">
      {block.rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-1 gap-x-5 py-2.5 sm:grid-cols-[190px_minmax(0,1fr)]">
          <dt className="font-semibold text-navy-900">{k}</dt>
          <dd className="break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}
