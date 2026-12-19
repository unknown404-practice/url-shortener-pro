import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useDispatch } from "react-redux";
import { loginUser, registerUser } from "../api/user.api";
import { login } from "../store/slice/authSlice";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");

    if (!email.trim() || !password) {
      setError("Enter both email and password.");
      return;
    }
    if (mode === "register") {
      if (!name.trim()) {
        setError("Enter your name to create an account.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      if (password.length > 72) {
        setError("Password must be at most 72 characters.");
        return;
      }
    }

    setBusy(true);
    try {
      const user =
        mode === "login"
          ? await loginUser({ email: email.trim(), password })
          : await registerUser({ name: name.trim(), email: email.trim(), password });

      dispatch(login(user));
      queryClient.setQueryData(["currentUser"], user);
      queryClient.removeQueries({ queryKey: ["urlAnalytics"] });
      await queryClient.invalidateQueries({ queryKey: ["userUrls"] });
      await navigate({ to: "/" });
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <nav className="cyber-nav" aria-label="Primary">
        <Link className="cyber-nav__brand cyber-font-display cyber-text-glow" to="/">
          SNAP//EDGE
        </Link>
        <div className="cyber-nav__actions">
          <Link className="cyber-nav__link" to="/">
            Back to Shortener
          </Link>
        </div>
      </nav>

      <main>
        <section className="se-section">
          <div className="se-container cyber-p-lg cyber-pt-xl cyber-pb-xl" style={{ maxWidth: "36rem" }}>
            <div className="cyber-flex cyber-flex-col cyber-items-center cyber-text-center cyber-gap-sm cyber-mb-lg">
              <span className="cyber-badge cyber-badge--cyan">IDENTITY CORE</span>
              <h1 className="se-hero-title cyber-glitch" data-text={mode === "login" ? "SIGN IN" : "REGISTER"}>
                {mode === "login" ? "SIGN IN" : "REGISTER"}
              </h1>
              <p className="cyber-text-secondary">
                {mode === "login"
                  ? "Authenticate to claim custom aliases and sync your persistent link registry."
                  : "Create an operator profile to unlock custom aliases and persistent link history."}
              </p>
            </div>

            <div className="cyber-neon-border">
              <div className="cyber-card cyber-card--glow">
                <div className="cyber-card__header">
                  <span className="cyber-card__title">
                    {mode === "login" ? "ACCESS TERMINAL" : "NEW OPERATOR"}
                  </span>
                  <div className="cyber-flex cyber-gap-xs">
                    <button
                      type="button"
                      className={`cyber-btn cyber-btn--sm ${mode === "login" ? "cyber-btn--filled" : "cyber-btn--ghost"}`}
                      onClick={() => {
                        setMode("login");
                        setError("");
                      }}
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      className={`cyber-btn cyber-btn--sm ${mode === "register" ? "cyber-btn--filled" : "cyber-btn--ghost"}`}
                      onClick={() => {
                        setMode("register");
                        setError("");
                      }}
                    >
                      Register
                    </button>
                  </div>
                </div>

                <form className="cyber-card__body cyber-flex cyber-flex-col cyber-gap-md" onSubmit={handleSubmit} noValidate>
                  {mode === "register" && (
                    <div className="cyber-field">
                      <label className="cyber-field__label" htmlFor="se-auth-name">
                        Name <span className="cyber-field__label--required" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="se-auth-name"
                        className="cyber-input"
                        type="text"
                        autoComplete="name"
                        placeholder="Operator name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (error) setError("");
                        }}
                      />
                    </div>
                  )}

                  <div className="cyber-field">
                    <label className="cyber-field__label" htmlFor="se-auth-email">
                      Email <span className="cyber-field__label--required" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="se-auth-email"
                      className="cyber-input"
                      type="email"
                      autoComplete="email"
                      placeholder="operator@snapedge.io"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError("");
                      }}
                    />
                  </div>

                  <div className="cyber-field">
                    <label className="cyber-field__label" htmlFor="se-auth-password">
                      Password <span className="cyber-field__label--required" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="se-auth-password"
                      className="cyber-input"
                      type="password"
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError("");
                      }}
                    />
                  </div>

                  {error && (
                    <p className="cyber-field__error" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className={`cyber-btn cyber-btn--filled cyber-btn--lg ${busy ? "cyber-btn--loading" : ""}`}
                    aria-busy={busy}
                    disabled={busy}
                  >
                    {busy ? "AUTHENTICATING…" : mode === "login" ? "SIGN IN" : "CREATE ACCOUNT"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
