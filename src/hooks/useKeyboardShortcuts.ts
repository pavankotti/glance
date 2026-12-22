import { useEffect } from 'react';
import { ShortcutAction, ShortcutBindings } from '@/types';

export function formatKeyEventToBinding(event: KeyboardEvent): string | null {
  const key = event.key;
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) return null;

  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey && key.length > 1) parts.push('Shift');

  let normalizedKey = key;
  if (key === ' ') normalizedKey = 'Space';
  else if (key.length === 1) normalizedKey = key.toUpperCase();

  parts.push(normalizedKey);
  return parts.join('+');
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function useKeyboardShortcuts(
  bindings: ShortcutBindings,
  onAction: (action: ShortcutAction) => void,
  disabled = false
): void {
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const pressed = formatKeyEventToBinding(event);
      if (!pressed) return;

      const editable = isEditableElement(event.target);

      // Always allow Escape to exit editing mode even inside an input
      if (pressed === bindings.exitEditMode) {
        onAction('exitEditMode');
        if (editable && event.target instanceof HTMLElement) {
          event.target.blur();
        }
        return;
      }

      // Do not hijack Space / ArrowUp / ArrowDown while typing in a script editor
      const hasModifier = event.ctrlKey || event.altKey || event.metaKey;
      if (editable && !hasModifier) return;

      const actionEntries: Array<[ShortcutAction, string]> = [
        ['togglePlay', bindings.togglePlay],
        ['speedUp', bindings.speedUp],
        ['speedDown', bindings.speedDown],
        ['toggleHud', bindings.toggleHud],
        ['restart', bindings.restart],
      ];

      for (const [action, binding] of actionEntries) {
        if (pressed.toLowerCase() === binding.trim().toLowerCase()) {
          event.preventDefault();
          onAction(action);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bindings, onAction, disabled]);
}
