'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/apiClient';
import type { UserSummary } from '@/types';
import { NotificationBell } from '@/components/notifications/NotificationBell';

export function Header() {
  const router = useRouter();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    apiClient.auth
      .me()
      .then((data) => {
        if (mounted && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {
        if (mounted) {
          setUser(null);
        }
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiClient.auth.logout();
      setUser(null);
      setMobileMenuOpen(false);
      router.push('/login');
      router.refresh();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="header">
      <div className="container header-inner" style={{ position: 'relative' }}>
        <Link href="/" className="brand" onClick={closeMenu}>
          <svg
            className="brand-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            <path d="M12 5v6m-3-3h6" />
          </svg>
          <span>MediConnect</span>
        </Link>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          className="btn btn-secondary btn-sm"
          style={{ display: 'none' }}
          id="mobile-nav-toggle"
        >
          {mobileMenuOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          )}
        </button>

        <nav aria-label="Main Navigation">
          <ul className={`nav-links ${mobileMenuOpen ? 'nav-links-mobile-open' : ''}`}>
            <li>
              <Link href="/" className="nav-link" onClick={closeMenu}>
                Home
              </Link>
            </li>
            <li>
              <Link href="/doctors" className="nav-link" onClick={closeMenu}>
                Find Doctors
              </Link>
            </li>
            <li>
              <Link href="/diseases" className="nav-link" onClick={closeMenu}>
                Diseases
              </Link>
            </li>
            <li>
              <Link href="/medicines" className="nav-link" onClick={closeMenu}>
                Medicines
              </Link>
            </li>
            <li>
              <Link href="/ai-assistant" className="nav-link" onClick={closeMenu}>
                AI Assistant
              </Link>
            </li>
            <li>
              <Link href="/#how-it-works" className="nav-link" onClick={closeMenu}>
                How It Works
              </Link>
            </li>
            <li>
              <Link href="/#features" className="nav-link" onClick={closeMenu}>
                Features
              </Link>
            </li>
            {!isLoading && user ? (
              <>
                {user.role === 'PATIENT' && (
                  <li>
                    <Link href="/patient" className="nav-link" onClick={closeMenu}>
                      Patient Portal
                    </Link>
                  </li>
                )}
                {user.role === 'DOCTOR' && (
                  <li>
                    <Link href="/doctor" className="nav-link" onClick={closeMenu}>
                      Doctor Workspace
                    </Link>
                  </li>
                )}
                {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
                  <li>
                    <Link href="/admin" className="nav-link" onClick={closeMenu}>
                      Admin Console
                    </Link>
                  </li>
                )}
                <li>
                  <NotificationBell />
                </li>
                <li>
                  <span className={`badge badge-${user.role.toLowerCase()}`}>
                    {user.role}
                  </span>
                </li>
                <li>
                  <button onClick={handleLogout} className="btn btn-secondary btn-sm">
                    Sign Out
                  </button>
                </li>
              </>
            ) : !isLoading ? (
              <>
                <li>
                  <Link href="/login" className="nav-link" onClick={closeMenu}>
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>
                    Create Account
                  </Link>
                </li>
              </>
            ) : null}
          </ul>
        </nav>
      </div>

      <style jsx>{`
        @media (max-width: 768px) {
          #mobile-nav-toggle {
            display: inline-flex !important;
          }
          .nav-links {
            display: none;
            position: absolute;
            top: 64px;
            left: 0;
            right: 0;
            background-color: var(--color-surface);
            border-bottom: 1px solid var(--color-border);
            padding: var(--space-4);
            flex-direction: column;
            align-items: flex-start;
            gap: var(--space-2);
            box-shadow: var(--shadow-lg);
            z-index: 100;
          }
          .nav-links-mobile-open {
            display: flex !important;
          }
        }
      `}</style>
    </header>
  );
}
