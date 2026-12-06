import {useEffect, useRef, useState} from 'react';

export function useTableView() {
  const appRef = useRef(null);
  const nativeFullscreen = useRef(false);
  const [focused, setFocused] = useState(false);
  function toggleFullscreen() {
    if (focused) {
      setFocused(false);
      if (document.fullscreenElement === appRef.current) document.exitFullscreen?.().catch(() => {});
      return;
    }
    setFocused(true);
    // The viewport layout also works in browsers that do not fullscreen page elements.
    appRef.current?.requestFullscreen?.().catch(() => {});
  }

  useEffect(() => {
    function onFullscreenChange() {
      if (document.fullscreenElement === appRef.current) nativeFullscreen.current = true;
      else if (nativeFullscreen.current) {
        nativeFullscreen.current = false;
        setFocused(false);
      }
    }
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!focused) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onEscape(event) {
      if (event.key === 'Escape' && !nativeFullscreen.current && !appRef.current?.querySelector('dialog[open]')) {
        setFocused(false);
      }
    }
    window.addEventListener('keydown', onEscape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onEscape);
    };
  }, [focused]);

  return {appRef, focused, toggleFullscreen};
}
