import React, { useLayoutEffect, useRef, useState } from 'react';
import { X, Pencil, Trash2 } from 'lucide-react';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';
import ItemForm from './ItemForm';
import { getColorConfig, getCategoryConfig } from './itemConfig';
import { getWeaponIcon, ItemAttuneButton, ToggleSizerContext } from './WeaponDetailExtras';
import SmoothSize from '../Common/SmoothSize';

function ItemViewerDeleteButton({ itemName, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(onDelete);

  return (
    <button
      type="button"
      aria-label={armed ? `Click again to delete ${itemName}` : `Delete ${itemName}`}
      title={armed ? `Click again to delete ${itemName}` : `Delete ${itemName}`}
      onClick={(e) => {
        e.stopPropagation();
        handleClick();
      }}
      className={`p-1 rounded transition-colors cursor-pointer ${
        armed
          ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
          : 'text-slate-400 hover:text-red-400 hover:bg-white/5'
      }`}
    >
      <Trash2 size={12} />
    </button>
  );
}

/**
 * Inline item detail card shared by the inventory and the Weapons panel.
 * The glowing top card holds the name row. Its toggles are Attune plus `extraActions` (Equip, Master):
 * they follow the name in a wrapping row, so they sit in line when there is room and drop below the
 * name when there is not. The group always takes the width of its on labels (Attuned, Equipped,
 * Mastered), so turning one on never moves the row. Edit, Delete and Close are pinned to the top right.
 * The details card below holds `tags` (stat chips), then `children`, the notes and `footer`.
 */
export default function ItemDetailViewer({
  viewingItem,
  isEditing = false,
  editFormProps,
  isClosing = false,
  onClose,
  onStartEdit,
  onToggleAttune,
  onDelete,
  extraActions = null,
  tags = null,
  children = null,
  footer = null,
}) {
  if (!viewingItem) return null;

  const showForm = Boolean(isEditing && editFormProps);
  // Any change that resizes the card: another item, view/edit, notes, weapon stats or the footer.
  const sizeKey = [
    viewingItem.id,
    showForm ? 'edit' : 'view',
    viewingItem.note || viewingItem.description || '',
    viewingItem.quantity,
    viewingItem.weapon ? JSON.stringify(viewingItem.weapon) : '',
    footer ? 'footer' : '',
  ];

  return (
    <div
      data-testid="item-viewer-wrapper"
      className={isClosing ? 'animate-accordion-up' : 'animate-accordion-down'}
    >
      <div className="overflow-hidden">
        {/* Padding sits inside so rings aren't clipped while the height animates */}
        <SmoothSize watchKey={sizeKey} className="p-0.5 pb-2">
          {showForm ? (
            <ItemForm {...editFormProps} />
          ) : (
            <ItemViewerCard
              viewingItem={viewingItem}
              onClose={onClose}
              onStartEdit={onStartEdit}
              onToggleAttune={onToggleAttune}
              onDelete={onDelete}
              extraActions={extraActions}
              tags={tags}
              footer={footer}
            >
              {children}
            </ItemViewerCard>
          )}
        </SmoothSize>
      </div>
    </div>
  );
}

function ItemViewerCard({ viewingItem, onClose, onStartEdit, onToggleAttune, onDelete, extraActions, tags, children, footer }) {
  const viewerColorCfg = getColorConfig(viewingItem.color || viewingItem.rarity);
  const viewerCatCfg = getCategoryConfig(viewingItem.category);
  // A weapon's own icon takes the place of its category icon, so the card shows one icon.
  const ViewerCategoryIcon = viewingItem.weapon ? getWeaponIcon(viewingItem.weapon) : viewerCatCfg.icon;
  const isViewerAttuned = Boolean(viewingItem.attuned && viewingItem.requiresAttunement);

  const showAttune = Boolean(viewingItem.requiresAttunement && onToggleAttune);
  const toggles = [
    showAttune && (
      <ItemAttuneButton key="attune" item={viewingItem} isAttuned={isViewerAttuned} onToggleAttune={onToggleAttune} />
    ),
    ...React.Children.toArray(extraActions),
  ].filter(Boolean);
  const hasAboveNotes = Boolean(tags || children);

  // The toggle group is as wide as its on labels. In line it sits against Edit, so the buttons align
  // to its right edge; wrapped under the name they align to the left. CSS cannot tell which, so measure.
  const togglesRef = useRef(null);
  const [togglesWrapped, setTogglesWrapped] = useState(false);
  useLayoutEffect(() => {
    const el = togglesRef.current;
    const nameEl = el?.previousElementSibling;
    if (!el || !nameEl) return undefined;
    const measure = () => setTogglesWrapped(el.offsetTop - nameEl.offsetTop > 8);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el.parentElement);
    return () => observer.disconnect();
  }, [viewingItem.id, viewingItem.name, toggles.length]);

  // Width kept clear on the right for the pinned Edit, (Delete,) Close buttons, plus a gap
  const actionsWidth = onDelete ? 82 : 56;

  return (
        <div
          data-testid="item-viewer-card"
          // Two cards: the item's colour glows on the top one only, like its chip; details sit in the one below.
          className={`flex flex-col gap-1.5 text-xs ${viewerColorCfg.text}`}
        >
          <div
            data-testid="item-viewer-top"
            style={{ backgroundImage: viewerColorCfg.glow }}
            className="p-3 rounded-lg bg-dnd-card shadow-sm shrink-0 overflow-hidden"
          >
            <div
              className="relative flex flex-wrap items-center gap-x-2 gap-y-2"
              style={{ paddingRight: `${actionsWidth}px` }}
            >
              <div className="flex items-center space-x-2 min-w-0 min-h-6 flex-1 basis-auto">
                <ViewerCategoryIcon size={14} className="shrink-0 text-dnd-gold opacity-90" />
                <span className="font-bold text-sm text-slate-100 truncate">
                  {viewingItem.name}
                </span>
                {viewingItem.quantity > 1 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                    x{viewingItem.quantity}
                  </span>
                )}
                <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap shrink-0">
                  {viewerCatCfg.label}
                </span>
              </div>

              {toggles.length > 0 && (
                <div
                  ref={togglesRef}
                  data-testid="item-viewer-toggles"
                  className={`grid shrink-0 ${togglesWrapped ? 'justify-items-start' : 'justify-items-end'}`}
                >
                  <div className="col-start-1 row-start-1 flex items-center gap-1.5">{toggles}</div>
                  <div
                    data-testid="item-viewer-toggles-sizer"
                    aria-hidden="true"
                    className="col-start-1 row-start-1 invisible pointer-events-none flex items-center gap-1.5"
                  >
                    <ToggleSizerContext.Provider value>{toggles}</ToggleSizerContext.Provider>
                  </div>
                </div>
              )}

              <div data-testid="item-viewer-actions" className="absolute top-0 right-0 h-6 flex items-center space-x-1.5">
                <button
                  type="button"
                  aria-label={`Edit ${viewingItem.name}`}
                  title={`Edit ${viewingItem.name}`}
                  onClick={(e) => onStartEdit(viewingItem, e)}
                  className="p-1 rounded text-slate-400 hover:text-dnd-gold hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <Pencil size={12} />
                </button>

                {onDelete && (
                  <ItemViewerDeleteButton
                    itemName={viewingItem.name}
                    onDelete={() => onDelete(viewingItem.id)}
                  />
                )}

                <button
                  type="button"
                  aria-label={`Close ${viewingItem.name} details`}
                  title="Close details"
                  onClick={onClose}
                  className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
            </div>

          </div>

          <div data-testid="item-viewer-body" className="flex flex-col p-3 rounded-lg bg-dnd-card shadow-sm overflow-hidden">
            {tags && <div data-testid="item-viewer-tags" className="shrink-0">{tags}</div>}

            {children && (
              <div data-testid="item-viewer-extra" className={`shrink-0 ${tags ? 'mt-2' : ''}`}>
                {children}
              </div>
            )}

            <div
              data-testid="item-viewer-notes"
              // The description is as tall as its text, up to 16 lines (312px), then it scrolls.
              // A divider between what sits above (chips, Hit, Damage) and the description
              className={`shrink-0 max-h-[312px] overflow-y-auto custom-scroll ${hasAboveNotes ? 'pt-2 mt-2 border-t border-white/5' : ''} text-slate-300 text-xs pr-1`}
            >
              {viewingItem.note || viewingItem.description ? (
                <p className="whitespace-pre-wrap leading-relaxed text-slate-300">
                  {viewingItem.note || viewingItem.description}
                </p>
              ) : (
                <p className="text-slate-500 italic text-[11px] leading-relaxed">
                  No description or notes recorded.
                </p>
              )}
            </div>

            {footer}
          </div>
        </div>
  );
}
