import React, { useState, useRef, useEffect, useMemo } from 'react';
import { X, RotateCcw, Award, GripVertical, Pencil, Trash2, Link2, Swords } from 'lucide-react';
import useAccordionMount from '../../hooks/useAccordionMount';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';
import useAutoScrollOnExpand from '../../hooks/useAutoScrollOnExpand';
import useClickOutside from '../../hooks/useClickOutside';
import SuggestionInput from '../Common/SuggestionInput';
import {
  loadFeatsCatalogue,
  matchFeatSuggestions,
  getFeatStatChoiceConfig,
  statChoiceToModifiers,
  modifiersToStatChoice,
  formatFeatStatBadge,
} from '../../utils/featsCatalogue';
import { estimateLinesFromText, getLineBucket, getColorConfig, ColorDropdown, RESOURCE_COLORS, SteppedTextarea } from './ItemsCard';
import { isResourceTracked } from '../../utils/dndCalculations';
import {
  STANDARD_WEAPON_MASTERIES,
  findStandardMastery,
  normalizeWeaponMasteries,
} from '../../utils/weaponMasteries';

export function normalizeFeats(rawFeats) {
  if (!Array.isArray(rawFeats)) return [];
  return rawFeats
    .map((f, idx) => {
      if (typeof f === 'string') {
        const trimmed = f.trim();
        if (!trimmed) return null;
        return {
          id: `feat_legacy_${idx}_${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          name: trimmed,
          note: '',
          color: 'none',
        };
      }
      if (f && typeof f === 'object' && f.name) {
        return {
          id: f.id || `feat_${idx}`,
          name: f.name,
          note: f.note ?? f.description ?? '',
          color: f.color || 'none',
          ...(f.statModifiers ? { statModifiers: f.statModifiers } : {}),
        };
      }
      return null;
    })
    .filter(Boolean);
}

export function RearrangeIcon({ size = 13, className = '', ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M42.3,3A2,2,0,0,0,40,5V8.9A22,22,0,0,0,7.9,9H6a2,2,0,0,0-2,2V21a2,2,0,0,0,2,2H16a2,2,0,0,0,2-2V11a2,2,0,0,0-2-2H14.1A17.8,17.8,0,0,1,24,6a18,18,0,0,1,13.4,6H33.1A2.1,2.1,0,0,0,31,13.7,2,2,0,0,0,33,16h9a2,2,0,0,0,2-2V5.1A2.1,2.1,0,0,0,42.3,3ZM14,19H8V13h6Z" />
      <path d="M42,27H32a2,2,0,0,0-2,2V39a1.8,1.8,0,0,0,.8,1.6A17.2,17.2,0,0,1,24,42a18,18,0,0,1-13.4-6h4.3A2.1,2.1,0,0,0,17,34.3,2,2,0,0,0,15,32H6a2,2,0,0,0-2,2v8.9A2.1,2.1,0,0,0,5.7,45,2,2,0,0,0,8,43V39.1A21.9,21.9,0,0,0,37.9,41H42a2,2,0,0,0,2-2V29A2,2,0,0,0,42,27Zm-8,4h6v6H34Z" />
    </svg>
  );
}

export function AirplaneHelix45degIcon({ size = 16, className = '', ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeMiterlimit="1.5"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M14.1207 14.1213C15.2922 12.9497 15.2922 11.0503 14.1207 9.87868C12.9491 8.70711 11.0496 8.70711 9.87803 9.87868C8.70646 11.0503 8.70646 12.9497 9.87803 14.1213C11.0496 15.2929 12.9491 15.2929 14.1207 14.1213Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M9.87868 9.87863C9.87868 9.87863 7.07642 9.88782 5.63604 8.46441C4.22749 7.05444 2.77156 5.67063 4.22183 4.22177C5.59998 2.84504 7.03117 4.20692 8.46447 5.63599C9.8702 7.03747 9.87868 9.87863 9.87868 9.87863Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M14.1214 9.87868C14.1214 9.87868 14.1122 7.07642 15.5356 5.63604C16.9456 4.22749 18.3294 2.77156 19.7782 4.22183C21.155 5.59998 19.7931 7.03117 18.364 8.46447C16.9625 9.8702 14.1214 9.87868 14.1214 9.87868Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M9.87863 14.1213C9.87863 14.1213 9.88782 16.9236 8.46441 18.364C7.05444 19.7725 5.67063 21.2284 4.22177 19.7782C2.84504 18.4 4.20692 16.9688 5.63599 15.5355C7.03747 14.1298 9.87863 14.1213 9.87863 14.1213Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M14.1213 14.1214C14.1213 14.1214 16.9236 14.1122 18.364 15.5356C19.7725 16.9456 21.2284 18.3294 19.7782 19.7782C18.4 21.155 16.9688 19.7931 15.5355 18.364C14.1298 16.9625 14.1213 14.1214 14.1213 14.1214Z" />
    </svg>
  );
}

function ResourceDeleteButton({ resourceName, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(onDelete);

  return (
    <button
      type="button"
      aria-label={armed ? `Click again to delete ${resourceName}` : `Delete ${resourceName}`}
      title={armed ? `Click again to delete ${resourceName}` : `Delete ${resourceName}`}
      onClick={(e) => {
        e.stopPropagation();
        handleClick();
      }}
      className={`px-2 py-1 rounded text-xs transition-all cursor-pointer ${
        armed
          ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
          : 'text-slate-400 hover:text-red-400 bg-dnd-panel/70'
      }`}
    >
      <Trash2 size={12} className="inline mr-1" />
      <span>Delete</span>
    </button>
  );
}

function ResourceViewerDeleteButton({ resourceName, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(onDelete);

  return (
    <button
      type="button"
      aria-label={armed ? `Click again to delete ${resourceName}` : `Delete ${resourceName}`}
      title={armed ? `Click again to delete ${resourceName}` : `Delete ${resourceName}`}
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

function ResourceEditForm({
  formRef,
  resource,
  editName,
  setEditName,
  editTracked,
  setEditTracked,
  editMax,
  setEditMax,
  editReset,
  setEditReset,
  editColor,
  setEditColor,
  isColorMenuOpen,
  setIsColorMenuOpen,
  colorDropdownRef,
  editNote,
  setEditNote,
  editNameError,
  setEditNameError,
  onCancel,
  onSave,
  onDelete,
}) {
  const editBucket = getLineBucket(editNote);

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSave}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'submit') {
          e.preventDefault();
          e.target.blur();
        }
      }}
      data-testid="resource-edit-form"
      className="p-3 rounded-lg bg-dnd-card space-y-2.5 text-xs shadow-sm ring-1 ring-dnd-gold/30"
    >
      <div className="flex items-center justify-between">
        <span className="font-bold text-dnd-gold text-[11px]">
          Edit {resource.name}
        </span>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel editing"
          className="text-slate-400 hover:text-white"
        >
          <X size={13} />
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-0.5">
            <label htmlFor={resource ? `edit-res-name-${resource.id}` : 'edit-res-name'} className="block text-[10px] text-slate-400">
              Feature Name
            </label>
            {editNameError && (
              <span className="text-[9px] text-red-400 font-semibold">Name required</span>
            )}
          </div>
          <input
            id={resource ? `edit-res-name-${resource.id}` : 'edit-res-name'}
            aria-label="Edit Feature Name"
            type="text"
            value={editName}
            onChange={(e) => {
              setEditName(e.target.value);
              if (editNameError) setEditNameError(false);
            }}
            className={`w-full px-2 py-1 rounded bg-dnd-panel/70 text-slate-200 text-xs focus:outline-none transition-colors h-[26px] ${
              editNameError
                ? 'border border-red-500/60 ring-1 ring-red-500/40'
                : 'focus:ring-1 focus:ring-white/20'
            }`}
          />
        </div>

        <div className="flex items-end gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            aria-pressed={Boolean(editTracked)}
            onClick={() => setEditTracked((prev) => !prev)}
            className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer h-[26px] whitespace-nowrap ${
              editTracked
                ? 'bg-dnd-gold/15 text-dnd-gold'
                : 'bg-dnd-panel/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            Track Uses
          </button>

          {editTracked && (
            <>
              <div className="w-16">
                <label htmlFor={resource ? `edit-res-max-${resource.id}` : 'edit-res-max'} className="block text-[10px] text-slate-400 mb-0.5 text-center">
                  Max Uses
                </label>
                <input
                  id={resource ? `edit-res-max-${resource.id}` : 'edit-res-max'}
                  aria-label="Edit Max Uses"
                  type="number"
                  min="1"
                  value={editMax}
                  onChange={(e) => setEditMax(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-dnd-panel/70 text-slate-200 text-xs text-center focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px]"
                />
              </div>

              <div className="w-28">
                <label htmlFor={resource ? `edit-res-reset-${resource.id}` : 'edit-res-reset'} className="block text-[10px] text-slate-400 mb-0.5">
                  Reset Timing
                </label>
                <select
                  id={resource ? `edit-res-reset-${resource.id}` : 'edit-res-reset'}
                  aria-label="Edit Reset Timing"
                  value={editReset}
                  onChange={(e) => setEditReset(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-dnd-panel/70 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px]"
                >
                  <option value="LR">Long Rest</option>
                  <option value="SR">Short Rest</option>
                  <option value="Dawn">Dawn</option>
                  <option value="Manual">Manual</option>
                </select>
              </div>
            </>
          )}

          <ColorDropdown
            colors={RESOURCE_COLORS}
            color={editColor}
            setColor={setEditColor}
            isOpen={isColorMenuOpen}
            setIsOpen={setIsColorMenuOpen}
            dropdownRef={colorDropdownRef}
          />
        </div>
      </div>

      <div>
        <label htmlFor={resource ? `edit-res-note-${resource.id}` : 'edit-res-note'} className="block text-[10px] text-slate-400 mb-0.5">
          Description / Notes
        </label>
        <SteppedTextarea
          id={resource ? `edit-res-note-${resource.id}` : 'edit-res-note'}
          aria-label="Edit Feature Description"
          bucket={editBucket}
          placeholder="Feature rules, description, or notes..."
          value={editNote}
          onChange={(e) => setEditNote(e.target.value)}
        />
      </div>

      <div className="flex items-center justify-between pt-1">
        {onDelete ? (
          <ResourceDeleteButton resourceName={resource.name} onDelete={() => onDelete(resource.id)} />
        ) : <div />}

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-2.5 py-1 rounded bg-dnd-panel text-slate-300 text-xs hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3 py-1 rounded bg-dnd-gold text-slate-950 font-bold hover:bg-dnd-gold-light text-xs"
          >
            Save Changes
          </button>
        </div>
      </div>
    </form>
  );
}

function ResourceDetailViewer({
  viewerRef,
  viewingResource,
  viewingFeat,
  viewingMastery,
  linkedFeat,
  fallbackNote = '',
  isEditing = false,
  editFormProps,
  isClosing = false,
  onClose,
  onStartEdit,
  onStartFeatEdit,
  onStartMasteryEdit,
  onDelete,
  onDeleteFeat,
  onDeleteMastery,
}) {
  const activeItem = viewingResource || viewingFeat || viewingMastery;
  if (!activeItem) return null;

  if (isEditing && editFormProps) {
    return (
      <div
        ref={viewerRef}
        data-testid="resource-viewer-wrapper"
        className={isClosing ? 'animate-accordion-up' : 'animate-accordion-down'}
      >
        <div className="overflow-hidden p-0.5 pb-2">
          <ResourceEditForm {...editFormProps} />
        </div>
      </div>
    );
  }

  const isFeat = Boolean(viewingFeat && !viewingResource);
  const isMastery = Boolean(viewingMastery && !viewingResource && !viewingFeat);
  const effectiveFeat = viewingFeat || linkedFeat;
  const statBadge = effectiveFeat ? formatFeatStatBadge(effectiveFeat.statModifiers) : null;

  const noteText =
    activeItem.note ||
    activeItem.description ||
    effectiveFeat?.note ||
    effectiveFeat?.description ||
    fallbackNote ||
    '';

  const lineCount = estimateLinesFromText(noteText);
  const bucket = getLineBucket(lineCount);
  // Base card header + paddings is ~64px; notes area is bucket * 19.5px
  const totalViewerHeight = Math.round(64 + bucket * 19.5);

  const viewerColorCfg = getColorConfig(activeItem.color || 'none');

  const resetLabel = viewingResource
    ? viewingResource.resetOn === 'LR'
      ? 'Long Rest'
      : viewingResource.resetOn === 'SR'
      ? 'Short Rest'
      : viewingResource.resetOn || 'Manual'
    : '';

  return (
    <div
      ref={viewerRef}
      data-testid="resource-viewer-wrapper"
      className={isClosing ? 'animate-accordion-up' : 'animate-accordion-down'}
    >
      <div className="overflow-hidden p-0.5 pb-2">
        <div
          data-testid={
            isFeat
              ? 'feat-viewer-card'
              : isMastery
              ? 'mastery-viewer-card'
              : 'resource-viewer-card'
          }
          style={{ height: `${totalViewerHeight}px` }}
          className={`p-3 rounded-lg flex flex-col justify-between text-xs shadow-sm ${viewerColorCfg.bg} ${viewerColorCfg.text} transition-[height,background-color] duration-300 ease-in-out overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center space-x-2 min-w-0">
              {effectiveFeat ? (
                <Award size={14} className="shrink-0 text-dnd-gold opacity-90" />
              ) : isMastery ? (
                <Swords size={14} className="shrink-0 text-amber-400 opacity-90" />
              ) : (
                <AirplaneHelix45degIcon size={14} className="shrink-0 text-dnd-gold opacity-90" />
              )}
              <span className="font-bold text-sm text-slate-100 truncate">
                {activeItem.name}
              </span>
              {statBadge && (
                <span
                  data-testid="feat-viewer-stat-badge"
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-dnd-gold/15 text-dnd-gold shrink-0"
                >
                  {statBadge}
                </span>
              )}
              {isMastery && viewingMastery.weapons && (
                <span
                  data-testid="mastery-viewer-weapons-badge"
                  className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/10 text-slate-300 shrink-0"
                >
                  {viewingMastery.weapons}
                </span>
              )}
              {viewingResource && isResourceTracked(viewingResource) && (
                <>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                    {viewingResource.current ?? 0} / {viewingResource.max ?? 0}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium truncate">
                    Recovers @ {resetLabel}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center space-x-1.5 shrink-0">
              <button
                type="button"
                aria-label={`Edit ${activeItem.name}`}
                title={`Edit ${activeItem.name}`}
                onClick={(e) => {
                  if (isFeat) {
                    onStartFeatEdit?.(activeItem, e);
                  } else if (isMastery) {
                    onStartMasteryEdit?.(activeItem, e);
                  } else {
                    onStartEdit?.(activeItem, e);
                  }
                }}
                className="p-1 rounded text-slate-400 hover:text-dnd-gold hover:bg-white/5 transition-colors cursor-pointer"
              >
                <Pencil size={12} />
              </button>

              {isFeat ? (
                onDeleteFeat && (
                  <ResourceViewerDeleteButton
                    resourceName={activeItem.name}
                    onDelete={() => onDeleteFeat(activeItem.id)}
                  />
                )
              ) : isMastery ? (
                onDeleteMastery && (
                  <ResourceViewerDeleteButton
                    resourceName={activeItem.name}
                    onDelete={() => onDeleteMastery(activeItem.id)}
                  />
                )
              ) : (
                onDelete && (
                  <ResourceViewerDeleteButton
                    resourceName={activeItem.name}
                    onDelete={() => onDelete(activeItem.id)}
                  />
                )
              )}

              <button
                type="button"
                aria-label={`Close ${activeItem.name} details`}
                title="Close details"
                onClick={onClose}
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          </div>

          <div
            data-testid="resource-viewer-notes"
            className={`flex-1 min-h-0 pt-2 mt-2 border-t border-white/5 text-slate-300 text-xs pr-1 ${
              lineCount > 16 ? 'overflow-y-auto custom-scroll' : 'overflow-y-hidden'
            }`}
          >
            {noteText ? (
              <p className="whitespace-pre-wrap leading-relaxed text-slate-300">
                {noteText}
              </p>
            ) : (
              <p className="text-slate-500 italic text-[11px] leading-relaxed">
                No description or notes recorded.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ponytail: extracted so useTwoClickConfirm hook works per-row inside .map()
function ResourceChipDeleteButton({ resourceName, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(onDelete);

  return (
    <button
      type="button"
      aria-label={armed ? `Click again to delete ${resourceName}` : `Delete ${resourceName}`}
      title={armed ? `Click again to delete ${resourceName}` : `Delete ${resourceName}`}
      onClick={(e) => {
        e.stopPropagation();
        handleClick();
      }}
      className={`ml-0.5 p-0.5 rounded transition-all cursor-pointer ${
        armed
          ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
          : 'text-slate-500 hover:text-red-400'
      }`}
    >
      <Trash2 size={11} />
    </button>
  );
}

// ponytail: extracted so useTwoClickConfirm hook works per-row inside .map()
function FeatChipDeleteButton({ featName, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(onDelete);

  return (
    <button
      type="button"
      aria-label={armed ? `Click again to delete ${featName}` : `Delete ${featName}`}
      title={armed ? `Click again to delete ${featName}` : `Delete ${featName}`}
      onClick={(e) => {
        e.stopPropagation();
        handleClick();
      }}
      className={`ml-1.5 p-0.5 rounded transition-all cursor-pointer ${
        armed
          ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
          : 'text-slate-600 hover:text-red-400'
      }`}
    >
      <Trash2 size={11} />
    </button>
  );
}

function FeatForm({
  formRef,
  editingFeatId,
  name,
  setName,
  nameError,
  setNameError,
  color,
  setColor,
  isColorMenuOpen,
  setIsColorMenuOpen,
  colorDropdownRef,
  note,
  setNote,
  statChoice = 'none',
  setStatChoice,
  statOptions = [],
  trackResource,
  setTrackResource,
  resourceMax,
  setResourceMax,
  resourceReset,
  setResourceReset,
  suggestions = [],
  onSelectSuggestion,
  onSubmit,
  onCancel,
  onDelete,
}) {
  const editBucket = getLineBucket(note);

  return (
    <form
      ref={formRef}
      noValidate
      data-testid={editingFeatId ? 'feat-edit-form' : 'feat-add-form'}
      onSubmit={onSubmit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'submit') {
          e.preventDefault();
          e.target.blur();
        }
      }}
      className="p-2.5 rounded-lg bg-dnd-card space-y-2 text-xs shadow-sm ring-1 ring-dnd-gold/30 animate-fadeIn"
    >
      <div className="flex items-center justify-between">
        <span className="font-bold text-dnd-gold text-[11px]">
          {editingFeatId ? 'Edit Feat' : 'Add New Feat'}
        </span>
        <div className="flex items-center space-x-1.5 shrink-0">
          {editingFeatId && onDelete && (
            <ResourceViewerDeleteButton resourceName={name} onDelete={onDelete} />
          )}
          <button
            type="button"
            aria-label="Close"
            onClick={onCancel}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-0.5">
            <label
              htmlFor={editingFeatId ? `feat-name-${editingFeatId}` : 'feat-name'}
              className="block text-[10px] text-slate-400"
            >
              Feat Name
            </label>
            {nameError && (
              <span className="text-[9px] text-red-400 font-semibold">Name required</span>
            )}
          </div>
          <SuggestionInput
            id={editingFeatId ? `feat-name-${editingFeatId}` : 'feat-name'}
            aria-label="Feat Name"
            placeholder="e.g. War Caster, Alert, Fey Touched"
            value={name}
            suggestions={suggestions}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(false);
            }}
            onSelectSuggestion={onSelectSuggestion}
            className={`w-full px-2 py-1 rounded bg-dnd-panel text-slate-200 focus:outline-none text-xs ${
              nameError ? 'ring-1 ring-red-500/70' : 'focus:ring-1 focus:ring-white/20'
            }`}
          />
        </div>

        <div className="w-24 shrink-0">
          <label
            htmlFor={editingFeatId ? `feat-asi-${editingFeatId}` : 'feat-asi'}
            className="block text-[10px] text-slate-400 mb-0.5"
          >
            ASI
          </label>
          <select
            id={editingFeatId ? `feat-asi-${editingFeatId}` : 'feat-asi'}
            aria-label="ASI"
            value={statChoice}
            onChange={(e) => setStatChoice?.(e.target.value)}
            className="w-full px-1.5 py-1 rounded bg-dnd-panel text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px]"
          >
            {statOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <ColorDropdown
          colors={RESOURCE_COLORS}
          color={color}
          setColor={setColor}
          isOpen={isColorMenuOpen}
          setIsOpen={setIsColorMenuOpen}
          dropdownRef={colorDropdownRef}
        />
      </div>

      <div>
        <label
          htmlFor={editingFeatId ? `feat-note-${editingFeatId}` : 'feat-note'}
          className="block text-[10px] text-slate-400 mb-0.5"
        >
          Description / Notes
        </label>
        <SteppedTextarea
          id={editingFeatId ? `feat-note-${editingFeatId}` : 'feat-note'}
          aria-label="Feat Description"
          bucket={editBucket}
          placeholder="Feat benefits, prerequisites, or notes..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center space-x-2 text-slate-300 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              aria-label="Track Resource"
              checked={trackResource}
              onChange={(e) => setTrackResource(e.target.checked)}
              className="rounded bg-dnd-panel text-dnd-gold focus:ring-0"
            />
            <span>Track Resource</span>
          </label>

          {trackResource && (
            <div className="flex items-center space-x-1.5 pl-1">
              <label className="flex items-center space-x-1 text-[10px] text-slate-400">
                <span>Max</span>
                <input
                  type="number"
                  min="1"
                  aria-label="Tracked Resource Max"
                  value={resourceMax}
                  onChange={(e) => setResourceMax(e.target.value)}
                  className="w-12 px-1.5 py-0.5 rounded bg-dnd-panel text-slate-200 text-xs text-center focus:outline-none focus:ring-1 focus:ring-white/20"
                />
              </label>
              <select
                aria-label="Tracked Resource Reset"
                value={resourceReset}
                onChange={(e) => setResourceReset(e.target.value)}
                className="px-1.5 py-0.5 rounded bg-dnd-panel text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20"
              >
                <option value="LR">Long Rest</option>
                <option value="SR">Short Rest</option>
                <option value="Dawn">Dawn</option>
                <option value="Manual">Manual</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2 ml-auto">
          <button
            type="submit"
            className="px-3 py-1 rounded bg-dnd-gold text-slate-950 font-bold hover:bg-dnd-gold-light text-xs"
          >
            {editingFeatId ? 'Update Feat' : 'Save Feat'}
          </button>
        </div>
      </div>
    </form>
  );
}

function FeatDetailViewer({
  viewingFeat,
  linkedResource,
  fallbackNote = '',
  isEditing = false,
  editFormProps,
  isClosing = false,
  onClose,
  onStartEdit,
  onDelete,
}) {
  if (!viewingFeat) return null;

  if (isEditing && editFormProps) {
    return (
      <div
        data-testid="feat-viewer-wrapper"
        className={isClosing ? 'animate-accordion-up' : 'animate-accordion-down'}
      >
        <div className="overflow-hidden p-0.5 pb-2">
          <FeatForm {...editFormProps} />
        </div>
      </div>
    );
  }

  const noteText = viewingFeat.note || viewingFeat.description || fallbackNote || '';
  const lineCount = estimateLinesFromText(noteText);
  const bucket = getLineBucket(lineCount);
  const totalViewerHeight = Math.round(64 + bucket * 19.5);
  const viewerColorCfg = getColorConfig(viewingFeat.color || 'none');
  const statBadge = formatFeatStatBadge(viewingFeat.statModifiers);

  const resetLabel = linkedResource
    ? linkedResource.resetOn === 'LR'
      ? 'Long Rest'
      : linkedResource.resetOn === 'SR'
      ? 'Short Rest'
      : linkedResource.resetOn || 'Manual'
    : '';

  return (
    <div
      data-testid="feat-viewer-wrapper"
      className={isClosing ? 'animate-accordion-up' : 'animate-accordion-down'}
    >
      <div className="overflow-hidden p-0.5 pb-2">
        <div
          data-testid="feat-viewer-card"
          style={{ height: `${totalViewerHeight}px` }}
          className={`p-3 rounded-lg flex flex-col justify-between text-xs shadow-sm ${viewerColorCfg.bg} ${viewerColorCfg.text} transition-[height,background-color] duration-300 ease-in-out overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center space-x-2 min-w-0">
              <Award size={14} className="shrink-0 text-dnd-gold opacity-90" />
              <span className="font-bold text-sm text-slate-100 truncate">
                {viewingFeat.name}
              </span>
              {statBadge && (
                <span
                  data-testid="feat-viewer-stat-badge"
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-dnd-gold/15 text-dnd-gold shrink-0"
                >
                  {statBadge}
                </span>
              )}
              {linkedResource && (
                <>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                    {linkedResource.current ?? 0} / {linkedResource.max ?? 0}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium truncate">
                    Recovers @ {resetLabel}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center space-x-1.5 shrink-0">
              <button
                type="button"
                aria-label={`Edit ${viewingFeat.name}`}
                title={`Edit ${viewingFeat.name}`}
                onClick={(e) => onStartEdit(viewingFeat, e)}
                className="p-1 rounded text-slate-400 hover:text-dnd-gold hover:bg-white/5 transition-colors cursor-pointer"
              >
                <Pencil size={12} />
              </button>

              {onDelete && (
                <ResourceViewerDeleteButton
                  resourceName={viewingFeat.name}
                  onDelete={() => onDelete(viewingFeat.id)}
                />
              )}

              <button
                type="button"
                aria-label={`Close ${viewingFeat.name} details`}
                title="Close details"
                onClick={onClose}
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          </div>

          <div
            data-testid="feat-viewer-notes"
            className={`flex-1 min-h-0 pt-2 mt-2 border-t border-white/5 text-slate-300 text-xs pr-1 ${
              lineCount > 16 ? 'overflow-y-auto custom-scroll' : 'overflow-y-hidden'
            }`}
          >
            {noteText ? (
              <p className="whitespace-pre-wrap leading-relaxed text-slate-300">
                {noteText}
              </p>
            ) : (
              <p className="text-slate-500 italic text-[11px] leading-relaxed">
                No description or notes recorded.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Extracted so useTwoClickConfirm hook works per-row inside .map()
function MasteryChipDeleteButton({ masteryName, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(onDelete);

  return (
    <button
      type="button"
      aria-label={armed ? `Click again to delete ${masteryName}` : `Delete ${masteryName}`}
      title={armed ? `Click again to delete ${masteryName}` : `Delete ${masteryName}`}
      onClick={(e) => {
        e.stopPropagation();
        handleClick();
      }}
      className={`ml-1.5 p-0.5 rounded transition-all cursor-pointer ${
        armed
          ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
          : 'text-slate-600 hover:text-red-400'
      }`}
    >
      <Trash2 size={11} />
    </button>
  );
}

function MasteryForm({
  formRef,
  editingMasteryId,
  savedName,
  preset,
  onSelectPreset,
  name,
  setName,
  nameError,
  setNameError,
  weapons,
  setWeapons,
  color,
  setColor,
  isColorMenuOpen,
  setIsColorMenuOpen,
  colorDropdownRef,
  note,
  setNote,
  onSubmit,
  onCancel,
  onDelete,
}) {
  const editBucket = getLineBucket(note);

  return (
    <form
      ref={formRef}
      noValidate
      data-testid={editingMasteryId ? 'mastery-edit-form' : 'mastery-add-form'}
      onSubmit={onSubmit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'submit') {
          e.preventDefault();
          e.target.blur();
        }
      }}
      className="p-2.5 rounded-lg bg-dnd-card space-y-2 text-xs shadow-sm animate-fadeIn"
    >
      <div className="flex items-center justify-between">
        <span className="font-bold text-dnd-gold text-[11px]">
          {editingMasteryId ? 'Edit Mastery' : 'Add New Mastery'}
        </span>
        <div className="flex items-center space-x-1.5 shrink-0">
          {editingMasteryId && onDelete && (
            <ResourceViewerDeleteButton resourceName={savedName || name} onDelete={onDelete} />
          )}
          <button
            type="button"
            aria-label="Close"
            onClick={onCancel}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2">
        <div className="w-full sm:w-28 shrink-0">
          <label
            htmlFor={editingMasteryId ? `mastery-preset-${editingMasteryId}` : 'mastery-preset'}
            className="block text-[10px] text-slate-400 mb-0.5"
          >
            Mastery Preset
          </label>
          <select
            id={editingMasteryId ? `mastery-preset-${editingMasteryId}` : 'mastery-preset'}
            aria-label="Mastery Preset"
            value={preset}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="w-full px-1.5 py-1 rounded bg-dnd-panel text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px]"
          >
            {STANDARD_WEAPON_MASTERIES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
            <option value="custom">Custom...</option>
          </select>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-0.5">
            <label
              htmlFor={editingMasteryId ? `mastery-name-${editingMasteryId}` : 'mastery-name'}
              className="block text-[10px] text-slate-400"
            >
              Mastery Name
            </label>
            {nameError && (
              <span className="text-[9px] text-red-400 font-semibold">Name Required</span>
            )}
          </div>
          <input
            id={editingMasteryId ? `mastery-name-${editingMasteryId}` : 'mastery-name'}
            aria-label="Mastery Name"
            type="text"
            placeholder="e.g. Nick, Vex, Topple"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(false);
            }}
            className={`w-full px-2 py-1 rounded bg-dnd-panel text-slate-200 focus:outline-none text-xs h-[26px] ${
              nameError ? 'ring-1 ring-red-500/70' : 'focus:ring-1 focus:ring-white/20'
            }`}
          />
        </div>

        <ColorDropdown
          colors={RESOURCE_COLORS}
          color={color}
          setColor={setColor}
          isOpen={isColorMenuOpen}
          setIsOpen={setIsColorMenuOpen}
          dropdownRef={colorDropdownRef}
        />
      </div>

      <div>
        <label
          htmlFor={editingMasteryId ? `mastery-weapons-${editingMasteryId}` : 'mastery-weapons'}
          className="block text-[10px] text-slate-400 mb-0.5"
        >
          Weapons (Optional)
        </label>
        <input
          id={editingMasteryId ? `mastery-weapons-${editingMasteryId}` : 'mastery-weapons'}
          aria-label="Weapons (Optional)"
          type="text"
          placeholder="e.g. Scimitar, Dagger"
          value={weapons}
          onChange={(e) => setWeapons(e.target.value)}
          className="w-full px-2 py-1 rounded bg-dnd-panel text-slate-200 focus:outline-none focus:ring-1 focus:ring-white/20 text-xs h-[26px]"
        />
      </div>

      <div>
        <label
          htmlFor={editingMasteryId ? `mastery-note-${editingMasteryId}` : 'mastery-note'}
          className="block text-[10px] text-slate-400 mb-0.5"
        >
          Description / Notes
        </label>
        <SteppedTextarea
          id={editingMasteryId ? `mastery-note-${editingMasteryId}` : 'mastery-note'}
          aria-label="Mastery Description"
          bucket={editBucket}
          placeholder="Weapon mastery rules or notes..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="flex items-center justify-end pt-1">
        <button
          type="submit"
          className="px-3 py-1 rounded bg-dnd-gold text-slate-950 font-bold hover:bg-dnd-gold-light text-xs cursor-pointer"
        >
          {editingMasteryId ? 'Update Mastery' : 'Save Mastery'}
        </button>
      </div>
    </form>
  );
}

export default function ResourcesCard({
  trackedResources = [],
  featuresNotes = '',
  feats = [],
  weaponMasteries = [],
  isEditing = false,
  isAdding: externalIsAdding,
  onSetIsAdding,
  hideHeaderActions = false,
  onUpdateResources,
  onUpdateNotes,
  onUpdateFeats,
  onUpdateWeaponMasteries,
}) {
  const [internalIsAdding, setInternalIsAdding] = useState(false);
  const isAdding = externalIsAdding !== undefined ? externalIsAdding : internalIsAdding;
  const setIsAdding = onSetIsAdding || setInternalIsAdding;
  const [newResourceName, setNewResourceName] = useState('');
  const [newResourceTracked, setNewResourceTracked] = useState(false);
  const [newResourceMax, setNewResourceMax] = useState('3');
  const [newResourceReset, setNewResourceReset] = useState('LR');
  const [newResourceNote, setNewResourceNote] = useState('');
  const [newResourceColor, setNewResourceColor] = useState('none');
  const [isAddColorMenuOpen, setIsAddColorMenuOpen] = useState(false);
  const addColorDropdownRef = useClickOutside(isAddColorMenuOpen, () => setIsAddColorMenuOpen(false));
  const [nameError, setNameError] = useState(false);

  const [viewingResourceId, setViewingResourceId] = useState(null);
  const [editingResourceId, setEditingResourceId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editTracked, setEditTracked] = useState(true);
  const [editMax, setEditMax] = useState('1');
  const [editReset, setEditReset] = useState('LR');
  const [editNote, setEditNote] = useState('');
  const [editColor, setEditColor] = useState('none');
  const [isEditColorMenuOpen, setIsEditColorMenuOpen] = useState(false);
  const editColorDropdownRef = useClickOutside(isEditColorMenuOpen, () => setIsEditColorMenuOpen(false));
  const [editNameError, setEditNameError] = useState(false);

  const [draggedResId, setDraggedResId] = useState(null);
  const [dragOverResId, setDragOverResId] = useState(null);

  const [isAddingFeat, setIsAddingFeat] = useState(false);
  const [featName, setFeatName] = useState('');
  const [featNote, setFeatNote] = useState('');
  const [featColor, setFeatColor] = useState('none');
  const [featStatChoice, setFeatStatChoice] = useState('none');
  const [featStatOptions, setFeatStatOptions] = useState(() => getFeatStatChoiceConfig('').options);
  const [isFeatColorMenuOpen, setIsFeatColorMenuOpen] = useState(false);
  const featColorDropdownRef = useClickOutside(isFeatColorMenuOpen, () => setIsFeatColorMenuOpen(false));
  const [featNameError, setFeatNameError] = useState(false);
  const [featTrackResource, setFeatTrackResource] = useState(false);
  const [featResourceMax, setFeatResourceMax] = useState('1');
  const [featResourceReset, setFeatResourceReset] = useState('LR');

  const [viewingFeatId, setViewingFeatId] = useState(null);
  const [editingFeatId, setEditingFeatId] = useState(null);
  const [featsCatalogue, setFeatsCatalogue] = useState([]);

  const [isAddingMastery, setIsAddingMastery] = useState(false);
  const [masteryPreset, setMasteryPreset] = useState('custom');
  const [masteryName, setMasteryName] = useState('');
  const [masteryWeapons, setMasteryWeapons] = useState('');
  const [masteryNote, setMasteryNote] = useState('');
  const [masteryColor, setMasteryColor] = useState('none');
  const [isMasteryColorMenuOpen, setIsMasteryColorMenuOpen] = useState(false);
  const masteryColorDropdownRef = useClickOutside(isMasteryColorMenuOpen, () => setIsMasteryColorMenuOpen(false));
  const [masteryNameError, setMasteryNameError] = useState(false);
  const [viewingMasteryId, setViewingMasteryId] = useState(null);
  const [editingMasteryId, setEditingMasteryId] = useState(null);

  const normalizedFeats = useMemo(() => normalizeFeats(feats), [feats]);
  const normalizedMasteries = useMemo(() => normalizeWeaponMasteries(weaponMasteries), [weaponMasteries]);

  useEffect(() => {
    if (isAddingFeat || editingFeatId || viewingFeatId) {
      let active = true;
      loadFeatsCatalogue().then((data) => {
        if (active) setFeatsCatalogue(data);
      });
      return () => {
        active = false;
      };
    }
  }, [isAddingFeat, editingFeatId, viewingFeatId]);

  const featSuggestions = useMemo(
    () => matchFeatSuggestions(featName, featsCatalogue, 8),
    [featName, featsCatalogue]
  );

  const textareaRef = useRef(null);

  const viewingResource = (trackedResources || []).find((r) => r.id === viewingResourceId);
  const viewingFeat = normalizedFeats.find((f) => f.id === viewingFeatId);
  const viewingMastery = normalizedMasteries.find((m) => m.id === viewingMasteryId);

  const isViewingMatch = Boolean(viewingResource || viewingFeat || viewingMastery);
  const { shouldRender: shouldRenderViewer, isClosing: isViewerClosing } = useAccordionMount(
    isViewingMatch,
    200
  );

  const cachedActiveRef = useRef(null);
  if (viewingResource) {
    cachedActiveRef.current = { type: 'resource', data: viewingResource };
  } else if (viewingFeat) {
    cachedActiveRef.current = { type: 'feat', data: viewingFeat };
  } else if (viewingMastery) {
    cachedActiveRef.current = { type: 'mastery', data: viewingMastery };
  }

  const activeViewerItem = isViewingMatch
    ? viewingResource
      ? { type: 'resource', data: viewingResource }
      : viewingFeat
      ? { type: 'feat', data: viewingFeat }
      : { type: 'mastery', data: viewingMastery }
    : cachedActiveRef.current;

  const resourceToDisplay = activeViewerItem?.type === 'resource' ? activeViewerItem.data : null;

  const addBucket = getLineBucket(newResourceNote);

  const addFormRef = useAutoScrollOnExpand(Boolean(isAdding && !editingResourceId));
  const editFormRef = useAutoScrollOnExpand(Boolean(editingResourceId));
  const addFeatFormRef = useAutoScrollOnExpand(Boolean(isAddingFeat && !editingFeatId));
  const editFeatFormRef = useAutoScrollOnExpand(Boolean(editingFeatId));
  const addMasteryFormRef = useAutoScrollOnExpand(Boolean(isAddingMastery && !editingMasteryId));
  const editMasteryFormRef = useAutoScrollOnExpand(Boolean(editingMasteryId));
  const viewerRef = useAutoScrollOnExpand(Boolean(shouldRenderViewer && activeViewerItem));

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.value) {
      el.style.height = `${Math.min(el.scrollHeight, 215)}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [featuresNotes]);

  const findLinkedResource = (feat) => {
    if (!feat) return null;
    return (trackedResources || []).find(
      (r) =>
        r.linkedFeatId === feat.id ||
        (!r.linkedFeatId && r.name?.toLowerCase() === feat.name?.toLowerCase())
    );
  };

  const findLinkedFeat = (res) => {
    if (!res) return null;
    return normalizedFeats.find(
      (f) =>
        res.linkedFeatId === f.id ||
        (!res.linkedFeatId && res.name?.toLowerCase() === f.name?.toLowerCase())
    );
  };

  const resetFeatForm = () => {
    setFeatName('');
    setFeatNote('');
    setFeatColor('none');
    setFeatStatChoice('none');
    setFeatStatOptions(getFeatStatChoiceConfig('').options);
    setIsFeatColorMenuOpen(false);
    setFeatNameError(false);
    setFeatTrackResource(false);
    setFeatResourceMax('1');
    setFeatResourceReset('LR');
    setIsAddingFeat(false);
    setEditingFeatId(null);
  };

  const handleSelectFeatSuggestion = (suggestion) => {
    if (!suggestion) return;
    setFeatName(suggestion.name);
    setFeatNameError(false);
    if (suggestion.description !== undefined) {
      setFeatNote(suggestion.description);
    }
    const statCfg = getFeatStatChoiceConfig(suggestion);
    setFeatStatOptions(statCfg.options);
    setFeatStatChoice(statCfg.defaultChoice);

    if (suggestion.trackedResource) {
      setFeatTrackResource(true);
      setFeatResourceMax(String(suggestion.trackedResource.max || 1));
      setFeatResourceReset(suggestion.trackedResource.resetOn || 'LR');
    } else {
      setFeatTrackResource(false);
    }
  };

  const handleSaveFeat = (e) => {
    e.preventDefault();
    const trimmed = featName.trim();
    if (!trimmed) {
      setFeatNameError(true);
      return;
    }

    const statMods = statChoiceToModifiers(featStatChoice);

    if (editingFeatId) {
      const updatedFeats = normalizedFeats.map((f) => {
        if (f.id !== editingFeatId) return f;
        const nextFeat = {
          ...f,
          name: trimmed,
          note: featNote.trim(),
          color: featColor || 'none',
        };
        if (statMods) {
          nextFeat.statModifiers = statMods;
        } else {
          delete nextFeat.statModifiers;
        }
        return nextFeat;
      });
      onUpdateFeats?.(updatedFeats);

      const targetFeat = normalizedFeats.find((f) => f.id === editingFeatId);
      const existingLinked = findLinkedResource(targetFeat);

      if (featTrackResource) {
        const maxVal = Math.max(1, Number(featResourceMax) || 1);
        if (existingLinked) {
          const updatedResources = (trackedResources || []).map((r) =>
            r.id === existingLinked.id
              ? {
                  ...r,
                  linkedFeatId: editingFeatId,
                  name: trimmed,
                  tracked: true,
                  max: maxVal,
                  current: Math.min(r.current ?? maxVal, maxVal),
                  resetOn: featResourceReset,
                  note: featNote.trim(),
                  color: featColor || 'none',
                }
              : r
          );
          onUpdateResources?.(updatedResources);
        } else {
          const newRes = {
            id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            linkedFeatId: editingFeatId,
            name: trimmed,
            tracked: true,
            max: maxVal,
            current: maxVal,
            resetOn: featResourceReset,
            note: featNote.trim(),
            color: featColor || 'none',
          };
          onUpdateResources?.([...(trackedResources || []), newRes]);
        }
      } else if (existingLinked) {
        const filteredResources = (trackedResources || []).filter((r) => r.id !== existingLinked.id);
        onUpdateResources?.(filteredResources);
      }

      setEditingFeatId(null);
      setIsFeatColorMenuOpen(false);
      return;
    }

    const newFeatObj = {
      id: `feat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      note: featNote.trim(),
      color: featColor || 'none',
      ...(statMods ? { statModifiers: statMods } : {}),
    };

    onUpdateFeats?.([...normalizedFeats, newFeatObj]);

    if (featTrackResource) {
      const maxVal = Math.max(1, Number(featResourceMax) || 1);
      const newRes = {
        id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        linkedFeatId: newFeatObj.id,
        name: trimmed,
        tracked: true,
        max: maxVal,
        current: maxVal,
        resetOn: featResourceReset,
        note: featNote.trim(),
        color: featColor || 'none',
      };
      onUpdateResources?.([...(trackedResources || []), newRes]);
    }

    resetFeatForm();
  };

  const handleDeleteFeat = (featId) => {
    const targetFeat = normalizedFeats.find((f) => f.id === featId);
    if (viewingFeatId === featId) {
      setViewingFeatId(null);
      setEditingFeatId(null);
    }
    const filteredFeats = normalizedFeats.filter((f) => f.id !== featId);
    onUpdateFeats?.(filteredFeats);

    if (targetFeat) {
      const linked = (trackedResources || []).find((r) => r.linkedFeatId === targetFeat.id);
      if (linked) {
        if (viewingResourceId === linked.id) {
          setViewingResourceId(null);
          setEditingResourceId(null);
        }
        onUpdateResources?.((trackedResources || []).filter((r) => r.id !== linked.id));
      }
    }
  };

  const handleToggleFeatView = (featId) => {
    const feat = normalizedFeats.find((f) => f.id === featId);
    const linked = findLinkedResource(feat);
    setViewingMasteryId(null);
    setEditingMasteryId(null);
    if (linked && isResourceTracked(linked)) {
      setViewingFeatId(null);
      setEditingFeatId(null);
      setViewingResourceId((prev) => (prev === linked.id ? null : linked.id));
      setEditingResourceId(null);
      setEditNameError(false);
    } else {
      setViewingResourceId(null);
      setEditingResourceId(null);
      setViewingFeatId((prev) => (prev === featId ? null : featId));
      setEditingFeatId(null);
      setFeatNameError(false);
    }
  };

  const handleStartFeatEdit = (feat, e) => {
    e?.stopPropagation?.();
    const linked = findLinkedResource(feat);
    const catalogueMatch = featsCatalogue.find(
      (c) => c.name.toLowerCase() === feat.name.toLowerCase()
    );
    const statCfg = getFeatStatChoiceConfig(catalogueMatch || feat);
    setIsAddingFeat(false);
    setEditingFeatId(feat.id);
    setViewingFeatId(null);
    setViewingMasteryId(null);
    setEditingMasteryId(null);
    setViewingResourceId(null);
    setEditingResourceId(null);
    setFeatName(feat.name || '');
    setFeatNote(feat.note || feat.description || catalogueMatch?.description || '');
    setFeatColor(feat.color || 'none');
    setFeatStatOptions(statCfg.options);
    setFeatStatChoice(modifiersToStatChoice(feat.statModifiers));
    setIsFeatColorMenuOpen(false);
    setFeatNameError(false);
    if (linked && isResourceTracked(linked)) {
      setFeatTrackResource(true);
      setFeatResourceMax(String(linked.max ?? 1));
      setFeatResourceReset(linked.resetOn || 'LR');
    } else {
      setFeatTrackResource(false);
      setFeatResourceMax('1');
      setFeatResourceReset('LR');
    }
  };

  const resetMasteryForm = () => {
    setMasteryPreset('custom');
    setMasteryName('');
    setMasteryWeapons('');
    setMasteryNote('');
    setMasteryColor('none');
    setIsMasteryColorMenuOpen(false);
    setMasteryNameError(false);
    setIsAddingMastery(false);
    setEditingMasteryId(null);
  };

  const handleSelectMasteryPreset = (presetValue) => {
    setMasteryPreset(presetValue);
    if (presetValue === 'custom') return;
    const standard = findStandardMastery(presetValue);
    if (standard) {
      setMasteryName(standard.name);
      setMasteryNote(standard.description);
      setMasteryNameError(false);
    }
  };

  const handleSaveMastery = (e) => {
    e.preventDefault();
    const trimmed = masteryName.trim();
    if (!trimmed) {
      setMasteryNameError(true);
      return;
    }

    if (editingMasteryId) {
      const updatedMasteries = normalizedMasteries.map((m) =>
        m.id === editingMasteryId
          ? {
              ...m,
              name: trimmed,
              weapons: masteryWeapons.trim(),
              note: masteryNote.trim(),
              color: masteryColor || 'none',
            }
          : m
      );
      onUpdateWeaponMasteries?.(updatedMasteries);
      resetMasteryForm();
      return;
    }

    const newMasteryObj = {
      id: `wm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      weapons: masteryWeapons.trim(),
      note: masteryNote.trim(),
      color: masteryColor || 'none',
    };
    onUpdateWeaponMasteries?.([...normalizedMasteries, newMasteryObj]);
    resetMasteryForm();
  };

  const handleDeleteMastery = (masteryId) => {
    if (viewingMasteryId === masteryId) {
      setViewingMasteryId(null);
      setEditingMasteryId(null);
    } else if (editingMasteryId === masteryId) {
      resetMasteryForm();
    }
    const filtered = normalizedMasteries.filter((m) => m.id !== masteryId);
    onUpdateWeaponMasteries?.(filtered);
  };

  const handleToggleMasteryView = (masteryId) => {
    setViewingResourceId(null);
    setEditingResourceId(null);
    setViewingFeatId(null);
    setEditingFeatId(null);
    setViewingMasteryId((prev) => (prev === masteryId ? null : masteryId));
    setEditingMasteryId(null);
    setMasteryNameError(false);
  };

  const handleStartMasteryEdit = (mastery, e) => {
    e?.stopPropagation?.();
    const standard = findStandardMastery(mastery.name);
    setIsAddingMastery(false);
    setEditingMasteryId(mastery.id);
    setViewingMasteryId(null);
    setViewingFeatId(null);
    setEditingFeatId(null);
    setViewingResourceId(null);
    setEditingResourceId(null);
    setMasteryPreset(standard ? standard.id : 'custom');
    setMasteryName(mastery.name || '');
    setMasteryWeapons(mastery.weapons || '');
    setMasteryNote(mastery.note || standard?.description || '');
    setMasteryColor(mastery.color || 'none');
    setIsMasteryColorMenuOpen(false);
    setMasteryNameError(false);
  };

  const handleStep = (id, delta) => {
    const updated = (trackedResources || []).map((res) => {
      if (res.id !== id) return res;
      const next = Math.max(0, Math.min(res.max ?? 999, (res.current ?? 0) + delta));
      return { ...res, current: next };
    });
    onUpdateResources?.(updated);
  };

  const handleResetAll = () => {
    const updated = (trackedResources || []).map((res) =>
      isResourceTracked(res) ? { ...res, current: res.max ?? 0 } : res
    );
    onUpdateResources?.(updated);
  };

  const handleSaveResource = (e) => {
    e.preventDefault();
    if (!newResourceName.trim()) {
      setNameError(true);
      return;
    }

    const baseRes = {
      id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: newResourceName.trim(),
      note: newResourceNote.trim(),
      color: newResourceColor || 'none',
    };

    const maxVal = Math.max(1, Number(newResourceMax) || 1);
    const newRes = newResourceTracked
      ? {
          ...baseRes,
          tracked: true,
          max: maxVal,
          current: maxVal,
          resetOn: newResourceReset,
        }
      : {
          ...baseRes,
          tracked: false,
        };

    onUpdateResources?.([...(trackedResources || []), newRes]);
    setNewResourceName('');
    setNewResourceTracked(false);
    setNewResourceMax('3');
    setNewResourceReset('LR');
    setNewResourceNote('');
    setNewResourceColor('none');
    setIsAddColorMenuOpen(false);
    setNameError(false);
    setIsAdding(false);
  };

  const handleDeleteResource = (id) => {
    if (viewingResourceId === id) {
      setViewingResourceId(null);
      setEditingResourceId(null);
    }
    const target = (trackedResources || []).find((r) => r.id === id);
    const filtered = (trackedResources || []).filter((r) => r.id !== id);
    onUpdateResources?.(filtered);
    if (target?.linkedFeatId && onUpdateFeats) {
      const updatedFeats = normalizedFeats.filter((f) => f.id !== target.linkedFeatId);
      if (updatedFeats.length !== normalizedFeats.length) {
        onUpdateFeats(updatedFeats);
      }
    }
  };

  const handleToggleView = (id) => {
    if (draggedResId) return;
    setViewingFeatId(null);
    setEditingFeatId(null);
    setViewingMasteryId(null);
    setEditingMasteryId(null);
    setViewingResourceId((prev) => (prev === id ? null : id));
    setEditingResourceId(null);
    setEditNameError(false);
  };

  const handleStartEdit = (resource, e) => {
    e?.stopPropagation?.();
    setEditName(resource.name || '');
    setEditTracked(isResourceTracked(resource));
    setEditMax(String(resource.max ?? 1));
    setEditReset(resource.resetOn || 'LR');
    setEditNote(resource.note || resource.description || '');
    setEditColor(resource.color || 'none');
    setIsEditColorMenuOpen(false);
    setEditNameError(false);
    setEditingResourceId(resource.id);
  };

  const handleCancelEdit = () => {
    setEditingResourceId(null);
    setIsEditColorMenuOpen(false);
    setEditNameError(false);
  };

  const handleSaveEditedResource = (e) => {
    e?.preventDefault?.();
    if (!editName.trim()) {
      setEditNameError(true);
      return;
    }

    const maxVal = Math.max(1, Number(editMax) || 1);
    const targetRes = (trackedResources || []).find((r) => r.id === editingResourceId);
    const updated = (trackedResources || []).map((res) => {
      if (res.id !== editingResourceId) return res;
      if (!editTracked) {
        const { max: _max, current: _current, resetOn: _resetOn, ...rest } = res;
        return {
          ...rest,
          name: editName.trim(),
          tracked: false,
          note: editNote.trim(),
          color: editColor || 'none',
        };
      }
      return {
        ...res,
        name: editName.trim(),
        tracked: true,
        max: maxVal,
        current: Math.min(res.current ?? maxVal, maxVal),
        resetOn: editReset,
        note: editNote.trim(),
        color: editColor || 'none',
      };
    });

    onUpdateResources?.(updated);

    if (targetRes?.linkedFeatId) {
      const hasLinkedFeat = normalizedFeats.some((f) => f.id === targetRes.linkedFeatId);
      if (hasLinkedFeat) {
        const updatedFeats = normalizedFeats.map((f) =>
          f.id === targetRes.linkedFeatId
            ? {
                ...f,
                name: editName.trim(),
                note: editNote.trim(),
                color: editColor || 'none',
              }
            : f
        );
        onUpdateFeats?.(updatedFeats);
      }
    }

    setEditingResourceId(null);
    setIsEditColorMenuOpen(false);
  };

  const featFormProps = {
    editingFeatId,
    name: featName,
    setName: setFeatName,
    nameError: featNameError,
    setNameError: setFeatNameError,
    color: featColor,
    setColor: setFeatColor,
    isColorMenuOpen: isFeatColorMenuOpen,
    setIsColorMenuOpen: setIsFeatColorMenuOpen,
    colorDropdownRef: featColorDropdownRef,
    note: featNote,
    setNote: setFeatNote,
    statChoice: featStatChoice,
    setStatChoice: setFeatStatChoice,
    statOptions: featStatOptions,
    trackResource: featTrackResource,
    setTrackResource: setFeatTrackResource,
    resourceMax: featResourceMax,
    setResourceMax: setFeatResourceMax,
    resourceReset: featResourceReset,
    setResourceReset: setFeatResourceReset,
    suggestions: featSuggestions,
    onSelectSuggestion: handleSelectFeatSuggestion,
    onSubmit: handleSaveFeat,
    onCancel: resetFeatForm,
    onDelete: editingFeatId ? () => handleDeleteFeat(editingFeatId) : undefined,
  };

  const editingMastery = editingMasteryId
    ? normalizedMasteries.find((m) => m.id === editingMasteryId)
    : null;

  const masteryFormProps = {
    editingMasteryId,
    savedName: editingMastery?.name || '',
    preset: masteryPreset,
    onSelectPreset: handleSelectMasteryPreset,
    name: masteryName,
    setName: setMasteryName,
    nameError: masteryNameError,
    setNameError: setMasteryNameError,
    weapons: masteryWeapons,
    setWeapons: setMasteryWeapons,
    color: masteryColor,
    setColor: setMasteryColor,
    isColorMenuOpen: isMasteryColorMenuOpen,
    setIsColorMenuOpen: setIsMasteryColorMenuOpen,
    colorDropdownRef: masteryColorDropdownRef,
    note: masteryNote,
    setNote: setMasteryNote,
    onSubmit: handleSaveMastery,
    onCancel: resetMasteryForm,
    onDelete: editingMasteryId ? () => handleDeleteMastery(editingMasteryId) : undefined,
  };

  const editFormProps = resourceToDisplay
    ? {
        formRef: editFormRef,
        resource: resourceToDisplay,
        editName,
        setEditName,
        editTracked,
        setEditTracked,
        editMax,
        setEditMax,
        editReset,
        setEditReset,
        editColor,
        setEditColor,
        isColorMenuOpen: isEditColorMenuOpen,
        setIsColorMenuOpen: setIsEditColorMenuOpen,
        colorDropdownRef: editColorDropdownRef,
        editNote,
        setEditNote,
        editNameError,
        setEditNameError,
        onCancel: handleCancelEdit,
        onSave: handleSaveEditedResource,
        onDelete: handleDeleteResource,
      }
    : null;

  const handleDragStart = (e, id) => {
    if (!isEditing) return;
    setDraggedResId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDragOver = (e, id) => {
    if (!isEditing || !draggedResId || draggedResId === id) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverResId !== id) {
      setDragOverResId(id);
    }
  };

  const handleDragLeave = (_e, id) => {
    if (dragOverResId === id) {
      setDragOverResId(null);
    }
  };

  const handleDrop = (e, targetId) => {
    e.preventDefault();
    if (!isEditing || !draggedResId || draggedResId === targetId) {
      setDraggedResId(null);
      setDragOverResId(null);
      return;
    }

    const currentList = [...(trackedResources || [])];
    const fromIndex = currentList.findIndex((r) => r.id === draggedResId);
    const toIndex = currentList.findIndex((r) => r.id === targetId);

    if (fromIndex !== -1 && toIndex !== -1) {
      const [moved] = currentList.splice(fromIndex, 1);
      currentList.splice(toIndex, 0, moved);
      onUpdateResources?.(currentList);
    }

    setDraggedResId(null);
    setDragOverResId(null);
  };

  const handleDragEnd = () => {
    setDraggedResId(null);
    setDragOverResId(null);
  };

  return (
    <div className="space-y-2.5">
      {/* 1. Unified Detail Viewer */}
      {shouldRenderViewer && activeViewerItem && (
        <ResourceDetailViewer
          viewerRef={viewerRef}
          viewingResource={activeViewerItem.type === 'resource' ? activeViewerItem.data : null}
          viewingFeat={activeViewerItem.type === 'feat' ? activeViewerItem.data : null}
          viewingMastery={activeViewerItem.type === 'mastery' ? activeViewerItem.data : null}
          linkedFeat={activeViewerItem.type === 'resource' ? findLinkedFeat(activeViewerItem.data) : null}
          fallbackNote={
            activeViewerItem.type === 'mastery'
              ? findStandardMastery(activeViewerItem.data.name)?.description || ''
              : featsCatalogue.find(
                  (c) => c.name.toLowerCase() === activeViewerItem.data.name?.toLowerCase()
                )?.description || ''
          }
          isEditing={editingResourceId === activeViewerItem.data.id}
          editFormProps={editFormProps}
          isClosing={isViewerClosing}
          onClose={() => {
            setViewingResourceId(null);
            setViewingFeatId(null);
            setViewingMasteryId(null);
            setEditingResourceId(null);
            if (editingFeatId) resetFeatForm();
            if (editingMasteryId) resetMasteryForm();
          }}
          onStartEdit={handleStartEdit}
          onStartFeatEdit={handleStartFeatEdit}
          onStartMasteryEdit={handleStartMasteryEdit}
          onDelete={handleDeleteResource}
          onDeleteFeat={handleDeleteFeat}
          onDeleteMastery={handleDeleteMastery}
        />
      )}

      {/* 2. Feats Subdivision */}
      <div data-testid="feats-subdivision" className={`${(shouldRenderViewer && activeViewerItem) ? 'pt-1.5 border-t border-white/5 ' : ''}space-y-1`}>
        <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
          <span className="flex items-center gap-1">
            <Award size={10} className="text-amber-400" /> Feats:
          </span>
          <button
            type="button"
            onClick={() => {
              if (isAddingFeat && !editingFeatId) {
                resetFeatForm();
              } else {
                setEditingFeatId(null);
                setFeatName('');
                setFeatNote('');
                setFeatColor('none');
                setFeatStatChoice('none');
                setFeatStatOptions(getFeatStatChoiceConfig('').options);
                setFeatNameError(false);
                setFeatTrackResource(false);
                setFeatResourceMax('1');
                setFeatResourceReset('LR');
                setIsAddingFeat(true);
              }
            }}
            className="text-dnd-gold hover:text-dnd-gold-light cursor-pointer"
          >
            + Add
          </button>
        </div>

        {/* Add / Edit Feat Form */}
        {(isAddingFeat || editingFeatId) && (
          <FeatForm
            {...featFormProps}
            formRef={editingFeatId ? editFeatFormRef : addFeatFormRef}
          />
        )}

        {normalizedFeats.length === 0 && !isAddingFeat && !editingFeatId && (
          <div className="min-h-[20px] flex items-center">
            <span className="text-[10px] text-slate-500 italic">None recorded</span>
          </div>
        )}

        {normalizedFeats.length > 0 && (
          <div data-testid="feats-chips-container" className="flex flex-wrap items-center gap-1 min-h-[20px]">
            {normalizedFeats.map((feat) => {
              const linkedRes = findLinkedResource(feat);
              const isViewing =
                (linkedRes && viewingResourceId === linkedRes.id) ||
                viewingFeatId === feat.id;
              const colorCfg = getColorConfig(feat.color || 'none');
              const statBadge = formatFeatStatBadge(feat.statModifiers);

              return (
                <div
                  key={feat.id}
                  data-testid={`feat-chip-${feat.id}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`View ${feat.name} details`}
                  aria-expanded={isViewing}
                  onClick={() => handleToggleFeatView(feat.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleFeatView(feat.id);
                    }
                  }}
                  className={`group inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[11px] select-none transition-colors shadow-sm cursor-pointer ${
                    isViewing
                      ? 'ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)] bg-dnd-card/90 text-white'
                      : 'bg-dnd-card hover:bg-dnd-hover text-slate-300'
                  }`}
                >
                  <span
                    className={`font-medium truncate max-w-[140px] sm:max-w-[180px] ${
                      isViewing ? 'text-white' : 'text-slate-200'
                    }`}
                  >
                    {feat.name}
                  </span>
                  {linkedRes && (
                    <Link2
                      size={9}
                      data-testid="feat-linked-icon"
                      title={`Linked with Tracked Resource: ${linkedRes.name}`}
                      className="shrink-0 text-slate-400/70"
                    />
                  )}
                  {statBadge && (
                    <span
                      data-testid="feat-stat-badge"
                      title={`Modifies Ability Score (${statBadge})`}
                      className="text-[9px] font-bold px-1 py-0.2 rounded bg-dnd-gold/15 text-dnd-gold shrink-0"
                    >
                      {statBadge}
                    </span>
                  )}
                  {isEditing && (
                    <span className="shrink-0">
                      <FeatChipDeleteButton
                        featName={feat.name}
                        onDelete={() => handleDeleteFeat(feat.id)}
                      />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Weapon Masteries Subdivision */}
      <div data-testid="weapon-masteries-subdivision" className="pt-1.5 border-t border-white/5 space-y-1">
        <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
          <span className="flex items-center gap-1">
            <Swords size={10} className="text-amber-400" /> Weapon Masteries:
          </span>
          <button
            type="button"
            onClick={() => {
              if (isAddingMastery && !editingMasteryId) {
                resetMasteryForm();
              } else {
                setEditingMasteryId(null);
                setMasteryPreset('custom');
                setMasteryName('');
                setMasteryWeapons('');
                setMasteryNote('');
                setMasteryColor('none');
                setIsMasteryColorMenuOpen(false);
                setMasteryNameError(false);
                setIsAddingMastery(true);
              }
            }}
            className="text-dnd-gold hover:text-dnd-gold-light cursor-pointer"
          >
            + Add
          </button>
        </div>

        {/* Add / Edit Mastery Form */}
        {(isAddingMastery || editingMasteryId) && (
          <MasteryForm
            {...masteryFormProps}
            formRef={editingMasteryId ? editMasteryFormRef : addMasteryFormRef}
          />
        )}

        {normalizedMasteries.length === 0 && !isAddingMastery && !editingMasteryId && (
          <div className="min-h-[20px] flex items-center">
            <span className="text-[10px] text-slate-500 italic">None recorded</span>
          </div>
        )}

        {normalizedMasteries.length > 0 && (
          <div data-testid="weapon-masteries-chips-container" className="flex flex-wrap items-center gap-1 min-h-[20px]">
            {normalizedMasteries.map((mastery) => {
              const isViewing = viewingMasteryId === mastery.id;

              return (
                <div
                  key={mastery.id}
                  data-testid={`mastery-chip-${mastery.id}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`View ${mastery.name} details`}
                  aria-expanded={isViewing}
                  onClick={() => handleToggleMasteryView(mastery.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleMasteryView(mastery.id);
                    }
                  }}
                  className={`group inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[11px] select-none transition-colors shadow-sm cursor-pointer ${
                    isViewing
                      ? 'ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)] bg-dnd-card/90 text-white'
                      : 'bg-dnd-card hover:bg-dnd-hover text-slate-300'
                  }`}
                >
                  <span
                    className={`font-medium truncate max-w-[140px] sm:max-w-[180px] ${
                      isViewing ? 'text-white' : 'text-slate-200'
                    }`}
                  >
                    {mastery.name}
                  </span>
                  {mastery.weapons && (
                    <span
                      data-testid="mastery-weapons-badge"
                      className="text-[10px] text-slate-400 px-1 rounded bg-dnd-panel/70 truncate max-w-[120px]"
                    >
                      {mastery.weapons}
                    </span>
                  )}
                  {isEditing && (
                    <span className="shrink-0">
                      <MasteryChipDeleteButton
                        masteryName={mastery.name}
                        onDelete={() => handleDeleteMastery(mastery.id)}
                      />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Features Subdivision */}
      <div data-testid="tracked-resources-subdivision" className="pt-1.5 border-t border-white/5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
          <span className="flex items-center gap-1">
            <AirplaneHelix45degIcon size={10} className="text-amber-400" /> Features:
          </span>
          <div className="flex items-center space-x-2">
            {(trackedResources || []).some(isResourceTracked) && (
              <button
                type="button"
                onClick={handleResetAll}
                aria-label="Reset all resources"
                title="Reset all resources to max"
                className="text-slate-400 hover:text-slate-200 flex items-center space-x-0.5 cursor-pointer"
              >
                <RotateCcw size={10} />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!isAdding) {
                  setNewResourceTracked(false);
                  setNameError(false);
                }
                setIsAdding(!isAdding);
              }}
              className="text-dnd-gold hover:text-dnd-gold-light cursor-pointer"
            >
              + Add
            </button>
          </div>
        </div>

        {/* Add feature inline drawer */}
        {isAdding && (
        <form
          ref={addFormRef}
          noValidate
          onSubmit={handleSaveResource}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'submit') {
              e.preventDefault();
              e.target.blur();
            }
          }}
          className="p-2.5 rounded-lg bg-dnd-card space-y-2 text-xs shadow-sm ring-1 ring-dnd-gold/30"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-dnd-gold text-[11px]">New Feature</span>
            <button
              type="button"
              onClick={() => {
                setNameError(false);
                setNewResourceTracked(false);
                setNewResourceNote('');
                setNewResourceColor('none');
                setIsAddColorMenuOpen(false);
                setIsAdding(false);
              }}
              className="text-slate-400 hover:text-white"
            >
              <X size={13} />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-0.5">
                <label htmlFor="res-name" className="block text-[10px] text-slate-400">
                  Feature Name
                </label>
                {nameError && (
                  <span className="text-[9px] text-red-400 font-semibold">Name required</span>
                )}
              </div>
              <input
                id="res-name"
                aria-label="Feature Name"
                type="text"
                placeholder="e.g. Second Wind, Sneak Attack"
                value={newResourceName}
                onChange={(e) => {
                  setNewResourceName(e.target.value);
                  if (nameError) setNameError(false);
                }}
                className={`w-full px-2 py-1 rounded bg-dnd-panel/70 text-slate-200 text-xs focus:outline-none transition-colors h-[26px] ${
                  nameError
                    ? 'border border-red-500/60 ring-1 ring-red-500/40'
                    : 'focus:ring-1 focus:ring-white/20'
                }`}
              />
            </div>
            <div className="flex items-end gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                aria-pressed={Boolean(newResourceTracked)}
                onClick={() => setNewResourceTracked((prev) => !prev)}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer h-[26px] whitespace-nowrap ${
                  newResourceTracked
                    ? 'bg-dnd-gold/15 text-dnd-gold'
                    : 'bg-dnd-panel/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                Track Uses
              </button>

              {newResourceTracked && (
                <>
                  <div className="w-16">
                    <label htmlFor="res-max" className="block text-[10px] text-slate-400 mb-0.5 text-center">
                      Max Uses
                    </label>
                    <input
                      id="res-max"
                      aria-label="Max Uses"
                      type="number"
                      min="1"
                      value={newResourceMax}
                      onChange={(e) => setNewResourceMax(e.target.value)}
                      className="w-full px-2 py-1 rounded bg-dnd-panel/70 text-slate-200 text-xs text-center focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px]"
                    />
                  </div>
                  <div className="w-28">
                    <label htmlFor="res-reset" className="block text-[10px] text-slate-400 mb-0.5">
                      Reset Timing
                    </label>
                    <select
                      id="res-reset"
                      aria-label="Reset Timing"
                      value={newResourceReset}
                      onChange={(e) => setNewResourceReset(e.target.value)}
                      className="w-full px-2 py-1 rounded bg-dnd-panel/70 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px]"
                    >
                      <option value="LR">Long Rest</option>
                      <option value="SR">Short Rest</option>
                      <option value="Dawn">Dawn</option>
                      <option value="Manual">Manual</option>
                    </select>
                  </div>
                </>
              )}

              <ColorDropdown
                colors={RESOURCE_COLORS}
                color={newResourceColor}
                setColor={setNewResourceColor}
                isOpen={isAddColorMenuOpen}
                setIsOpen={setIsAddColorMenuOpen}
                dropdownRef={addColorDropdownRef}
              />
            </div>
          </div>
          <div>
            <label htmlFor="res-note" className="block text-[10px] text-slate-400 mb-0.5">
              Description / Notes
            </label>
            <SteppedTextarea
              id="res-note"
              aria-label="Feature Description"
              bucket={addBucket}
              placeholder="Feature rules, description, or notes..."
              value={newResourceNote}
              onChange={(e) => setNewResourceNote(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-end space-x-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setNameError(false);
                setNewResourceTracked(false);
                setNewResourceNote('');
                setNewResourceColor('none');
                setIsAddColorMenuOpen(false);
                setIsAdding(false);
              }}
              className="px-2.5 py-1 rounded bg-dnd-panel/70 text-slate-300 text-xs hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded bg-dnd-gold text-slate-950 font-bold hover:bg-dnd-gold-light text-xs"
            >
              Save Feature
            </button>
          </div>
        </form>
      )}

      {/* Features Grid */}
      {trackedResources && trackedResources.length > 0 && (
        <div className="space-y-1">
          {isEditing && (
            <div className="text-[10px] text-slate-500 italic pb-0.5 select-none">
              Drag items to reorder
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-2 text-xs">
          {trackedResources.map((res) => {
            const isDraggingThis = draggedResId === res.id;
            const isOverThis = dragOverResId === res.id;
            const linkedFeat = findLinkedFeat(res);
            const isViewing =
              viewingResourceId === res.id ||
              (linkedFeat && viewingFeatId === linkedFeat.id);
            const colorCfg = getColorConfig(res.color || 'none');
            const tracked = isResourceTracked(res);

            return (
              <div
                key={res.id}
                role="button"
                tabIndex={0}
                aria-label={`View ${res.name} details`}
                aria-expanded={isViewing}
                onClick={() => handleToggleView(res.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleToggleView(res.id);
                  }
                }}
                data-testid="tracked-resource-item"
                draggable={isEditing}
                onDragStart={(e) => handleDragStart(e, res.id)}
                onDragOver={(e) => handleDragOver(e, res.id)}
                onDragLeave={(e) => handleDragLeave(e, res.id)}
                onDrop={(e) => handleDrop(e, res.id)}
                onDragEnd={handleDragEnd}
                className={`relative overflow-hidden bg-dnd-card p-2 rounded-lg flex items-center justify-between group shadow-sm transition-all duration-150 cursor-pointer ${
                  isEditing ? 'cursor-grab active:cursor-grabbing' : 'hover:bg-dnd-hover/60'
                } ${isDraggingThis ? 'opacity-40 scale-95' : ''} ${
                  isOverThis ? 'ring-1 ring-dnd-gold shadow-md' : ''
                } ${isViewing ? 'ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)] bg-dnd-card/90' : ''}`}
              >
                {/* Ease-out gradient originating from the right side and ending at the 2/3 mark */}
                <div
                  aria-hidden="true"
                  data-testid="resource-right-gradient"
                  style={{
                    background: colorCfg.id === 'none' ? 'none' : colorCfg.glow,
                  }}
                  className="absolute inset-0 pointer-events-none rounded-lg"
                />

                <div className="relative z-10 flex items-center min-w-0 pr-1 flex-1">
                  {isEditing && (
                    <div
                      data-testid="resource-drag-handle"
                      className="text-slate-500 group-hover:text-slate-300 mr-1.5 flex-shrink-0"
                    >
                      <GripVertical size={13} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[11px] font-semibold text-slate-200 truncate">{res.name}</span>
                      {linkedFeat && (
                        <Link2
                          size={10}
                          data-testid="resource-linked-icon"
                          title={`Linked with Feat: ${linkedFeat.name}`}
                          className="shrink-0 text-slate-400/70"
                        />
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {tracked ? (res.resetOn ? `Recovers @ ${res.resetOn}` : '') : 'Passive'}
                    </div>
                  </div>
                </div>
                {tracked ? (
                  <div
                    className="relative z-10 flex items-center space-x-1 text-xs bg-dnd-panel/70 px-1.5 py-0.5 rounded-md flex-shrink-0"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`Decrement ${res.name}`}
                      onClick={() => handleStep(res.id, -1)}
                      className="px-1 font-bold text-dnd-gold hover:text-white"
                    >
                      -
                    </button>
                    <span className="min-w-[34px] text-center tabular-nums">
                      <span className="font-bold text-slate-100">{res.current ?? 0}</span>
                      <span className="font-medium text-slate-400"> / {res.max ?? 0}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Increment ${res.name}`}
                      onClick={() => handleStep(res.id, 1)}
                      className="px-1 font-bold text-dnd-gold hover:text-white"
                    >
                      +
                    </button>
                    {isEditing && (
                      <ResourceChipDeleteButton
                        resourceName={res.name}
                        onDelete={() => handleDeleteResource(res.id)}
                      />
                    )}
                  </div>
                ) : (
                  isEditing && (
                    <div
                      className="relative z-10 flex items-center flex-shrink-0"
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      <ResourceChipDeleteButton
                        resourceName={res.name}
                        onDelete={() => handleDeleteResource(res.id)}
                      />
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
        </div>
      )}

        {(!trackedResources || trackedResources.length === 0) && !isAdding && (
          <div className="min-h-[20px] flex items-center">
            <span className="text-[11px] text-slate-500 italic">No features recorded.</span>
          </div>
        )}
      </div>

      {/* 4. Freeform Notes Subdivision */}
      <div data-testid="notes-subdivision" className="pt-1.5 border-t border-white/5 space-y-1">
        <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
          <label htmlFor="features-notes" className="cursor-pointer">
            Feature Notes
          </label>
        </div>
        <textarea
          ref={textareaRef}
          id="features-notes"
          aria-label="Feature Notes"
          placeholder="Type or paste features, special items, math notes (e.g. Blackstones: 49 + 162 + 28), death ward status, etc..."
          value={featuresNotes || ''}
          onChange={(e) => {
            onUpdateNotes?.(e.target.value);
            adjustHeight();
          }}
          onInput={adjustHeight}
          rows={2}
          style={{ fieldSizing: 'content' }}
          className="w-full p-2.5 rounded-lg bg-dnd-card text-xs text-slate-200 leading-relaxed placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-white/20 custom-scroll resize-none min-h-[59px] max-h-[215px] overflow-y-auto shadow-sm"
        />
      </div>
    </div>
  );
}
