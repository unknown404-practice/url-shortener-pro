import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDispatch, useSelector } from "react-redux";
import { API_BASE_URL } from "../api/axiosInstance";
import { createShortUrl, deleteShortUrl, updateShortUrl } from "../api/shortUrl.api";
import { getAllUserUrls, logoutUser } from "../api/user.api";
import { logout } from "../store/slice/authSlice";
import ChunkErrorBoundary from "./ChunkErrorBoundary";
import {
  IconActivity,
  IconBolt,
  IconCheck,
  IconCopy,
  IconExternal,
  IconGithub,
  IconGlobe,
  IconInfinite,
  IconLink,
  IconMonitor,
  IconPhone,
  IconShield,
  IconTablet,
  IconTrash,
  IconX,
} from "./Icons";

const QrCodeModal = lazy(() => import("./QrCodeModal"));

const SESSION_LINKS_KEY = "snapedge_session_links";
const TOAST_KIND_CLASS = {
  success: "cyber-toast--success",
  error: "cyber-toast--error",
};

function renderToastIcon(kind) {
  if (kind === "success") return <IconCheck size={16} />;
  if (kind === "error") return <IconX size={16} />;
  return null;
}

const FEATURES = [
  {
    icon: <IconBolt size={26} />,
    title: "Instant edge redirects",
    body: "Short links resolve in a single hop. No splash pages, no interstitials, no waiting rooms — straight to the target.",
  },
  {
    icon: <IconLink size={26} />,
    title: "Custom aliases",
    body: "Claim a memorable alias like /edge instead of a random code. 3 to 32 characters, letters, numbers, dashes and underscores.",
  },
  {
    icon: <IconMonitor size={26} />,
    title: "Every screen, one build",
    body: "One responsive layout from a 320 px phone to an 8 K workstation. Navigation, grids and tables all reflow automatically.",
  },
  {
    icon: <IconActivity size={26} />,
    title: "Live click tracking",
    body: "Every redirect bumps the counter in real time. Watch the table and HUD stats update as traffic flows through your edges.",
  },
  {
    icon: <IconShield size={26} />,
    title: "Validated by default",
    body: "Only http:// and https:// targets are accepted, aliases are checked for collisions, and every input reports its own errors inline.",
  },
  {
    icon: <IconGlobe size={26} />,
    title: "Zero-dependency styling",
    body: "The interface is built on cybercore-css, a pure CSS cyberpunk design system — no JavaScript shipped by the framework itself.",
  },
];

const DEVICES = [
  {
    icon: <IconMonitor size={26} />,
    title: "Desktop & laptop",
    range: "1024 px and up",
    body: "Full nav bar, multi-column grids, wide stat HUD and hover states tuned for mouse and trackpad precision.",
  },
  {
    icon: <IconTablet size={26} />,
    title: "Tablet & iPad",
    range: "768 – 1023 px",
    body: "Grids collapse to two columns, buttons keep generous touch targets, and the layout works in portrait or landscape.",
  },
  {
    icon: <IconPhone size={26} />,
    title: "Mobile",
    range: "320 – 767 px",
    body: "Hamburger nav, single-column flow, horizontally scrollable link table and enlarged 44 px+ touch controls.",
  },
  {
    icon: <IconInfinite size={26} />,
    title: "Everything else",
    range: "TV · console · watch",
    body: "Fluid clamp() typography, no hover-dependent features and reduced-motion respect mean it renders on any web-capable device.",
  },
];

const FAQS = [
  {
    q: "What exactly is SnapEdge?",
    a: "SnapEdge is a cyberpunk-styled URL shortener powered by a production MERN + Redis LFU backend. The interface — shortening form, alias picker, live link table, stats HUD — connects directly to the Express API.",
  },
  {
    q: "Which devices does it work on?",
    a: "All of them. The layout reflows through three framework breakpoints (under 480 px, under 768 px, above 1024 px), typography uses fluid clamp() sizes, the link table scrolls inside its own region on narrow screens, and touch targets stay at 44 px or larger.",
  },
  {
    q: "How do custom aliases work?",
    a: "Sign in and type an alias of 3–32 characters (letters, numbers, dashes, underscores) before shortening. If it is free, the short link becomes your-host/your-alias. If it is taken or reserved, you get an inline error and can pick another.",
  },
  {
    q: "Is the interface accessible?",
    a: "Yes. The design system targets WCAG 2.2 AA: visible focus rings, 4.5:1 text contrast, keyboard-operable navigation and accordion, screen-reader labels on every icon button, and full support for prefers-reduced-motion and high-contrast modes.",
  },
  {
    q: "Where does the link data live?",
    a: "All links are persisted in MongoDB and cached in Redis (allkeys-lfu) for sub-20ms redirects. Signed-in users automatically sync their full link history across sessions.",
  },
];

