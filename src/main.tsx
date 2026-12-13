import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Archive,
  ArrowRight,
  AudioLines,
  Braces,
  CalendarCheck,
  Check,
  ChevronRight,
  FileText,
  Github,
  Flower2,
  Heart,
  Image,
  IndianRupee,
  Ruler,
  Layers,
  Menu,
  ShieldCheck,
  Settings,
  Sparkles,
  Star,
  Video,
  Zap,
} from 'lucide-react';
import { categories, tools } from './catalog.ts';
import type { Tool } from './types/tool.ts';
import { ToolDialog } from './components/tool-dialog.tsx';
import { ToolCatalog } from './components/tool-catalog.tsx';
import { MyDay } from './my-day.tsx';
import { AchievementsPage } from './achievements-page.tsx';
import { ThemeSync } from './theme.tsx';
import { SettingsPage } from './settings-page.tsx';
import { SyncProvider } from './sync-context.tsx';
import type { PageView } from './types/page.ts';
import { AppDataProvider, useAppData } from './app-data-context.tsx';
import './styles.css';
import './tokens.css';
import './design.css';

const categoryIcons = [
  Layers,
  Image,
  FileText,
  Video,
  AudioLines,
  Braces,
  Archive,
  IndianRupee,
  Ruler,
  Flower2,
];

function pageFromHash(): PageView {
  switch (window.location.hash) {
    case '#my-day':
      return 'my-day';
    case '#achievements':
      return 'achievements';
    case '#settings':
      return 'settings';
    default:
      return 'tools';
  }
}

