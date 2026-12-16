import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { IconX } from "./Icons";

export default function QrCodeModal({ code, shortUrl, onClose }) {
  const [pngUrl, setPngUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(shortUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: "#00f0ff",
        light: "#05080d",
      },
    })
      .then((url) => {
        if (!cancelled) setPngUrl(url);
      })
      .catch(() => {
        if (!cancelled) setError("Could not generate QR code.");
      });

    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [shortUrl, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        backgroundColor: "rgba(5, 8, 13, 0.82)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
    >
      <div
        className="cyber-neon-border"
        style={{ width: "100%", maxWidth: "24rem" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cyber-card cyber-card--glow">
          <div className="cyber-card__header">
            <span className="cyber-card__title" id="qr-modal-title">
              QR MATRIX · /{code}
            </span>
            <button
              type="button"
              className="cyber-btn cyber-btn--icon cyber-btn--sm"
              aria-label="Close QR modal"
              onClick={onClose}
            >
              <IconX size={16} />
            </button>
          </div>
          <div className="cyber-card__body cyber-flex cyber-flex-col cyber-items-center cyber-gap-md">
            {error ? (
              <p className="cyber-field__error" role="alert">
                {error}
              </p>
            ) : pngUrl ? (
              <img
                src={pngUrl}
                alt={`QR code for ${shortUrl}`}
                width={220}
                height={220}
                style={{
                  borderRadius: "6px",
                  border: "1px solid rgba(0, 240, 255, 0.35)",
                }}
              />
            ) : (
              <p className="cyber-text-secondary">Generating QR code…</p>
            )}

            <p className="cyber-font-mono cyber-text-secondary se-word-break" style={{ margin: 0, fontSize: "0.85rem", textAlign: "center" }}>
              {shortUrl}
            </p>

            <div className="cyber-flex cyber-gap-sm cyber-flex-wrap" style={{ width: "100%", justifyContent: "center" }}>
              {pngUrl && (
                <a
                  href={pngUrl}
                  download={`snapedge-${code}.png`}
                  className="cyber-btn cyber-btn--filled cyber-btn--sm"
                >
                  Download PNG
                </a>
              )}
              <button type="button" className="cyber-btn cyber-btn--ghost cyber-btn--sm" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
