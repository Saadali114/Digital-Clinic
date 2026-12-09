import Link from 'next/link';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container" style={{ paddingBottom: 'var(--space-8)' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 'var(--space-8)',
            marginBottom: 'var(--space-8)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-3)' }}>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                style={{ color: 'var(--color-primary)' }}
                aria-hidden="true"
              >
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                <path d="M12 5v6m-3-3h6" />
              </svg>
              <strong style={{ fontSize: 'var(--font-size-lg)', color: 'var(--color-text-primary)' }}>MediConnect</strong>
            </div>
            <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)' }}>
              A connected digital clinic platform connecting patients with verified healthcare specialists and accessible medical resources.
            </p>
          </div>

          <div>
            <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-3)' }}>
              Platform Navigation
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)' }}>
              <li>
                <Link href="/" className="nav-link" style={{ padding: 0 }}>Home</Link>
              </li>
              <li>
                <Link href="/doctors" className="nav-link" style={{ padding: 0 }}>Find Doctors</Link>
              </li>
              <li>
                <Link href="/diseases" className="nav-link" style={{ padding: 0 }}>Disease Encyclopedia</Link>
              </li>
              <li>
                <Link href="/medicines" className="nav-link" style={{ padding: 0 }}>Medicine Reference</Link>
              </li>
              <li>
                <Link href="/ai-assistant" className="nav-link" style={{ padding: 0 }}>AI Health Assistant</Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="nav-link" style={{ padding: 0 }}>How It Works</Link>
              </li>
              <li>
                <Link href="/#features" className="nav-link" style={{ padding: 0 }}>Platform Features</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-3)' }}>
              Portals & Access
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)' }}>
              <li>
                <Link href="/login" className="nav-link" style={{ padding: 0 }}>Sign In</Link>
              </li>
              <li>
                <Link href="/register" className="nav-link" style={{ padding: 0 }}>Create Patient Account</Link>
              </li>
              <li>
                <Link href="/register?role=DOCTOR" className="nav-link" style={{ padding: 0 }}>Join as Doctor</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-3)' }}>
              Safety & Verification
            </h4>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', lineHeight: 'var(--line-height-relaxed)' }}>
              All practitioners in our public directory are verified through structured credential checks. In case of a medical emergency, please call your local emergency service immediately.
            </p>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--color-border)',
            paddingTop: 'var(--space-6)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 'var(--space-4)',
            fontSize: 'var(--font-size-xs)',
            color: 'var(--color-text-muted)',
          }}
        >
          <div>
            © {new Date().getFullYear()} MediConnect. All rights reserved. Built with Next.js App Router and Node.js Express REST API.
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <span className="badge badge-patient">Phase 2: Discovery & Dashboards</span>
            <span className="badge badge-doctor">RBAC Secured</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
