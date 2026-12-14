import { useState, useEffect, useMemo } from 'react';
import useClickOutside from '../../hooks/useClickOutside';
import { loadItemsCatalogue, matchItemSuggestions } from '../../utils/itemsCatalogue';
import { preferEdition } from '../../utils/catalogueEdition';
import { normalizeWeaponBlock } from '../../utils/storage';
import { getLineBucket } from './ItemForm';

const WEAPON_OVERRIDE_KEYS = ['magicBonus', 'ability', 'proficient', 'miscToHit', 'miscDamage', 'save'];

const weaponNameFor = (baseName, magicBonus) => (magicBonus > 0 ? `${baseName}, +${magicBonus}` : baseName);

/**
 * Add/edit state for an inventory item form, shared by the inventory and the Weapons panel.
 * `isOpen` should be true while an add form is showing, so the catalogue loads for suggestions.
 * `submit` returns `{ isNew, id }` on success, or null when validation fails.
 * `ruleset` picks the edition of catalogue entries that exist in both.
 */
export default function useItemFormState({ items = [], onUpdateItems, isOpen = false, ruleset }) {
  const safeItems = Array.isArray(items) ? items : [];

  const [editingItemId, setEditingItemId] = useState(null);
  const [name, setName] = useState('');
  const [requiresAttunement, setRequiresAttunement] = useState(false);
  const [category, setCategory] = useState('gear');
  const [color, setColor] = useState('slate');
  const [isColorMenuOpen, setIsColorMenuOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [nameError, setNameError] = useState(false);
  const [catalogueItems, setCatalogueItems] = useState([]);
  // Weapon section: null when the item is not a weapon
  const [weapon, setWeapon] = useState(null);
  const [equipped, setEquipped] = useState(true);
  // Name of a picked generic magic weapon (e.g. `+1 Weapon`), which needs a base weapon
  const [variantName, setVariantName] = useState(null);
  const [weaponBaseError, setWeaponBaseError] = useState(false);

  // Load items catalogue when opening the add or edit form
  useEffect(() => {
    if (isOpen || editingItemId) {
      loadItemsCatalogue().then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          // Longsword exists once per edition: offer the character's
          setCatalogueItems(preferEdition(list, ruleset));
        }
      });
    }
  }, [isOpen, editingItemId, ruleset]);

  const suggestions = useMemo(() => matchItemSuggestions(name, catalogueItems, 8), [name, catalogueItems]);
  // Base weapons only; named magic weapons carry `magicBonus` and are picked by name instead.
  const weaponCatalogue = useMemo(
    () => catalogueItems.filter((entry) => entry?.weapon && entry.weapon.magicBonus === undefined),
    [catalogueItems]
  );

  const colorDropdownRef = useClickOutside(isColorMenuOpen, () => setIsColorMenuOpen(false));

  const clearFields = () => {
    setName('');
    setQuantity(1);
    setColor('slate');
    setCategory('gear');
    setRequiresAttunement(false);
    setIsColorMenuOpen(false);
    setNote('');
    setNameError(false);
    setWeapon(null);
    setEquipped(true);
    setVariantName(null);
    setWeaponBaseError(false);
  };

  const updateWeapon = (patch) => {
    setWeapon((prev) => (prev ? normalizeWeaponBlock({ ...prev, ...patch }) : prev));
  };

  const toggleWeapon = (isOn) => {
    if (isOn) {
      setWeapon(normalizeWeaponBlock({}));
      setEquipped(true);
    } else {
      setWeapon(null);
      setVariantName(null);
      setWeaponBaseError(false);
    }
  };

  // Bonuses and overrides already chosen on the form, minus any the new stats set themselves.
  const keptOverrides = (incoming = {}) => {
    const overrides = {};
    for (const key of WEAPON_OVERRIDE_KEYS) {
      if (weapon && weapon[key] !== undefined && incoming[key] === undefined) overrides[key] = weapon[key];
    }
    return overrides;
  };

  // Copies a catalogue weapon's stats, keeping the bonuses and overrides already chosen.
  const pickBaseWeapon = (entry) => {
    if (!entry?.weapon) return;
    const next = normalizeWeaponBlock({ ...entry.weapon, baseItem: entry.name, ...keptOverrides(entry.weapon) });
    setWeapon(next);
    setWeaponBaseError(false);
    if (!name.trim() || (variantName && name === variantName)) {
      setName(weaponNameFor(entry.name, next.magicBonus));
      setNameError(false);
    }
    setVariantName(null);
  };

  const onSelectSuggestion = (suggested) => {
    if (!suggested) return;
    setName(suggested.name || name);
    if (suggested.category) {
      setCategory(suggested.category);
    }
    if (suggested.color && suggested.color !== 'none') {
      setColor(suggested.color);
    }
    if (typeof suggested.requiresAttunement === 'boolean') {
      setRequiresAttunement(suggested.requiresAttunement);
    }
    if (suggested.description && !note.trim()) {
      setNote(suggested.description);
    }
    if (suggested.weapon) {
      setWeapon(
        normalizeWeaponBlock({
          ...suggested.weapon,
          baseItem: suggested.weapon.baseItem || suggested.name,
          ...keptOverrides(suggested.weapon),
        })
      );
      setEquipped(true);
      setVariantName(null);
      setWeaponBaseError(false);
    } else if (suggested.weaponVariant) {
      setWeapon(normalizeWeaponBlock({ magicBonus: suggested.weaponVariant.magicBonus }));
      setEquipped(true);
      setVariantName(suggested.name || null);
      setWeaponBaseError(false);
    }
  };

  const startEdit = (item) => {
    setName(item.name || '');
    setQuantity(item.quantity || 1);
    setColor(item.color || 'slate');
    setCategory(item.category === 'general' ? 'gear' : item.category || 'gear');
    setRequiresAttunement(Boolean(item.requiresAttunement));
    setNote(item.note || item.description || '');
    setEditingItemId(item.id);
    setNameError(false);
    setWeapon(item.weapon ? normalizeWeaponBlock(item.weapon) : null);
    setEquipped(item.equipped !== false);
    setVariantName(null);
    setWeaponBaseError(false);
  };

  const reset = () => {
    clearFields();
    setEditingItemId(null);
  };

  const submit = (e) => {
    e?.preventDefault?.();
    const needsBase = Boolean(weapon && variantName && !weapon.baseItem);
    if (!name.trim() || needsBase) {
      if (!name.trim()) setNameError(true);
      if (needsBase) setWeaponBaseError(true);
      return null;
    }

    // Weapon kind (the mastery key) is the base weapon, or the item's own name for custom weapons.
    const weaponFields = weapon
      ? {
          weapon: normalizeWeaponBlock({ ...weapon, kind: weapon.baseItem || name.trim() }),
          equipped: Boolean(equipped),
        }
      : {};

    let result;
    if (editingItemId) {
      const updated = safeItems.map((item) => {
        if (item.id !== editingItemId) return item;
        const { weapon: _oldWeapon, equipped: _oldEquipped, ...rest } = item;
        return {
          ...rest,
          ...weaponFields,
          name: name.trim(),
          requiresAttunement: Boolean(requiresAttunement),
          category,
          color: color || 'slate',
          quantity: Math.max(1, Number(quantity) || 1),
          note: note.trim(),
        };
      });
      onUpdateItems?.(updated);
      result = { isNew: false, id: editingItemId };
      setEditingItemId(null);
    } else {
      const newItem = {
        id: `itm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        requiresAttunement: Boolean(requiresAttunement),
        attuned: false,
        category,
        color: color || 'slate',
        quantity: Math.max(1, Number(quantity) || 1),
        note: note.trim(),
        ...weaponFields,
      };
      onUpdateItems?.([...safeItems, newItem]);
      result = { isNew: true, id: newItem.id };
    }

    clearFields();
    return result;
  };

  return {
    editingItemId,
    startEdit,
    reset,
    submit,
    // Props ItemForm reads directly; callers add formRef, onSubmit, onCancel and onDelete.
    formProps: {
      editingItemId,
      name,
      setName,
      nameError,
      setNameError,
      quantity,
      setQuantity,
      color,
      setColor,
      isColorMenuOpen,
      setIsColorMenuOpen,
      colorDropdownRef,
      category,
      setCategory,
      note,
      setNote,
      editBucket: getLineBucket(note),
      requiresAttunement,
      setRequiresAttunement,
      suggestions,
      onSelectSuggestion,
      weapon,
      updateWeapon,
      toggleWeapon,
      weaponCatalogue,
      pickBaseWeapon,
      requiresBaseWeapon: Boolean(weapon && variantName && !weapon.baseItem),
      weaponBaseError,
    },
  };
}
