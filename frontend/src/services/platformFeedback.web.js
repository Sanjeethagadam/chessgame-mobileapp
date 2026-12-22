export function showAlert(title, message) {
  window.alert(`${title}\n\n${message}`);
}

export function showConfirm({
  title,
  message,
  confirmLabel,
  onConfirm,
}) {
  if (window.confirm(`${title}\n\n${message}`)) {
    onConfirm();
  }
}

export async function shareText(message) {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text: message });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
      throw error;
    }
  }

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(message);
      return;
    } catch {
      window.prompt('Copy this room invitation:', message);
      return;
    }
  }

  window.prompt('Copy this room invitation:', message);
}
