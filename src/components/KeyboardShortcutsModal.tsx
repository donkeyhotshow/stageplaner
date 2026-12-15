import React, { useMemo } from 'react';
import { Keyboard } from 'lucide-react';
import { Badge, Button, Dialog } from '../design-system';
import {
  ALL_COMMANDS,
  COMMAND_CATEGORY_LABELS,
  CommandCategory,
} from '../utils/commandRegistry';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface ShortcutItem {
  id: string;
  keys: string[];
  description: string;
  badge?: string;
}

export interface ShortcutCategory {
  id: string;
  category: string;
  shortcuts: ShortcutItem[];
}

const CATEGORY_ORDER: CommandCategory[] = [
  'tools',
  'edit',
  'lighting',
  'align',
  'view',
  'workspace',
  'scene',
];

const EXTRA_EDITOR_SHORTCUTS: Record<CommandCategory, ShortcutItem[]> = {
  tools: [],
  edit: [
    {
      id: 'edit.redoAlt',
      keys: ['Ctrl', 'Shift', 'Z'],
      description: 'Альтернативна комбінація повтору дії',
    },
    {
      id: 'edit.escape',
      keys: ['Esc'],
      description: 'Закрити верхній діалог / меню, повернути інструмент або зняти виділення',
    },
  ],
  lighting: [],
  align: [],
  view: [],
  workspace: [],
  scene: [],
};

/**
 * Generates keyboard shortcut reference categories strictly from COMMAND_REGISTRY
 * so the help dialog never drifts from actual command bindings.
 */
export function buildShortcutCategoriesFromRegistry(): ShortcutCategory[] {
  const categories: ShortcutCategory[] = [];

  for (const cat of CATEGORY_ORDER) {
    const items: ShortcutItem[] = ALL_COMMANDS.filter(
      (cmd) => cmd.category === cat && cmd.keys && cmd.keys.length > 0
    ).map((cmd) => ({
      id: cmd.id,
      keys: cmd.keys!,
      description: cmd.description || cmd.label,
      badge: cmd.shortLabel && cmd.category === 'lighting' ? cmd.shortLabel : undefined,
    }));

    const extras = EXTRA_EDITOR_SHORTCUTS[cat] || [];
    const combined = [...items, ...extras];
    if (combined.length > 0) {
      categories.push({
        id: cat,
        category: COMMAND_CATEGORY_LABELS[cat],
        shortcuts: combined,
      });
    }
  }

  categories.push({
    id: 'precision-nudging',
    category: 'Точний зсув на планшеті (нуджинг)',
    shortcuts: [
      {
        id: 'nudge.fine',
        keys: ['↑', '↓', '←', '→'],
        description: 'Зсув виділеного елемента з точністю 0.1 м',
        badge: '0.1 м',
      },
      {
        id: 'nudge.grid',
        keys: ['Shift', '↑ / ↓ / ← / →'],
        description: 'Швидкий зсув на активний крок координатної сітки',
        badge: 'Сітка',
      },
    ],
  });

  return categories;
}

export function KeyboardShortcutsModal({ isOpen, onClose }: KeyboardShortcutsModalProps) {
  const shortcutCategories = useMemo(() => buildShortcutCategoriesFromRegistry(), []);

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      size="lg"
      icon={<Keyboard />}
      title="Клавіатурні скорочення"
      description="Згенеровано автоматично з єдиного реєстру команд (COMMAND_REGISTRY)"
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <span className="text-[11px] text-[var(--sc-text-muted)]">
            Підтримується на macOS (Cmd), Windows/Linux (Ctrl) та планшетах із клавіатурою
          </span>
          <Button variant="primary" size="md" onClick={onClose}>
            Зрозуміло
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {shortcutCategories.map((cat) => (
          <section key={cat.id} className="space-y-2">
            <h3 className="text-[12px] font-semibold text-[var(--sc-accent-text)]">
              {cat.category}
            </h3>
            <div className="border border-[var(--sc-border)] rounded-[6px] divide-y divide-[var(--sc-border-subtle)] bg-[var(--sc-bg)]">
              {cat.shortcuts.map((sc) => (
                <div
                  key={sc.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]"
                >
                  <span className="text-[var(--sc-text)]">{sc.description}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {sc.badge && (
                      <Badge variant="accent" size="sm" mono>
                        {sc.badge}
                      </Badge>
                    )}
                    <div className="flex items-center gap-1">
                      {sc.keys.map((k, kIdx) => (
                        <React.Fragment key={kIdx}>
                          <kbd className="px-1.5 py-0.5 min-w-[24px] text-center font-mono text-[11px] font-medium bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-text)] rounded-[4px]">
                            {k}
                          </kbd>
                          {kIdx < sc.keys.length - 1 && (
                            <span className="text-[var(--sc-text-subtle)] text-[10px]">+</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
