// The location pills (eBay, Card Show, ...) with an "Other" text box.
// Used for both "where I bought it" and "where I sold it".

// Single source of truth for the options. "Other" is special-cased: it reveals
// a text box and the typed text is what gets saved.
// (Later this can become a dropdown or a user-editable list.)
export const LOCATIONS = ['eBay', 'Card Show', 'Social Media', 'Card Shop', 'Other'];
const OTHER = 'Other';

/**
 * @param {{ pillsEl: HTMLElement, otherEl: HTMLInputElement }} els
 */
export function createLocationPicker({ pillsEl, otherEl }) {
  let selected = null;

  function render() {
    pillsEl.replaceChildren();
    for (const label of LOCATIONS) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'pill';
      pill.setAttribute('role', 'radio');
      pill.setAttribute('aria-checked', String(label === selected));
      pill.textContent = label;
      pill.addEventListener('click', () => {
        selected = label;
        render();
        if (label === OTHER) otherEl.focus();
      });
      pillsEl.appendChild(pill);
    }
    otherEl.hidden = selected !== OTHER;
  }

  render();

  return {
    /**
     * null   = nothing picked yet
     * ''     = "Other" picked but nothing typed
     * string = the location to save
     */
    read() {
      if (selected === null) return null;
      return selected === OTHER ? otherEl.value.trim() : selected;
    },

    /** Show a saved value, or clear the picker when given null. */
    set(value) {
      otherEl.value = '';
      if (value === null || value === undefined || value === '') {
        selected = null;
      } else if (LOCATIONS.includes(value) && value !== OTHER) {
        selected = value;
      } else {
        selected = OTHER;
        otherEl.value = value;
      }
      render();
    },

    reset() {
      this.set(null);
    },
  };
}
