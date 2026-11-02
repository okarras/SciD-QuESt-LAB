import { useEffect, useState } from 'react';
import SiteLogo from './SiteLogo';

interface HeaderProps {
  onTryDemo: () => void;
}

export default function Header({ onTryDemo }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1201px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };

    desktop.addEventListener('change', closeOnDesktop);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={`site-header${menuOpen ? ' site-header--menu-open' : ''}`}>
      <div className="header-inner">
        <a href="#" className="logo" onClick={closeMenu}>
          <SiteLogo variant="header" />
        </a>
        <button
          type="button"
          className="header-menu-btn"
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="header-menu-btn__bars" />
          <span className="visually-hidden">{menuOpen ? 'Close menu' : 'Open menu'}</span>
        </button>
        <nav id="site-nav" className={`header-nav${menuOpen ? ' is-open' : ''}`} onClick={closeMenu}>
          <a href="#features" className="header-link">
            Features
          </a>
          <a href="#how-it-works" className="header-link">
            Architecture
          </a>
          <a href="#ai-prompt" className="header-link">
            ✨ AI Prompt
          </a>
          <a href="#code" className="header-link">
            Quick Start
          </a>
          <button type="button" onClick={onTryDemo} className="header-link">
            Demo
          </button>
          <a href="#benchmark" className="header-link header-link--benchmark">
            📊 Benchmark
          </a>
          <a href="#api" className="header-link">
            API
          </a>
          <a href="#contact" className="header-link">
            Contact
          </a>
          <a
            href="https://www.npmjs.com/package/@orkg/scidquest"
            target="_blank"
            rel="noreferrer"
            className="header-link header-link--npm"
          >
            📦 npm
          </a>
          <a
            href="https://gitlab.com/TIBHannover/orkg/scidquest"
            target="_blank"
            rel="noreferrer"
            className="header-link"
          >
            🦊 GitLab
          </a>
        </nav>
      </div>
    </header>
  );
}
