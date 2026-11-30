import { useState, useEffect, useCallback } from "react";

/**
 * useSearchParams - React hook that keeps URL search parameters reactive and in sync.
 * Matches the react-router-dom interface: [searchParams, setSearchParams].
 */
export function useSearchParams() {
  const [searchParams, setParamsState] = useState(
    () => new URLSearchParams(window.location.search)
  );

  useEffect(() => {
    const handleLocationChange = () => {
      setParamsState(new URLSearchParams(window.location.search));
    };

    window.addEventListener("popstate", handleLocationChange);
    window.addEventListener("searchparamschange", handleLocationChange);

    return () => {
      window.removeEventListener("popstate", handleLocationChange);
      window.removeEventListener("searchparamschange", handleLocationChange);
    };
  }, []);

  const setSearchParams = useCallback((nextParams, options = {}) => {
    let newSearch = "";
    if (nextParams instanceof URLSearchParams) {
      newSearch = nextParams.toString();
    } else if (typeof nextParams === "object" && nextParams !== null) {
      const sp = new URLSearchParams();
      for (const [key, val] of Object.entries(nextParams)) {
        if (val !== undefined && val !== null && String(val).trim() !== "") {
          sp.set(key, String(val).trim());
        }
      }
      newSearch = sp.toString();
    }

    const searchStr = newSearch ? `?${newSearch}` : "";
    const newUrl = `${window.location.pathname}${searchStr}${window.location.hash}`;

    if (options.replace) {
      window.history.replaceState(null, "", newUrl);
    } else {
      window.history.pushState(null, "", newUrl);
    }

    setParamsState(new URLSearchParams(searchStr));
    window.dispatchEvent(new Event("searchparamschange"));
  }, []);

  return [searchParams, setSearchParams];
}
