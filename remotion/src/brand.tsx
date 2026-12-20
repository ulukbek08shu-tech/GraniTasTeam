import React from "react";

// Данные бренда GraniTas для концовок роликов (адрес цеха — по просьбе владельца во всех роликах)
export const ADDRESS = "г. Тараз, ул. Тауке хана, 33В";

/** Плашка адреса: метка-пин + текст на тёмном стекле */
export const AddressPin: React.FC<{ text?: string; size?: number; style?: React.CSSProperties; font?: string }> = ({ text = ADDRESS, size = 34, style, font = "'Unbounded', MontageInter, sans-serif" }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: size * 0.45, padding: `${size * 0.42}px ${size * 0.9}px ${size * 0.42}px ${size * 0.6}px`,
    borderRadius: 999, background: "rgba(10,10,12,0.62)", border: "1px solid rgba(255,255,255,0.22)", boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
    whiteSpace: "nowrap", ...style }}>
    <svg width={size * 0.95} height={size * 1.2} viewBox="0 0 24 30">
      <path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.6 12 30 12 30s12-9.4 12-18.1C24 5.3 18.6 0 12 0z" fill="#E5383B" />
      <circle cx="12" cy="11.6" r="4.6" fill="#fff" />
    </svg>
    <span style={{ fontFamily: font, fontWeight: 700, fontSize: size, color: "#fff", letterSpacing: "0.01em" }}>{text}</span>
  </div>
);
