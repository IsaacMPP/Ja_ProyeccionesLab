// =============================================================================
// JA PROYECCIONES LAB — Editable Ministries & Custom Sections Manager Modal
// Create, rename, customize icon/color, hide/restore, delete (safe reassign),
// and pin/unpin any church ministry directly to the left sidebar!
// =============================================================================

import React, { useMemo, useState } from 'react';
import type { MinistrySection, Settings } from '../../shared/types';
import {
  createCustomMinistry,
  deleteOrHideMinistry,
  MINISTRY_COLOR_PRESETS,
  MINISTRY_ICON_PRESETS,
  resolveMinistries,
  upsertMinistry,
} from '../../shared/ministries';

interface Props {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
  /** Called when a custom ministry is deleted so existing assets/templates reassign safely to 'general' */
  onReassignDeletedMinistry?: (deletedMinistryId: string) => Promise<void>;
  onSelectPinnedMinistry?: (ministryId: string) => void;
  onNotify: (msg: string) => void;
}

export const MinistryManagerModal: React.FC<Props> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  onReassignDeletedMinistry,
  onSelectPinnedMinistry,
  onNotify,
}) => {
  const allMinistries = useMemo(
    () => resolveMinistries(settings.customMinistries),
    [settings.customMinistries]
  );

  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🌸');
  const [newColor, setNewColor] = useState('#DB2777');
  const [newPinned, setNewPinned] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ name: string; icon: string; color: string }>({
    name: '',
    icon: '📁',
    color: '#1B75BC',
  });
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const persistList = async (next: MinistrySection[]) => {
    setBusy(true);
    try {
      await onUpdateSettings({ customMinistries: next });
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const created = createCustomMinistry(
      { name: trimmed, icon: newIcon, color: newColor, pinnedToSidebar: newPinned },
      allMinistries
    );
    const next = upsertMinistry(allMinistries, created);
    await persistList(next);
    setNewName('');
    onNotify(
      `Sección «${created.name}» creada${created.pinnedToSidebar ? ' y fijada en la barra lateral' : ''}.`
    );
  };

  const handleTogglePin = async (m: MinistrySection) => {
    const updated: MinistrySection = {
      ...m,
      hidden: false,
      pinnedToSidebar: !m.pinnedToSidebar,
    };
    await persistList(upsertMinistry(allMinistries, updated));
    onNotify(
      updated.pinnedToSidebar
        ? `«${m.name}» fijado en la barra lateral.`
        : `«${m.name}» quitado de la barra lateral.`
    );
  };

  const handleStartEdit = (m: MinistrySection) => {
    setEditingId(m.id);
    setEditDraft({ name: m.name, icon: m.icon, color: m.color });
  };

  const handleSaveEdit = async (m: MinistrySection) => {
    const trimmed = editDraft.name.trim();
    if (!trimmed) return;
    const updated: MinistrySection = {
      ...m,
      name: trimmed,
      shortName: trimmed.length > 14 ? `${trimmed.slice(0, 13)}…` : trimmed,
      icon: editDraft.icon || m.icon,
      color: editDraft.color || m.color,
    };
    await persistList(upsertMinistry(allMinistries, updated));
    setEditingId(null);
    onNotify(`Ministerio actualizado: «${trimmed}».`);
  };

  const handleToggleHiddenOrDelete = async (m: MinistrySection) => {
    if (m.id === 'general') return;
    if (m.hidden) {
      await persistList(upsertMinistry(allMinistries, { ...m, hidden: false }));
      onNotify(`«${m.name}» restaurado.`);
      return;
    }
    if (!m.isBuiltIn) {
      if (
        !window.confirm(
          `¿Eliminar la sección personalizada «${m.name}»?\n(Sus archivos y plantillas NO se borran: pasarán automáticamente a Culto / General.)`
        )
      ) {
        return;
      }
    }
    const { nextList, wasBuiltIn } = deleteOrHideMinistry(allMinistries, m.id);
    await persistList(nextList);
    if (!wasBuiltIn && onReassignDeletedMinistry) {
      await onReassignDeletedMinistry(m.id);
    }
    onNotify(
      wasBuiltIn
        ? `«${m.name}» ocultado de los filtros (puedes restaurarlo aquí cuando quieras).`
        : `«${m.name}» eliminado; sus recursos pasaron a Culto / General.`
    );
  };

  return (
    <div
      className="cmdk-backdrop"
      style={{ alignItems: 'center', padding: 16 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Gestionar ministerios y secciones editables"
    >
      <div
        className="cmdk-modal"
        style={{ maxWidth: 680, maxHeight: '86vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cmdk-header" style={{ justifyContent: 'space-between' }}>
          <div className="row" style={{ gap: 8 }}>
            <span style={{ fontSize: 17 }}>🏛</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 14 }}>Ministerios y Secciones Editables</div>
              <div className="muted" style={{ fontSize: 11 }}>
                Organiza Plantillas, Multimedia y accesos fijados en la barra lateral (MM, MIA, Esc. Sabática, etc.)
              </div>
            </div>
          </div>
          <button className="btn btn-xs" onClick={onClose}>
            ✕ Cerrar
          </button>
        </div>

        {/* Create new custom section */}
        <form
          onSubmit={(e) => void handleCreate(e)}
          style={{
            padding: '10px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#081830',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-gold)' }}>
            + Crear nuevo ministerio o sección personalizada
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 180 }}
              placeholder="Ej. Sociedad de Menores, Semana de Oración, Camporee..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              title="Color de acento"
              style={{ width: 32, height: 30, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}
            />
            <label className="row" style={{ gap: 5, fontSize: 11.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={newPinned}
                onChange={(e) => setNewPinned(e.target.checked)}
              />
              📌 Fijar en barra lateral
            </label>
            <button
              type="submit"
              className="btn btn-sm btn-primary"
              disabled={busy || !newName.trim()}
            >
              + Crear
            </button>
          </div>
          <div className="row-wrap" style={{ gap: 4, alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: 10.5, marginRight: 2 }}>Ícono:</span>
            {MINISTRY_ICON_PRESETS.map((ic) => (
              <button
                key={ic}
                type="button"
                className={`btn btn-xs ${newIcon === ic ? 'btn-active-toggle' : 'btn-ghost'}`}
                style={{ padding: '2px 5px', fontSize: 13 }}
                onClick={() => setNewIcon(ic)}
              >
                {ic}
              </button>
            ))}
            <span className="muted" style={{ fontSize: 10.5, marginLeft: 6 }}>Color:</span>
            {MINISTRY_COLOR_PRESETS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setNewColor(col)}
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 99,
                  background: col,
                  border: newColor === col ? '2px solid #FFFFFF' : '1px solid rgba(255,255,255,0.25)',
                  cursor: 'pointer',
                  padding: 0,
                }}
                title={col}
              />
            ))}
          </div>
        </form>

        {/* Existing ministries list */}
        <div className="cmdk-list" style={{ padding: '10px 12px', gap: 6 }}>
          {allMinistries.map((m) => {
            const isEditing = editingId === m.id;
            return (
              <div
                key={m.id}
                className="panel"
                style={{
                  padding: '8px 10px',
                  opacity: m.hidden ? 0.55 : 1,
                  borderLeft: `4px solid ${m.color}`,
                }}
              >
                {isEditing ? (
                  <div className="col" style={{ gap: 6 }}>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <input
                        className="input"
                        style={{ width: 52, textAlign: 'center' }}
                        value={editDraft.icon}
                        onChange={(e) => setEditDraft((d) => ({ ...d, icon: e.target.value }))}
                        title="Ícono o emoji"
                      />
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 160 }}
                        value={editDraft.name}
                        onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleSaveEdit(m);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                      />
                      <input
                        type="color"
                        value={editDraft.color}
                        onChange={(e) => setEditDraft((d) => ({ ...d, color: e.target.value }))}
                      />
                      <button
                        className="btn btn-xs btn-primary"
                        disabled={busy || !editDraft.name.trim()}
                        onClick={() => void handleSaveEdit(m)}
                      >
                        Guardar
                      </button>
                      <button className="btn btn-xs" onClick={() => setEditingId(null)}>
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="between" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <div className="row" style={{ gap: 8, minWidth: 0 }}>
                      <span style={{ fontSize: 17 }}>{m.icon}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 12.5 }}>
                          {m.name}{' '}
                          {!m.isBuiltIn && <span className="badge badge-gold">Personalizado</span>}
                          {m.hidden && <span className="badge">Oculto</span>}
                        </div>
                      </div>
                    </div>

                    <div className="row-wrap" style={{ gap: 5 }}>
                      {!m.hidden && (
                        <button
                          className={`btn btn-xs ${m.pinnedToSidebar ? 'btn-active-toggle' : ''}`}
                          disabled={busy}
                          onClick={() => void handleTogglePin(m)}
                          title={
                            m.pinnedToSidebar
                              ? 'Quitar acceso directo de la barra lateral'
                              : 'Fijar como acceso directo en la barra lateral izquierda'
                          }
                        >
                          {m.pinnedToSidebar ? '📌 Fijado' : '📌 Fijar'}
                        </button>
                      )}
                      {m.pinnedToSidebar && onSelectPinnedMinistry && (
                        <button
                          className="btn btn-xs btn-primary"
                          onClick={() => {
                            onSelectPinnedMinistry(m.id);
                            onClose();
                          }}
                          title="Abrir la vista de este ministerio ahora"
                        >
                          Abrir →
                        </button>
                      )}
                      <button
                        className="btn btn-xs"
                        disabled={busy}
                        onClick={() => handleStartEdit(m)}
                        title="Renombrar o cambiar color/ícono"
                      >
                        ✎ Editar
                      </button>
                      {m.id !== 'general' && (
                        <button
                          className={`btn btn-xs ${m.hidden ? 'btn-live' : 'btn-ghost'}`}
                          style={!m.hidden ? { color: '#FCA5A5' } : undefined}
                          disabled={busy}
                          onClick={() => void handleToggleHiddenOrDelete(m)}
                          title={
                            m.hidden
                              ? 'Volver a mostrar este ministerio'
                              : m.isBuiltIn
                              ? 'Ocultar de los filtros (reversible)'
                              : 'Eliminar sección personalizada (no borra archivos)'
                          }
                        >
                          {m.hidden ? '↺ Mostrar' : m.isBuiltIn ? 'Ocultar' : '🗑 Eliminar'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="cmdk-footer">
          <span>Los ministerios fijados (📌) aparecen directo en tu barra lateral izquierda.</span>
          <button className="btn btn-xs btn-primary" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
