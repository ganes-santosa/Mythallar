import { useState, useEffect, useMemo } from 'react';
import useClickOutside from '../../hooks/useClickOutside';
import { loadItemsCatalogue, matchItemSuggestions } from '../../utils/itemsCatalogue';
import { getLineBucket } from './ItemForm';

/**
 * Add/edit state for an inventory item form, shared by the inventory and the Weapons panel.
 * `isOpen` should be true while an add form is showing, so the catalogue loads for suggestions.
 * `submit` returns `{ isNew, id }` on success, or null when validation fails.
 */
export default function useItemFormState({ items = [], onUpdateItems, isOpen = false }) {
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

  // Load items catalogue when opening the add or edit form
  useEffect(() => {
    if (isOpen || editingItemId) {
      loadItemsCatalogue().then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setCatalogueItems(list);
        }
      });
    }
  }, [isOpen, editingItemId]);

  const suggestions = useMemo(() => matchItemSuggestions(name, catalogueItems, 8), [name, catalogueItems]);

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
  };

  const reset = () => {
    clearFields();
    setEditingItemId(null);
  };

  const submit = (e) => {
    e?.preventDefault?.();
    if (!name.trim()) {
      setNameError(true);
      return null;
    }

    let result;
    if (editingItemId) {
      const updated = safeItems.map((item) => {
        if (item.id !== editingItemId) return item;
        return {
          ...item,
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
    },
  };
}
