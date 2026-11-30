import React, { useState, useEffect, useRef } from "react";
import { Search, X, Loader2, ArrowRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

/**
 * MedicineSearchBar - Fast indexed live autocomplete search bar with keyboard navigation,
 * inline spinner, inline clear button, and accessible dropdown.
 */
export default function MedicineSearchBar({
  value = "",
  onChange,
  onSearch,
  onClear,
  placeholder,
  ariaLabel,
  submitButtonText,
  submitButtonIcon = true,
  disabled = false
}) {
  const { t } = useLanguage();
  const resolvedPlaceholder = placeholder || t.searchShortPlaceholder;
  const resolvedAriaLabel = ariaLabel || t.directorySearchAria;
  const resolvedSubmitText = submitButtonText || t.searchButton;
  const [suggestions, setSuggestions] = useState([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [helperHint, setHelperHint] = useState("");

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Debounced autocomplete fetch on typing
  useEffect(() => {
    const trimmed = value.trim();

    if (trimmed.length < 1) {
      setSuggestions([]);
      setSuggestLoading(false);
      setShowDropdown(false);
      setActiveIndex(-1);
      return;
    }

    if (trimmed.length >= 2) {
      setHelperHint("");
    }

    // Cancel in-flight suggest requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setSuggestLoading(true);

    const debounceTimer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API}/api/medicines/suggest?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data) ? data : (data.suggestions || []);
          setSuggestions(items);
          setShowDropdown(items.length > 0);
          setActiveIndex(-1);
        } else {
          setSuggestions([]);
          setShowDropdown(false);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.warn("Suggest error:", err);
          setSuggestions([]);
          setShowDropdown(false);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSuggestLoading(false);
        }
      }
    }, 200);

    return () => {
      clearTimeout(debounceTimer);
      controller.abort();
    };
  }, [value]);

  // Click-outside listener
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleInputChange(e) {
    const newVal = e.target.value;
    if (helperHint && newVal.trim().length >= 2) {
      setHelperHint("");
    }
    if (onChange) {
      onChange(newVal);
    }
    if (!newVal.trim()) {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      setSuggestLoading(false);
      setSuggestions([]);
      setShowDropdown(false);
      setActiveIndex(-1);
      if (onClear) {
        onClear();
      }
    }
  }

  function handleClearClick(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setSuggestLoading(false);
    setSuggestions([]);
    setShowDropdown(false);
    setActiveIndex(-1);
    setHelperHint("");
    if (onChange) onChange("");
    if (onClear) onClear();
    if (inputRef.current) inputRef.current.focus();
  }

  function handleSelectSuggestion(item) {
    setShowDropdown(false);
    setActiveIndex(-1);
    setHelperHint("");
    if (onChange) onChange(item.label);
    if (onSearch) onSearch(item.label);
  }

  function handleSubmit(e) {
    if (e) e.preventDefault();

    const trimmed = value.trim();
    if (showDropdown && activeIndex >= 0 && suggestions[activeIndex]) {
      handleSelectSuggestion(suggestions[activeIndex]);
      return;
    }

    if (trimmed.length === 1) {
      setHelperHint(t.errMinSearchChars);
      return;
    }

    if (trimmed.length >= 2) {
      setShowDropdown(false);
      setHelperHint("");
      if (onSearch) onSearch(trimmed);
    }
  }

  function handleKeyDown(e) {
    if (!showDropdown || suggestions.length === 0) {
      if (e.key === "Enter") {
        handleSubmit(e);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        handleSelectSuggestion(suggestions[activeIndex]);
      } else {
        handleSubmit(e);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setShowDropdown(false);
    }
  }

  // Highlight typed prefix in suggestion label
  function highlightPrefix(label, q) {
    if (!q || !label) return label;
    const lLower = label.toLowerCase();
    const qLower = q.toLowerCase().trim();
    if (lLower.startsWith(qLower)) {
      const matchPart = label.slice(0, qLower.length);
      const restPart = label.slice(qLower.length);
      return (
        <>
          <strong className="suggest-highlight">{matchPart}</strong>
          {restPart}
        </>
      );
    }
    return label;
  }

  return (
    <div className="search-bar-outer-wrapper" ref={containerRef}>
      <form className="hero-search" onSubmit={handleSubmit}>
        <Search size={22} aria-hidden="true" className="search-lead-icon" />

        <div className="search-input-field-wrap">
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (suggestions.length > 0 && value.trim().length >= 1) {
                setShowDropdown(true);
              }
            }}
            placeholder={resolvedPlaceholder}
            aria-label={resolvedAriaLabel}
            autoComplete="off"
            spellCheck="false"
          />

          <div className="search-field-actions">
            {suggestLoading && (
              <span className="search-inline-spinner" title={t.loadingSuggestionsTitle}>
                <Loader2 size={16} className="spin-icon" />
              </span>
            )}

            {value && value.length > 0 && (
              <button
                type="button"
                className="search-inline-clear-btn"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleClearClick(e);
                }}
                title={t.clearSearchTitle}
                aria-label={t.clearSearchTitle}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <button type="submit" disabled={disabled}>
          {disabled ? (
            t.searching
          ) : (
            <>
              {resolvedSubmitText} {submitButtonIcon && <ArrowRight size={18} />}
            </>
          )}
        </button>
      </form>

      {helperHint && (
        <p className="search-helper-hint" role="alert">
          {helperHint}
        </p>
      )}

      {/* Autocomplete Dropdown */}
      {showDropdown && suggestions.length > 0 && (
        <ul
          className="search-autocomplete-dropdown"
          role="listbox"
          aria-label={t.suggestionsAriaLabel}
        >
          {suggestions.map((item, idx) => (
            <li
              key={`${item.type}_${item.label}_${idx}`}
              role="option"
              aria-selected={idx === activeIndex}
              className={`search-suggest-item ${idx === activeIndex ? "active" : ""}`}
              onMouseDown={(e) => {
                // Prevent input blur before click finishes
                e.preventDefault();
                handleSelectSuggestion(item);
              }}
              onMouseEnter={() => setActiveIndex(idx)}
            >
              <div className="suggest-item-left">
                <div className="suggest-label-row">
                  <span className="suggest-label">
                    {highlightPrefix(item.label, value)}
                  </span>

                  <span
                    className={`suggest-badge ${
                      item.type === "generic" ? "suggest-badge--generic" : "suggest-badge--brand"
                    }`}
                  >
                    {item.type === "generic" ? t.suggestBadgeGeneric : t.suggestBadgeBrand}
                  </span>
                </div>

                {item.subtext && (
                  <p className="suggest-subtext">{item.subtext}</p>
                )}
              </div>

              {item.price != null && (
                <div className="suggest-item-price">
                  <span>{t.suggestMrpLabel}</span>
                  <strong>₹{Number(item.price).toFixed(2)}</strong>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