function normalizeBackendLink(doc) {
  return {
    id: doc._id || doc.id || doc.short_url,
    code: doc.short_url || doc.code,
    longUrl: doc.full_url || doc.longUrl,
    clicks: typeof doc.clicks === "number" ? doc.clicks : 0,
    isActive: doc.isActive !== false,
    expiresAt: doc.expiresAt || null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).getTime() : Date.now(),
    isSessionOnly: Boolean(doc.isSessionOnly),
  };
}

function loadSessionLinks() {
  try {
    const raw = sessionStorage.getItem(SESSION_LINKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.code === "string" &&
          /^[a-zA-Z0-9_-]{3,32}$/.test(item.code) &&
          typeof item.longUrl === "string" &&
          /^https?:\/\//i.test(item.longUrl)
      )
      .map((item) => ({
        ...item,
        clicks: typeof item.clicks === "number" && Number.isFinite(item.clicks) ? item.clicks : 0,
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : Date.now(),
      }));
  } catch {
    return [];
  }
}

function formatTimestamp(ts) {
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) {
    return { iso: "", label: "—" };
  }
  return { iso: date.toISOString(), label: date.toLocaleString() };
}

export default function SnapedgeApp() {
  const [url, setUrl] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const [slugError, setSlugError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [sessionLinks, setSessionLinks] = useState(loadSessionLinks);
  const [navOpen, setNavOpen] = useState(false);
  const [qrTarget, setQrTarget] = useState(null);
  const [pendingUrlId, setPendingUrlId] = useState(null);
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);
  const timersRef = useRef(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    };
  }, []);

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useSelector((state) => state.auth);

  const {
    data: userUrls = [],
    isError: userUrlsError,
    error: userUrlsErrorObj,
  } = useQuery({
    queryKey: ["userUrls"],
    queryFn: getAllUserUrls,
    enabled: isAuthenticated,
    refetchInterval: 30_000,
    retry: (failureCount, err) => err?.status !== 401 && failureCount < 1,
  });

  useEffect(() => {
    if (isAuthenticated && userUrlsError && userUrlsErrorObj?.status === 401) {
      dispatch(logout());
      queryClient.removeQueries({ queryKey: ["currentUser"] });
      queryClient.removeQueries({ queryKey: ["userUrls"] });
      queryClient.removeQueries({ queryKey: ["urlAnalytics"] });
    }
  }, [isAuthenticated, userUrlsError, userUrlsErrorObj, dispatch, queryClient]);

  const links = useMemo(() => {
    if (isAuthenticated) {
      return userUrls.map(normalizeBackendLink);
    }
    return sessionLinks;
  }, [isAuthenticated, userUrls, sessionLinks]);

  const pushToast = useCallback((kind, title, message) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, kind, title, message }]);
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 4600);
    timersRef.current.add(timer);
  }, []);

  const [notFoundSlug] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("notfound");
  });

  useEffect(() => {
    if (notFoundSlug) {
      window.history.replaceState({}, "", window.location.pathname);
      pushToast("error", "Edge not found", `No link is registered for /${notFoundSlug.slice(0, 64)}.`);
    }
  }, [notFoundSlug, pushToast]);

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_LINKS_KEY, JSON.stringify(sessionLinks));
    } catch {
      /* ignore storage quota errors */
    }
  }, [sessionLinks]);

  const totalClicks = links.reduce((sum, l) => sum + l.clicks, 0);

  const copyText = useCallback(
    async (text) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard API unavailable");
        }
        await navigator.clipboard.writeText(text);
        pushToast("success", "Copied to clipboard", text);
      } catch {
        let copied = false;
        try {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand("copy");
          document.body.removeChild(ta);
        } catch {
          copied = false;
        }
        if (copied) {
          pushToast("success", "Copied to clipboard", text);
        } else {
          pushToast("error", "Copy failed", "Copy the link manually from the terminal.");
        }
      }
    },
    [pushToast]
  );

  async function handleShorten(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setSlugError("");

    const trimmedUrl = url.trim();
    const trimmedSlug = slug.trim();

    if (!trimmedUrl) {
      setError("Paste a long URL to compress.");
      return;
    }

    if (trimmedSlug && !isAuthenticated) {
      setSlugError("Sign in to claim a custom alias, or leave the alias blank.");
      return;
    }

    setBusy(true);
    try {
      const data = await createShortUrl({
        url: trimmedUrl,
        slug: trimmedSlug || undefined,
      });

      if (!data?.data?.short_url) {
        throw new Error("Unexpected response from server.");
      }

      const created = normalizeBackendLink({
        ...data.data,
        isSessionOnly: !isAuthenticated,
      });

      setResult(created);
      pushToast("success", "Link forged", `${data.shortUrl || shortUrlOf(created.code)} is live.`);
      setUrl("");
      setSlug("");

      if (isAuthenticated) {
        await queryClient.invalidateQueries({ queryKey: ["userUrls"] });
      } else {
        setSessionLinks((prev) => [created, ...prev.filter((item) => item.code !== created.code)]);
      }
    } catch (err) {
      const msg = err.message || "Could not reach the shortening core. Try again.";
      const lower = msg.toLowerCase();
      if (lower.includes("slug") || lower.includes("short_url")) {
        setSlugError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  function handleRedirectClick(code) {
    if (isAuthenticated) {
      const timer = setTimeout(() => {
        timersRef.current.delete(timer);
        queryClient.invalidateQueries({ queryKey: ["userUrls"] });
        queryClient.invalidateQueries({ queryKey: ["urlAnalytics"] });
      }, 700);
      timersRef.current.add(timer);
    } else {
      setSessionLinks((prev) =>
        prev.map((item) => (item.code === code ? { ...item, clicks: item.clicks + 1 } : item))
      );
      setResult((prev) =>
        prev && prev.code === code ? { ...prev, clicks: prev.clicks + 1 } : prev
      );
    }
  }

  async function handleToggleActive(link) {
    if (pendingUrlId) return;
    setPendingUrlId(link.id);
    try {
      const updated = await updateShortUrl(link.id, { isActive: !link.isActive });
      await queryClient.invalidateQueries({ queryKey: ["userUrls"] });
      pushToast(
        "info",
        updated.isActive ? "Link resumed" : "Link paused",
        `/${link.code} is now ${updated.isActive ? "active" : "paused"}.`
      );
    } catch (err) {
      pushToast("error", "Update failed", err.message || "Could not update link.");
    } finally {
      setPendingUrlId(null);
    }
  }

  async function handleRemoveFromView(link) {
    if (!isAuthenticated) {
      setSessionLinks((prev) => prev.filter((item) => item.code !== link.code));
      if (result?.code === link.code) setResult(null);
      pushToast("info", "Link removed", `/${link.code} cleared from session registry.`);
      return;
    }

    if (pendingUrlId) return;
    setPendingUrlId(link.id);
    try {
      await deleteShortUrl(link.id);
      if (result?.code === link.code) setResult(null);
      await queryClient.invalidateQueries({ queryKey: ["userUrls"] });
      pushToast("success", "Link deleted", `/${link.code} removed from your account.`);
    } catch (err) {
      pushToast("error", "Delete failed", err.message || "Could not delete link.");
    } finally {
      setPendingUrlId(null);
    }
  }

  async function handleLogout() {
    try {
      await logoutUser();
    } catch {
      /* clear client state regardless */
    }
    setResult(null);
    dispatch(logout());
    queryClient.removeQueries({ queryKey: ["currentUser"] });
    queryClient.removeQueries({ queryKey: ["userUrls"] });
    queryClient.removeQueries({ queryKey: ["urlAnalytics"] });
    pushToast("info", "Session closed", "Signed out of SnapEdge.");
    if (window.location.pathname === "/dashboard") {
      navigate({ to: "/" });
    }
  }

  const closeQrModal = useCallback(() => setQrTarget(null), []);

  const shortUrlOf = (code) => `${API_BASE_URL}/${code}`;
  const displayOrigin = API_BASE_URL.replace(/^https?:\/\//, "");

  const navLinks = [
    ["#shorten", "Shorten"],
    ["#features", "Features"],
    ["#devices", "Devices"],
    ["#links", "Links"],
    ["#faq", "FAQ"],
  ];

  return (
    <>
      {/* ============ NAV ============ */}
      <nav className={`cyber-nav ${navOpen ? "cyber-nav--open" : ""}`} aria-label="Primary">
        <a
          className="cyber-nav__brand cyber-font-display cyber-text-glow"
          href="#shorten"
          onClick={() => setNavOpen(false)}
        >
          SNAP//EDGE
        </a>
        <button
          type="button"
          className="cyber-nav__toggle"
          aria-expanded={navOpen}
          aria-controls="se-nav-menu"
          aria-label="Toggle navigation menu"
          onClick={() => setNavOpen((v) => !v)}
        >
          <span className="cyber-nav__toggle-bar" />
          <span className="cyber-nav__toggle-bar" />
          <span className="cyber-nav__toggle-bar" />
        </button>
        <div className="cyber-nav__menu" id="se-nav-menu">
          <div className="cyber-nav__links">
            {navLinks.map(([href, label]) => (
              <a key={href} className="cyber-nav__link" href={href} onClick={() => setNavOpen(false)}>
                {label}
              </a>
            ))}
          </div>
        </div>
        <div className="cyber-nav__actions se-nav-actions">
          {isAuthenticated ? (
            <>
              <span className="cyber-badge cyber-badge--cyan cyber-badge--sm">
                {user?.name || user?.email}
              </span>
              <button
                type="button"
                className="cyber-btn cyber-btn--sm cyber-btn--ghost"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <Link className="cyber-btn cyber-btn--sm" to="/auth" onClick={() => setNavOpen(false)}>
              Sign in
            </Link>
          )}
          <span className="cyber-status" role="status">
            <span className="cyber-status__dot" aria-hidden="true" />
            EDGE ONLINE
          </span>
        </div>
      </nav>

      <main>
        {/* ============ HERO + SHORTENER ============ */}
        <section className="se-section" id="shorten">
          <div className="se-container cyber-p-lg cyber-pt-xl cyber-pb-xl">
            <div className="cyber-flex cyber-flex-col cyber-items-center cyber-text-center cyber-gap-md">
              <span className="cyber-badge cyber-badge--green cyber-badge--pulse">
                v1.0 · CYBERCORE INTERFACE
              </span>
              <h1 className="se-hero-title cyber-glitch" data-text="SNAPEDGE">
                SNAPEDGE
              </h1>
              <p className="se-hero-tagline cyber-text-secondary">
                Compress any link into a razor-short edge URL. One build, every device — desktop,
                laptop, tablet, iPad, mobile and beyond.
              </p>
            </div>

            <div className="cyber-neon-border cyber-mt-lg">
              <div className="cyber-card cyber-card--glow">
                <div className="cyber-card__header">
                  <span className="cyber-card__title">FORGE A SHORT LINK</span>
                  <span className="cyber-card__badge cyber-badge cyber-badge--cyan cyber-badge--sm">
                    &lt;20 MS
                  </span>
                </div>
                <form
                  className="cyber-card__body cyber-flex cyber-flex-col cyber-gap-md"
                  onSubmit={handleShorten}
                  noValidate
                >
                  <div className="cyber-field">
                    <label className="cyber-field__label" htmlFor="se-url">
                      Target URL{" "}
                      <span className="cyber-field__label--required" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="se-url"
                      className={`cyber-input cyber-input--lg ${error ? "cyber-input--error" : ""}`}
                      type="url"
                      inputMode="url"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="https://example.com/an-extremely/long-and-painful/url?with=parameters"
                      value={url}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? "se-url-error" : "se-url-hint"}
                      onChange={(e) => {
                        setUrl(e.target.value);
                        if (error) setError("");
                      }}
                    />
                    {error ? (
                      <p className="cyber-field__error" id="se-url-error" role="alert">
                        {error}
                      </p>
                    ) : (
                      <p className="cyber-field__hint" id="se-url-hint">
                        Paste any http:// or https:// link. Persisted in MongoDB and cached in Redis LFU.
                      </p>
                    )}
                  </div>

                  <div className="cyber-field">
                    <label className="cyber-field__label" htmlFor="se-slug">
                      Custom alias{" "}
                      <span className="cyber-text-muted">
                        {isAuthenticated ? "(optional)" : "(sign in required)"}
                      </span>
                    </label>
                    <div className="cyber-input-group">
                      <span
                        className="cyber-input-group__addon se-origin-addon"
                        title={`${API_BASE_URL}/`}
                      >
                        {displayOrigin}/
                      </span>
                      <input
                        id="se-slug"
                        className={`cyber-input ${slugError ? "cyber-input--error" : ""}`}
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={32}
                        placeholder="e.g. my-edge (3–32 chars: a-z, 0-9, - or _)"
                        value={slug}
                        aria-invalid={slugError ? true : undefined}
                        aria-describedby={slugError ? "se-slug-error" : undefined}
                        onChange={(e) => {
                          setSlug(e.target.value);
                          if (slugError) setSlugError("");
                        }}
                      />
                    </div>
                    {slugError && (
                      <p className="cyber-field__error" id="se-slug-error" role="alert">
                        {slugError}{" "}
                        {!isAuthenticated && (
                          <Link to="/auth" className="cyber-text-glow" style={{ textDecoration: "underline" }}>
                            Sign in
                          </Link>
                        )}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    className={`cyber-btn cyber-btn--filled cyber-btn--lg ${busy ? "cyber-btn--loading" : ""}`}
                    aria-busy={busy}
                    disabled={busy}
                  >
                    {busy ? "FORGING…" : "SHORTEN THE LINK"}
                  </button>
                </form>

                {result && (
                  <div className="cyber-card__body cyber-mt-md" aria-live="polite">
                    <div className="cyber-terminal cyber-terminal--sm cyber-terminal--glow">
                      <div className="cyber-terminal__header">
                        <span className="cyber-terminal__dot cyber-terminal__dot--red" aria-hidden="true" />
                        <span className="cyber-terminal__dot cyber-terminal__dot--yellow" aria-hidden="true" />
                        <span className="cyber-terminal__dot cyber-terminal__dot--green" aria-hidden="true" />
                        <span className="cyber-terminal__title se-word-break">
                          deck://edge/{result.code}
                        </span>
                      </div>
                      <div className="cyber-terminal__body">
                        <div className="cyber-terminal__line cyber-terminal__line--success">
                          <span className="cyber-terminal__prompt" aria-hidden="true">
                            $
                          </span>
                          <span className="se-result-url">{shortUrlOf(result.code)}</span>
                          <span className="cyber-terminal__cursor" aria-hidden="true" />
                        </div>
                        <div className="cyber-terminal__line cyber-terminal__line--info se-word-break">
                          → {result.longUrl}
                        </div>
                      </div>
                    </div>
                    <div className="cyber-flex cyber-flex-wrap cyber-gap-sm cyber-mt-sm">
                      <button
                        type="button"
                        className="cyber-btn cyber-btn--sm"
                        onClick={() => copyText(shortUrlOf(result.code))}
                      >
                        <IconCopy size={16} /> Copy
                      </button>
                      <a
                        className="cyber-btn cyber-btn--sm cyber-btn--ghost"
                        href={shortUrlOf(result.code)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleRedirectClick(result.code)}
                      >
                        <IconExternal size={16} /> Test redirect
                      </a>
                      <span className="cyber-badge cyber-badge--green cyber-badge--sm cyber-mx-sm">
                        LIVE · clicks tracked
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ============ STATS HUD ============ */}
        <section className="se-section" aria-label="Network statistics">
          <div className="se-container cyber-p-lg">
            <div className="cyber-hud cyber-hud--grid">
              <div className="se-stats-grid">
                <div className="cyber-stat cyber-stat--start">
                  <span className="cyber-stat__value se-stat-value">{links.length}</span>
                  <span className="cyber-stat__label">LINKS FORGED</span>
                </div>
                <div className="cyber-stat cyber-stat--start cyber-stat--green">
                  <span className="cyber-stat__value se-stat-value">{totalClicks}</span>
                  <span className="cyber-stat__label">CLICKS ROUTED</span>
                </div>
                <div className="cyber-stat cyber-stat--start cyber-stat--yellow">
                  <span className="cyber-stat__value se-stat-value">&lt;20ms</span>
                  <span className="cyber-stat__label">REDIRECT SPEED</span>
                </div>
                <div className="cyber-stat cyber-stat--start cyber-stat--magenta">
                  <span className="cyber-stat__value se-stat-value">8K</span>
                  <span className="cyber-stat__label">SCREENS SUPPORTED</span>
                </div>
              </div>
              <span className="cyber-hud__label" aria-hidden="true">
                EDGE NETWORK · SECTOR 7
              </span>
            </div>
          </div>
        </section>

        {/* ============ FEATURES ============ */}
        <section className="se-section" id="features">
          <div className="se-container cyber-p-lg">
            <h2 className="cyber-heading cyber-font-display cyber-text-center cyber-mb-lg">
              Core systems
            </h2>
            <div className="cyber-grid cyber-grid--auto-md cyber-gap-md">
              {FEATURES.map((f) => (
                <article key={f.title} className="cyber-card cyber-card--interactive">
                  <div className="cyber-card__header">
                    <span className="cyber-card__icon" aria-hidden="true">
                      {f.icon}
                    </span>
                    <span className="cyber-card__title">{f.title}</span>
                  </div>
                  <p className="cyber-card__body cyber-text-secondary">{f.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ============ DEVICES ============ */}
        <section className="se-section" id="devices">
          <div className="se-container cyber-p-lg">
            <h2 className="cyber-heading cyber-font-display cyber-text-center cyber-mb-sm">
              Runs on every device
            </h2>
            <p className="cyber-text-center cyber-text-secondary cyber-mb-lg">
              One responsive build — computer, laptop, desktop, tablet, iPad, mobile and anything
              else with a browser and a screen.
            </p>
            <div className="cyber-grid cyber-grid--auto-sm cyber-gap-md">
              {DEVICES.map((d) => (
                <article key={d.title} className="cyber-card cyber-card--scanlines">
                  <div className="cyber-card__header">
                    <span className="cyber-card__icon" aria-hidden="true">
                      {d.icon}
                    </span>
                    <span className="cyber-card__title">{d.title}</span>
                    <span className="cyber-card__badge cyber-badge cyber-badge--cyan cyber-badge--sm">
                      {d.range}
                    </span>
                  </div>
                  <p className="cyber-card__body cyber-text-secondary">{d.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ============ LINK TABLE ============ */}
        <section className="se-section" id="links">
          <div className="se-container cyber-p-lg">
            <h2 className="cyber-heading cyber-font-display cyber-text-center cyber-mb-lg">
              Live link registry
            </h2>
            {isAuthenticated && userUrlsError ? (
              <div className="cyber-alert cyber-alert--error" role="alert">
                <div className="cyber-alert__body">
                  <span className="cyber-alert__title">Registry sync failed</span>
                  {userUrlsErrorObj?.message || "Could not load your saved links. Try refreshing."}
                </div>
              </div>
            ) : links.length === 0 ? (
              <div className="cyber-alert cyber-alert--info" role="status">
                <div className="cyber-alert__body">
                  <span className="cyber-alert__title">Registry empty</span>
                  Forge your first short link above — it will appear here instantly.
                </div>
              </div>
            ) : (
              <div
                className="cyber-table-wrapper"
                tabIndex={0}
                role="region"
                aria-label="Registered short links"
              >
                <table className="cyber-table cyber-table--striped">
                  <caption className="se-sr-text">Short links with target, clicks and actions</caption>
                  <thead>
                    <tr>
                      <th scope="col">Short</th>
                      <th scope="col">Target</th>
                      <th scope="col">Clicks</th>
                      <th scope="col">Created</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {links.map((l) => (
                      <tr key={l.id || l.code}>
                        <td>
                          <div className="cyber-flex cyber-items-center cyber-gap-xs cyber-flex-wrap">
                            <span className="cyber-font-mono cyber-text-glow">/{l.code}</span>
                            {!l.isActive && (
                              <span className="cyber-badge cyber-badge--magenta cyber-badge--sm">
                                PAUSED
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="se-word-break">
                          <span className="cyber-text-secondary">{l.longUrl}</span>
                        </td>
                        <td>
                          <span className="cyber-badge cyber-badge--counter">{l.clicks}</span>
                        </td>
                        <td>
                          {(() => {
                            const ts = formatTimestamp(l.createdAt);
                            return ts.iso ? (
                              <time dateTime={ts.iso}>{ts.label}</time>
                            ) : (
                              <span>{ts.label}</span>
                            );
                          })()}
                        </td>
                        <td>
                          <div className="cyber-flex cyber-flex-wrap cyber-gap-xs">
                            <button
                              type="button"
                              className="cyber-btn cyber-btn--icon cyber-btn--sm se-icon-btn"
                              aria-label={`Copy short link /${l.code}`}
                              onClick={() => copyText(shortUrlOf(l.code))}
                            >
                              <IconCopy size={16} />
                            </button>
                            <a
                              className="cyber-btn cyber-btn--icon cyber-btn--sm se-icon-btn"
                              aria-label={`Open /${l.code} in a new tab`}
                              href={shortUrlOf(l.code)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => handleRedirectClick(l.code)}
                            >
                              <IconExternal size={16} />
                            </a>
                            <button
                              type="button"
                              className="cyber-btn cyber-btn--sm cyber-btn--ghost"
                              aria-label={`Show QR code for /${l.code}`}
                              onClick={() => setQrTarget(l.code)}
                            >
                              QR
                            </button>
                            {isAuthenticated && (
                              <>
                                <button
                                  type="button"
                                  className="cyber-btn cyber-btn--sm cyber-btn--ghost"
                                  aria-label={`${l.isActive ? "Pause" : "Resume"} /${l.code}`}
                                  disabled={pendingUrlId === l.id}
                                  onClick={() => handleToggleActive(l)}
                                >
                                  {l.isActive ? "Pause" : "Resume"}
                                </button>
                                <Link
                                  to="/analytics/$urlId"
                                  params={{ urlId: l.id }}
                                  className="cyber-btn cyber-btn--sm cyber-btn--ghost"
                                  aria-label={`View analytics for /${l.code}`}
                                >
                                  Stats
                                </Link>
                              </>
                            )}
                            <button
                              type="button"
                              className="cyber-btn cyber-btn--icon cyber-btn--sm cyber-btn--magenta se-icon-btn"
                              aria-label={`Remove short link /${l.code}`}
                              disabled={pendingUrlId === l.id}
                              onClick={() => handleRemoveFromView(l)}
                            >
                              <IconTrash size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* ============ FAQ ============ */}
        <section className="se-section" id="faq">
          <div className="se-container cyber-p-lg">
            <h2 className="cyber-heading cyber-font-display cyber-text-center cyber-mb-lg">
              Frequently asked
            </h2>
            <div className="cyber-accordion cyber-accordion--spaced">
              {FAQS.map((f) => (
                <details key={f.q} className="cyber-accordion__item" name="se-faq">
                  <summary className="cyber-accordion__trigger">{f.q}</summary>
                  <div className="cyber-accordion__content cyber-text-secondary">{f.a}</div>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ============ FOOTER ============ */}
      <footer className="se-footer">
        <div className="se-container se-footer__inner">
          <div className="se-footer__top">
            <div className="se-footer__brand">
              <p className="cyber-font-display cyber-text-glow" style={{ margin: 0 }}>
                SNAP//EDGE
              </p>
              <p className="cyber-text-muted" style={{ margin: 0 }}>
                Razor-short links for every screen in the world.
              </p>
            </div>
            <nav className="se-footer__links" aria-label="Footer navigation">
              <a className="cyber-nav__link" href="#shorten">
                Shorten
              </a>
              <a className="cyber-nav__link" href="#features">
                Features
              </a>
              <a className="cyber-nav__link" href="#devices">
                Devices
              </a>
              <a
                className="cyber-btn cyber-btn--sm cyber-btn--ghost se-footer__github"
                href="https://github.com/unknown404-practice/url-shortener-pro"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View source code on GitHub"
              >
                <IconGithub size={16} /> GitHub
              </a>
            </nav>
          </div>
          <div className="se-footer__bottom">
            <p className="cyber-text-muted cyber-font-mono se-footer__copy" style={{ margin: 0 }}>
              © 2026 SnapEdge
            </p>
          </div>
        </div>
      </footer>

      {/* ============ QR MODAL ============ */}
      {qrTarget && (
        <ChunkErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <QrCodeModal
              code={qrTarget}
              shortUrl={shortUrlOf(qrTarget)}
              onClose={closeQrModal}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {/* ============ TOASTS ============ */}
      <div className="cyber-toast-region" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`cyber-toast ${TOAST_KIND_CLASS[t.kind] || ""}`}
          >
            <div className="cyber-toast__message">
              <span className="cyber-toast__title">
                {renderToastIcon(t.kind)} {t.title}
              </span>
              <span className="se-word-break">{t.message}</span>
            </div>
            <button
              type="button"
              className="cyber-toast__close"
              aria-label="Dismiss notification"
              onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
            >
              <IconX size={14} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
