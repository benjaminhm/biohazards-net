'use client'

/*
 * components/AppModeSwitcher.tsx
 *
 * Unified staff-only navigation cementing the Hazmat Management mental model:
 *   1. Home             — Overview tiles & quick access (/)
 *   2. Workspace        — OpCos & Clients Connector (/cobid)
 *   3. Document Engine  — Field Jobs, AI Scoping & PDFs (/jobs/queue)
 */

export function useWorkspaceHref(): string {
  return '/cobid'
}

export default function AppModeSwitcher({
  active,
  variant = 'surface',
}: {
  active: 'home' | 'workspace' | 'engine'
  variant?: 'surface' | 'rail' | 'darkbar'
}) {
  const isDarkBar = variant === 'darkbar'
  const wrapBg = isDarkBar ? '#0F172A' : variant === 'rail' ? 'var(--rail-surface)' : 'var(--surface)'
  const wrapBorder = isDarkBar ? '#1E293B' : variant === 'rail' ? 'var(--rail-border)' : 'var(--border)'
  const inactiveColor = isDarkBar ? '#94A3B8' : variant === 'rail' ? 'var(--rail-muted)' : 'var(--text-muted)'

  const linkStyle = (isActive: boolean): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '5px 11px',
    fontSize: 12,
    fontWeight: 600,
    borderRadius: 7,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    transition: 'background 0.15s, color 0.15s, border-color 0.15s',
    background: isActive
      ? isDarkBar
        ? '#F8FAFC'
        : 'var(--accent)'
      : 'transparent',
    color: isActive
      ? isDarkBar
        ? '#020617'
        : 'var(--accent-fg)'
      : inactiveColor,
    border: '1px solid transparent',
  })

  return (
    <div
      role="navigation"
      aria-label="Hazmat Management Mode"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        padding: 2,
        borderRadius: 9,
        border: `1px solid ${wrapBorder}`,
        background: wrapBg,
      }}
    >
      {/* Full document navigation ensures RootLayout re-mounts cleanly when switching between
          Home / Document Engine (staff shell with UserProvider) and Workspace (cobid shell). */}
      <a href="/" style={linkStyle(active === 'home')} title="Hazmat Management Home">
        <span>Home</span>
      </a>
      <a href="/jobs/queue" style={linkStyle(active === 'engine')} title="Field Jobs, AI Scoping & Document Engine">
        <span>Document Engine</span>
      </a>
      <a href="/cobid" style={linkStyle(active === 'workspace')} title="OpCos & Clients Connector">
        <span>Workspace</span>
      </a>
    </div>
  )
}
