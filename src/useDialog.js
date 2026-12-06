import {useLayoutEffect} from 'react';

export function useDialog(ref) {
  useLayoutEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog.showModal();
    function trap(event) {
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button,input,select,textarea,a[href],summary,[tabindex]')]
        .filter(node => !node.disabled && node.tabIndex >= 0 && !node.closest('[inert]') && node.getClientRects().length);
      if (!controls.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === first || !controls.includes(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    dialog.addEventListener('keydown',trap);
    return () => {
      dialog.removeEventListener('keydown',trap);
      dialog.close();
      if (opener?.isConnected && !opener.disabled && !opener.closest('[inert]')) opener.focus({preventScroll:true});
      else document.querySelector('dialog[open] button,.masthead-balance')?.focus({preventScroll:true});
    };
  },[ref]);
}
