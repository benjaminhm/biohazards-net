'use client'

/*
 * components/JobWorkspaceBridgeButton.tsx
 *
 * Placed inside Document Engine job views (/jobs/[id] and /jobs/queue).
 * Checks if a Co-Bid Workspace is already linked to this job:
 *   - Linked   -> "Open Workspace (CB-2026-XXXX) ↗"
 *   - Unlinked -> "Send to Workspace →" (opens + New Workspace pre-filled from this job)
 */
import { useEffect, useState } from 'react'
import { useWorkspaceHref } from '@/components/AppModeSwitcher'

interface LinkedWorkspaceSummary {
  id: string
  reference: string
  title: string
}

export default function JobWorkspaceBridgeButton({
  jobId,
  compact = false,
}: {
  jobId: string
  compact?: boolean
}) {
  const baseHref = useWorkspaceHref()
  const [linked, setLinked] = useState<LinkedWorkspaceSummary | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoaded(false)
    setLinked(null)
    fetch(`/api/cobid/linked-jobs?jobId=${encodeURIComponent(jobId)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return
        const list = Array.isArray(d?.workspaces) ? (d.workspaces as LinkedWorkspaceSummary[]) : []
        setLinked(list[0] ?? null)
        setLoaded(true)
      })
      .catch(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [jobId])

  if (!loaded) return null

  const href = linked
    ? `${baseHref}?workspace=${encodeURIComponent(linked.id)}`
    : `${baseHref}?createFromJob=${encodeURIComponent(jobId)}`

  return (
    <a
      href={href}
      title={
        linked
          ? `Open linked Workspace ${linked.reference} (${linked.title})`
          : 'Create a Co-Bid Workspace pre-filled from this Document Engine job'
      }
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: compact ? '5px 10px' : '6px 12px',
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 600,
        textDecoration: 'none',
        whiteSpace: 'nowrap',
        background: linked ? 'var(--accent)' : 'var(--surface)',
        color: linked ? 'var(--accent-fg)' : 'var(--text)',
        border: linked ? '1px solid transparent' : '1px solid var(--border-2)',
      }}
    >
      <span>{linked ? `Workspace · ${linked.reference} ↗` : 'Send to Workspace →'}</span>
    </a>
  )
}