function App() {
  const { data, commit, error } = useAppData();
  const [page, setPage] = useState<PageView>(pageFromHash);
  const myDay = page === 'my-day';
  const achievements = page === 'achievements';
  const settings = page === 'settings';
  const [category, setCategory] = useState('All tools');
  const [search, setSearch] = useState('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const favorites = data.favorites;
  const [active, setActive] = useState<Tool | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const showHero =
    page === 'tools' &&
    category === 'All tools' &&
    !favoriteOnly &&
    !search.trim();
  useEffect(() => {
    function navigate() {
      setPage(pageFromHash());
      setMobileMenu(false);
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  function navigateTo(next: PageView) {
    setPage(next);
    setMobileMenu(false);
    window.location.hash = next === 'tools' ? '' : next;
  }
  function toggleFavorite(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((value) => value !== id)
      : [...favorites, id];
    commit({ ...data, favorites: next });
  }

  function selectCategory(value: string) {
    setCategory(value);
    setFavoriteOnly(false);
    setMobileMenu(false);
    navigateTo('tools');
  }

  return (
    <div className="app-shell">
      <ThemeSync />
      <aside className={`sidebar ${mobileMenu ? 'mobile-open' : ''}`}>
        <a className="brand" href="./">
          <img
            className="brand-icon"
            src="./icons/pocket-tools.svg"
            width="35"
            height="35"
            alt=""
          />
          Pocket<span className="brand-light">Tools</span>
          <span className="brand-dot">.</span>
        </a>
        <div className="workspace-label">YOUR EVERYDAY TOOLKIT</div>
        <button
          className={`nav-item ${myDay ? 'selected' : ''}`}
          onClick={() => navigateTo('my-day')}
        >
          <CalendarCheck size={19} />
          <span>My Day</span>
        </button>
        <button
          className={`nav-item ${achievements ? 'selected' : ''}`}
          onClick={() => navigateTo('achievements')}
        >
          <Sparkles size={19} />
          <span>Achievements</span>
        </button>
        <nav aria-label="Tool categories">
          {categories.map((value, index) => {
            const Icon = categoryIcons[index];
            return (
              <button
                key={value}
                className={`nav-item ${category === value && !favoriteOnly && page === 'tools' ? 'selected' : ''}`}
                onClick={() => selectCategory(value)}
              >
                <Icon size={19} />
                <span>{value}</span>
                <small>
                  {value === 'All tools'
                    ? tools.length
                    : tools.filter((tool) => tool.category === value).length}
                </small>
              </button>
            );
          })}
        </nav>
        <div className="nav-divider" />
        <button
          className={`nav-item ${favoriteOnly && page === 'tools' ? 'selected' : ''}`}
          onClick={() => {
            selectCategory('All tools');
            setFavoriteOnly(true);
          }}
        >
          <Star size={19} />
          <span>My favorites</span>
          <small>{favorites.length}</small>
        </button>
        <button
          className={`nav-item ${settings ? 'selected' : ''}`}
          onClick={() => navigateTo('settings')}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>
        <div className="sidebar-note">
          <span className="privacy-icon">
            <ShieldCheck size={24} />
          </span>
          <h3>Your files. Your business.</h3>
          <p>Everything happens in your browser. Nothing gets uploaded.</p>
          <span className="local-status">
            <i /> 100% local processing
          </span>
        </div>
        <a
          className="github-link"
          href="https://github.com/JayasuriyanRP/pocket-tools"
          target="_blank"
          rel="noreferrer"
        >
          <Github size={17} /> Open source on GitHub <ArrowRight size={15} />
        </a>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <button
            className="icon-button mobile-toggle"
            aria-label="Toggle navigation"
            aria-expanded={mobileMenu}
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            Your workspace <ChevronRight size={14} />
            <strong>
              {settings
                ? 'Settings'
                : achievements
                  ? 'Achievements'
                  : myDay
                    ? 'My Day'
                    : favoriteOnly
                      ? 'My favorites'
                      : category}
            </strong>
          </div>
          <button
            className="icon-button settings-link"
            aria-label="Open settings"
            onClick={() => navigateTo('settings')}
          >
            <Settings size={20} />
          </button>
          {showHero && (
            <span className="free-badge">
              <span /> Free. No sign-up. No catch.
            </span>
          )}
        </header>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <main>
          <div hidden={!myDay}>
            <MyDay />
          </div>
          <div hidden={!achievements}>
            <AchievementsPage />
          </div>
          {settings && <SettingsPage />}
          {page === 'tools' && (
            <>
              {showHero && (
                <section className="hero">
                  <div>
                    <span className="eyebrow">
                      <Sparkles size={15} /> A LITTLE HELP GOES A LONG WAY
                    </span>
                    <h1>
                      Small tools.
                      <br />
                      <span>Big possibilities.</span>
                    </h1>
                    <p>
                      Compress, convert, create. Your everyday tasks,
                      <br className="desktop-break" /> made a little easier —
                      and a whole lot more private.
                    </p>
                    <div className="hero-features">
                      <span>
                        <ShieldCheck size={16} /> Private by design
                      </span>
                      <span>
                        <Zap size={16} /> Free to use
                      </span>
                      <span>
                        <Heart size={16} /> No account needed
                      </span>
                    </div>
                  </div>
                  <div className="hero-art" aria-hidden="true">
                    <div className="orbit orbit-one" />
                    <div className="orbit orbit-two" />
                    <div className="art-tile tile-image">
                      <Image size={42} />
                    </div>
                    <div className="art-tile tile-pdf">
                      <FileText size={37} />
                      <small>PDF</small>
                    </div>
                    <div className="art-tile tile-code">
                      <Braces size={34} />
                    </div>
                    <div className="art-tile tile-video">
                      <Video size={35} />
                    </div>
                    <span className="art-spark spark-one">+</span>
                    <span className="art-spark spark-two">+</span>
                    <span className="art-dot" />
                  </div>
                </section>
              )}
              <ToolCatalog
                category={category}
                favoriteOnly={favoriteOnly}
                favorites={favorites}
                search={search}
                onSelectCategory={selectCategory}
                onSearchChange={setSearch}
                onToggleFavorite={toggleFavorite}
                onOpenTool={setActive}
              />
              {showHero && (
                <section className="trust-banner">
                  <span className="trust-icon">
                    <ShieldCheck size={26} />
                  </span>
                  <div>
                    <h3>
                      What happens in your browser, stays in your browser.
                    </h3>
                    <p>
                      No uploads. No tracking scripts. No awkward sign-ups. Just
                      tools that work for you.
                    </p>
                  </div>
                  <span className="trust-badge">
                    <Check size={15} /> Privacy first
                  </span>
                </section>
              )}
              <footer>
                <span>
                  © {new Date().getFullYear()} Pocket Tools. A little more done,
                  a little less effort.
                </span>
                <a
                  href="https://github.com/JayasuriyanRP/pocket-tools"
                  target="_blank"
                  rel="noreferrer"
                >
                  Built in the open <Github size={14} />
                </a>
              </footer>
            </>
          )}
        </main>
      </div>
      {active && (
        <ToolDialog
          key={active.id}
          tool={active}
          close={() => setActive(null)}
        />
      )}
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root.');
createRoot(root).render(
  <AppDataProvider>
    <SyncProvider>
      <App />
    </SyncProvider>
  </AppDataProvider>,
);
