import React from 'react';
import { X, Pencil, Trash2 } from 'lucide-react';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';
import ItemForm, { estimateLinesFromText, getLineBucket } from './ItemForm';
import { getColorConfig, getCategoryConfig } from './itemConfig';
import { getWeaponIcon, ItemAttuneButton } from './WeaponDetailExtras';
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
 * `extraActions` render before Edit; `headerExtra` renders under the title in the glowing top band;
 * `children` render above the notes; `footer` renders below them.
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
  headerExtra = null,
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
              headerExtra={headerExtra}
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

function ItemViewerCard({ viewingItem, onClose, onStartEdit, onToggleAttune, onDelete, extraActions, headerExtra, children, footer }) {
  const viewerColorCfg = getColorConfig(viewingItem.color || viewingItem.rarity);
  const viewerCatCfg = getCategoryConfig(viewingItem.category);
  // A weapon's own icon takes the place of its category icon, so the card shows one icon.
  const ViewerCategoryIcon = viewingItem.weapon ? getWeaponIcon(viewingItem.weapon) : viewerCatCfg.icon;
  const isViewerAttuned = Boolean(viewingItem.attuned && viewingItem.requiresAttunement);

  const noteText = viewingItem.note || viewingItem.description || '';
  const lineCount = estimateLinesFromText(noteText);
  const bucket = getLineBucket(lineCount);
  // Top card (~50px) + gap (6px) + body card paddings (24px); notes area is bucket * 19.5px
  const totalViewerHeight = Math.round(80 + bucket * 19.5);

  return (
        <div
          data-testid="item-viewer-card"
          // Two cards: the item's colour glows on the top one only, like its chip; details sit in the one below.
          style={children || headerExtra ? undefined : { height: `${totalViewerHeight}px` }}
          className={`flex flex-col gap-1.5 text-xs ${viewerColorCfg.text}`}
        >
          <div
            data-testid="item-viewer-top"
            style={{ backgroundImage: viewerColorCfg.glow }}
            className="p-3 rounded-lg bg-dnd-card shadow-sm shrink-0 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <ViewerCategoryIcon size={14} className="shrink-0 text-dnd-gold opacity-90" />
                <span className="font-bold text-sm text-slate-100 truncate">
                  {viewingItem.name}
                </span>
                {viewingItem.quantity > 1 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                    x{viewingItem.quantity}
                  </span>
                )}
                <span className="text-[11px] text-slate-400 font-medium">
                  {viewerCatCfg.label}
                </span>
              </div>

              <div className="flex items-center space-x-1.5 shrink-0">
                {viewingItem.requiresAttunement && onToggleAttune && (
                  <ItemAttuneButton item={viewingItem} isAttuned={isViewerAttuned} onToggleAttune={onToggleAttune} />
                )}

                {extraActions}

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

            {headerExtra && <div data-testid="item-viewer-header-extra" className="mt-2">{headerExtra}</div>}
          </div>

          <div data-testid="item-viewer-body" className="flex-1 min-h-0 flex flex-col p-3 rounded-lg bg-dnd-card shadow-sm overflow-hidden">
            {children && (
              <div data-testid="item-viewer-extra" className="shrink-0">
                {children}
              </div>
            )}

            <div
              data-testid="item-viewer-notes"
              // The card has no fixed height once it holds extras or tags, so the notes cap themselves
            style={children || headerExtra ? { maxHeight: `${bucket * 19.5}px` } : undefined}
              // A divider only between the extras (Hit, Damage) and the description
              className={`flex-1 min-h-0 ${children ? 'pt-2 mt-2 border-t border-white/5' : ''} text-slate-300 text-xs pr-1 ${
                lineCount > 16 ? 'overflow-y-auto custom-scroll' : 'overflow-y-hidden'
              }`}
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
