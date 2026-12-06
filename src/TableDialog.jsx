import React, {useEffect, useRef} from 'react';
import {X} from 'lucide-react';

export function dismissDialog(node, onClose) {
  if (node.hasAttribute('data-closing')) return;
  const finish = () => {
    if (!node.open) return;
    node.close();
    onClose();
  };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !node.animate) {
    finish();
    return;
  }
  node.setAttribute('data-closing','');
  node.querySelector('.dialog-content').inert = true;
  const sheet = node.classList.contains('table-sheet') && window.matchMedia('(max-width: 600px) and (orientation: portrait)').matches;
  const exit = node.animate([
    {opacity:1,transform:'none'},
    {opacity:0,transform:sheet ? 'translateY(24px)' : 'translateY(6px) scale(.98)'},
  ],{duration:140,easing:'ease-in',fill:'forwards'});
  if (exit.finished) exit.finished.then(finish,finish);
  else finish();
}

export function TableDialog({title, onClose, children, className}) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  function close() {
    dismissDialog(dialog.current,onClose);
  }

  return <dialog ref={dialog} className={className} aria-label={title}
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-content">
      <header><h2>{title}</h2><button type="button" className="icon-button" data-feedback="exit" aria-label="Close" onClick={close}><X size={20}/></button></header>
      {children}
    </div>
  </dialog>;
}
