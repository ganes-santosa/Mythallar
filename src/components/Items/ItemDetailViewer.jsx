import React from 'react';
import { X, Pencil, Trash2 } from 'lucide-react';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';
import ItemForm, { estimateLinesFromText, getLineBucket } from './ItemForm';
import { getColorConfig, getCategoryConfig } from './itemConfig';
import { getWeaponIcon } from './WeaponDetailExtras';
import SmoothSize from '../Common/SmoothSize';
import useAnimatedWidth from '../../hooks/useAnimatedWidth';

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
 * `extraActions` render before Edit; `children` render above the notes; `footer` renders below them.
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

function ItemViewerCard({ viewingItem, onClose, onStartEdit, onToggleAttune, onDelete, extraActions, children, footer }) {
  const viewerColorCfg = getColorConfig(viewingItem.color || viewingItem.rarity);
  const viewerCatCfg = getCategoryConfig(viewingItem.category);
  // A weapon's own icon takes the place of its category icon, so the card shows one icon.
  const ViewerCategoryIcon = viewingItem.weapon ? getWeaponIcon(viewingItem.weapon) : viewerCatCfg.icon;
  const isViewerAttuned = Boolean(viewingItem.attuned && viewingItem.requiresAttunement);
  // Attune / Attuned differ in width; tween between them
  const attuneRef = useAnimatedWidth(isViewerAttuned);

  const noteText = viewingItem.note || viewingItem.description || '';
  const lineCount = estimateLinesFromText(noteText);
  const bucket = getLineBucket(lineCount);
  // Base card header + paddings + border is ~64px; notes area is bucket * 19.5px
  const totalViewerHeight = Math.round(64 + bucket * 19.5);

  return (
        <div
          data-testid="item-viewer-card"
          // Standard nested-card tone; the item's colour shows as the same right-side glow as its chip.
          style={{
            backgroundImage: viewerColorCfg.glow,
            ...(children ? {} : { height: `${totalViewerHeight}px` }),
          }}
          className={`p-3 rounded-lg flex flex-col justify-between text-xs shadow-sm bg-dnd-card ${viewerColorCfg.text} overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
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
                <button
                  ref={attuneRef}
                  type="button"
                  aria-label={isViewerAttuned ? `Unattune ${viewingItem.name}` : `Attune ${viewingItem.name}`}
                  onClick={() => onToggleAttune(viewingItem.id)}
                  className={`flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                    isViewerAttuned
                      ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                      : 'bg-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isViewerAttuned
                        ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                        : 'bg-slate-500'
                    }`}
                  />
                  <span>{isViewerAttuned ? 'Attuned' : 'Attune'}</span>
                </button>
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

          {children && (
            <div data-testid="item-viewer-extra" className="mt-2 shrink-0">
              {children}
            </div>
          )}

          <div
            data-testid="item-viewer-notes"
            style={children ? { maxHeight: `${bucket * 19.5}px` } : undefined}
            className={`flex-1 min-h-0 pt-2 mt-2 border-t border-white/5 text-slate-300 text-xs pr-1 ${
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
  );
}
