import { useEffect } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDispatch } from "react-redux";
import { API_BASE_URL } from "../api/axiosInstance";
import { getUrlAnalytics } from "../api/shortUrl.api";
import ClickChart from "../components/ClickChart";
import { logout } from "../store/slice/authSlice";

function BreakdownCard({ title, items = [] }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <article className="cyber-card se-telemetry-card">
      <div className="cyber-card__header">
        <span className="cyber-card__title">{title}</span>
      </div>
      <div className="cyber-card__body cyber-flex cyber-flex-col cyber-gap-sm se-telemetry-card__body">
        {items.length === 0 ? (
          <p className="cyber-text-muted" style={{ margin: 0 }}>
            No telemetry recorded yet.
          </p>
        ) : (
          items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            return (
              <div key={item.name} className="se-telemetry-row">
                <span className="cyber-font-mono se-word-break">{item.name}</span>
                <span className="cyber-badge cyber-badge--cyan cyber-badge--sm se-telemetry-badge">
                  {item.count} ({pct}%)
                </span>
              </div>
            );
          })
        )}
      </div>
    </article>
  );
}

export default function AnalyticsPage() {
  const { urlId } = useParams({ strict: false });
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["urlAnalytics", urlId, timeZone],
    queryFn: () => getUrlAnalytics(urlId, timeZone),
    enabled: Boolean(urlId),
    refetchInterval: 10_000,
    retry: (failureCount, err) => err?.status !== 401 && failureCount < 1,
  });

  useEffect(() => {
    if (isError && error?.status === 401) {
      dispatch(logout());
      queryClient.removeQueries({ queryKey: ["currentUser"] });
      queryClient.removeQueries({ queryKey: ["userUrls"] });
      queryClient.removeQueries({ queryKey: ["urlAnalytics"] });
      navigate({ to: "/auth" });
    }
  }, [isError, error, dispatch, queryClient, navigate]);

  return (
    <>
      <nav className="cyber-nav" aria-label="Primary">
        <Link className="cyber-nav__brand cyber-font-display cyber-text-glow" to="/">
          SNAP//EDGE
        </Link>
        <div className="cyber-nav__actions">
          <Link className="cyber-btn cyber-btn--sm cyber-btn--ghost" to="/dashboard">
            Back to Dashboard
          </Link>
        </div>
      </nav>

      <main>
        <section className="se-section">
          <div className="se-container cyber-p-lg cyber-pt-xl cyber-pb-xl">
            {isLoading ? (
              <div className="cyber-card cyber-card--glow">
                <div className="cyber-card__body">
                  <p className="cyber-text-secondary" style={{ margin: 0 }}>
                    Loading edge telemetry…
                  </p>
                </div>
              </div>
            ) : isError || !data?.url ? (
              <div className="cyber-alert cyber-alert--error" role="alert">
                <div className="cyber-alert__body">
                  <span className="cyber-alert__title">Could not load analytics</span>
                  {error?.message || "Please verify this link belongs to your account."}
                </div>
              </div>
            ) : (
              <div className="cyber-flex cyber-flex-col cyber-gap-lg">
                <div className="cyber-card cyber-card--glow">
                  <div className="cyber-card__header">
                    <span className="cyber-card__title">
                      TELEMETRY · /{data.url?.short_url}
                    </span>
                    <span
                      className={`cyber-badge cyber-badge--sm ${
                        data.url?.isActive ? "cyber-badge--green" : "cyber-badge--magenta"
                      }`}
                    >
                      {data.url?.isActive ? "ACTIVE" : "PAUSED"}
                    </span>
                  </div>
                  <div className="cyber-card__body cyber-flex cyber-flex-wrap cyber-items-center cyber-justify-between cyber-gap-md">
                    <div>
                      <p className="cyber-font-mono cyber-text-glow" style={{ margin: 0 }}>
                        {API_BASE_URL}/{data.url?.short_url}
                      </p>
                      <p className="cyber-text-secondary se-word-break" style={{ margin: "0.25rem 0 0" }}>
                        → {data.url?.full_url}
                      </p>
                    </div>
                    <div className="cyber-flex cyber-gap-lg cyber-flex-wrap">
                      <div className="cyber-stat cyber-stat--start cyber-stat--green">
                        <span className="cyber-stat__value se-stat-value">{data.totalClicks}</span>
                        <span className="cyber-stat__label">TRACKED CLICKS</span>
                      </div>
                      <div className="cyber-stat cyber-stat--start">
                        <span className="cyber-stat__value se-stat-value">{data.url?.clicks ?? 0}</span>
                        <span className="cyber-stat__label">LIFETIME CLICKS</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="cyber-card">
                  <div className="cyber-card__header">
                    <span className="cyber-card__title">DAILY CLICKS</span>
                  </div>
                  <div className="cyber-card__body">
                    <ClickChart data={data.dailyClicks} />
                  </div>
                </div>

                <div className="se-telemetry-grid">
                  <BreakdownCard title="DEVICES" items={data.devices} />
                  <BreakdownCard title="BROWSERS" items={data.browsers} />
                  <BreakdownCard title="OPERATING SYSTEMS" items={data.operatingSystems} />
                  <BreakdownCard title="TOP REFERRERS" items={data.referrers} />
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
