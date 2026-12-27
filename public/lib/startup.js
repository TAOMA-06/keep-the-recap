// Native links work from the initial HTML. Interactive controls become usable
// together once the page has installed its handlers.
export function activateControls() {
  for (const button of document.querySelectorAll('button[data-starting]')) {
    button.disabled = false;
    button.removeAttribute('data-starting');
  }
}
