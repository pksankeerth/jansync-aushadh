import React from "react";
import "./CapsuleLoader.css";
import { useLanguage } from "../context/LanguageContext";

/**
 * CapsuleLoader - Reusable animated two-tone red & white medicine capsule loader.
 *
 * @param {string} [label] - Primary loader text (defaults to localized searching text)
 * @param {string} [sublabel] - Optional subtle secondary status line
 * @param {"sm"|"md"|"lg"} [size="md"] - Visual size scale
 */
export default function CapsuleLoader({
  label,
  sublabel,
  size = "md"
}) {
  const { t } = useLanguage();
  const displayLabel = label ?? t.loaderSearchingLabel;

  return (
    <div className={`capsule-loader-container capsule-loader--${size}`} role="status" aria-live="polite">
      <div className="capsule-svg-wrapper">
        <svg
          className="capsule-svg"
          viewBox="0 0 120 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <g className="capsule-body">
            {/* Granules inside that float when opened */}
            <g className="capsule-granules">
              <circle className="granule granule-1" cx="55" cy="27" r="2.8" fill="#E57373" />
              <circle className="granule granule-2" cx="60" cy="33" r="2.4" fill="#D32F2F" />
              <circle className="granule granule-3" cx="65" cy="28" r="2.2" fill="#B0A89F" />
            </g>

            {/* Left Half: Rich medical red (#D32F2F) */}
            <g className="capsule-half capsule-left">
              {/* Red half body: round cap on left, flat seam at x=59 */}
              <path
                d="M 59 16 L 33 16 A 14 14 0 0 0 33 44 L 59 44 Z"
                fill="#D32F2F"
                stroke="#A82424"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Glossy top-left highlight arc */}
              <path
                d="M 33 19 A 11 11 0 0 0 23 30"
                stroke="rgba(255, 255, 255, 0.45)"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
              {/* Horizontal top inner reflection */}
              <line
                x1="34"
                y1="19"
                x2="56"
                y2="19"
                stroke="rgba(255, 255, 255, 0.35)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>

            {/* Right Half: Crisp white (#FFFFFF) */}
            <g className="capsule-half capsule-right">
              {/* White half body: flat seam at x=61, round cap on right */}
              <path
                d="M 61 16 L 87 16 A 14 14 0 0 1 87 44 L 61 44 Z"
                fill="#FFFFFF"
                stroke="#D5CEC6"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Bottom inner shadow arc for depth against off-white background */}
              <path
                d="M 87 41 A 11 11 0 0 0 97 30"
                stroke="#D5CEC6"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
              {/* Top subtle highlight */}
              <line
                x1="64"
                y1="19"
                x2="86"
                y2="19"
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </g>
          </g>
        </svg>
      </div>

      {displayLabel && <p className="capsule-loader-label">{displayLabel}</p>}
      {sublabel && <p className="capsule-loader-sublabel">{sublabel}</p>}
    </div>
  );
}
