'use client';

import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Modal } from '@/frontend/components/ui/Modal';
import { Switch } from '@/frontend/components/ui/Switch';
import { OwnerHeader } from '@/frontend/features/owner/OwnerHeader';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { MENU_CATEGORIES } from '@/shared/menu-data';
import { MealWindow, MenuCategory, MenuItem } from '@/shared/types';

const MEAL_WINDOWS: { value: MealWindow; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast (7:00–11:30)' },
  { value: 'main_course', label: 'Main course (11:30–23:00)' },
  { value: 'all_day', label: 'All day' },
];

const MEAL_OPTIONS = MEAL_WINDOWS.map(({ value, label }) => (
  <option key={value} value={value}>{label}</option>
));

export default function OwnerMenuPage() {
  const {
    menuItems,
    updateMenuItemPrice,
    updateMenuItemMealWindow,
    toggleMenuItemAvailability,
    addMenuItem,
  } = useMurlidhar();

  const [search, setSearch] = useState('');
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [draftPrice, setDraftPrice] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCategory, setNewCategory] = useState<MenuCategory>("Pune's Favourites");
  const [newMealWindow, setNewMealWindow] = useState<MealWindow>('breakfast');
  const [addError, setAddError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((m) => !q || m.name.toLowerCase().includes(q));
  }, [menuItems, search]);

  const handleConfirmPrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const val = Number(draftPrice);
    if (val > 0) {
      updateMenuItemPrice(editingItem.id, val);
    }
    setEditingItem(null);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(newPrice);
    if (!newName.trim() || p <= 0) return;
    const normalizedName = newName.trim().toLowerCase();
    if (menuItems.some((item) => item.name.trim().toLowerCase() === normalizedName)) {
      setAddError('A menu item with this name already exists.');
      return;
    }
    const added = await addMenuItem({
      name: newName.trim(),
      priceInr: p,
      category: newCategory,
      mealWindow: newMealWindow,
      description: 'Added by owner',
      isAvailable: true,
    });
    if (!added) return;
    setNewName('');
    setNewPrice('');
    setNewMealWindow(newCategory === "Pune's Favourites" ? 'breakfast' : 'all_day');
    setAddError('');
    setAddOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      <OwnerHeader title="Menu" detail={menuItems.length ? `${menuItems.length} dishes` : undefined} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-lg px-md py-lg sm:px-tablet-gutter">
        <div className="flex items-center justify-between gap-md">
          <label className="field max-w-sm">
            <Search className="h-5 w-5 shrink-0 text-muted" />
            <input
              type="search"
              aria-label="Search dishes"
              placeholder="Search dishes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setAddError('');
              setAddOpen(true);
            }}
            className="btn btn-primary shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add dish
          </button>
        </div>

        {search.trim() && filtered.length === 0 && (
          <p className="card p-lg text-center font-body text-body text-muted">
            No dishes match &ldquo;{search.trim()}&rdquo;.
          </p>
        )}

        {MENU_CATEGORIES.map((cat) => {
          const items = filtered.filter((i) => i.category === cat);
          if (items.length === 0) return null;
          return (
            <section key={cat} className="card overflow-x-auto">
              <h2 className="flex items-baseline gap-sm px-md pt-md font-h2 text-h3 text-ink sm:px-lg">
                {cat}
                <span className="font-body text-body-sm font-normal tabular-nums text-muted">{items.length}</span>
              </h2>
              <table className="w-full min-w-[640px] table-fixed text-left">
                <thead>
                  <tr className="border-b border-hairline">
                    <th className="th w-[38%] px-md sm:px-lg">Dish</th>
                    <th className="th w-[14%]">Price</th>
                    <th className="th w-[34%]">Meal time</th>
                    <th className="th w-[14%] px-md text-right sm:px-lg">On menu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline font-body text-body-sm">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className={`px-md py-sm font-medium sm:px-lg ${item.isAvailable ? 'text-ink' : 'text-muted'}`}>
                        {item.name}
                      </td>
                      <td className="py-sm">
                        <button
                          type="button"
                          aria-label={`Change price of ${item.name}, ₹${item.priceInr}`}
                          onClick={() => {
                            setEditingItem(item);
                            setDraftPrice(String(item.priceInr));
                          }}
                          className="btn btn-sm btn-secondary font-price text-price tabular-nums"
                        >
                          ₹{item.priceInr}
                        </button>
                      </td>
                      <td className="py-sm">
                        <select
                          aria-label={`Meal time for ${item.name}`}
                          value={item.mealWindow}
                          onChange={(e) => updateMenuItemMealWindow(item.id, e.target.value as MealWindow)}
                          className="min-h-10 max-w-full rounded-sm border border-control bg-surface px-sm font-body text-body-sm text-ink"
                        >
                          {MEAL_OPTIONS}
                        </select>
                      </td>
                      <td className="px-md py-sm text-right sm:px-lg">
                        <Switch
                          checked={item.isAvailable}
                          label={`${item.name} on menu`}
                          onToggle={() => void toggleMenuItemAvailability(item.id)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })}
      </main>

      <Modal
        open={editingItem !== null}
        onClose={() => setEditingItem(null)}
        labelledBy="price-title"
        className="w-full max-w-sm rounded-lg p-lg"
      >
        {editingItem && (
          <form onSubmit={handleConfirmPrice} className="flex flex-col gap-md">
            <h2 id="price-title" className="font-h2 text-h2 text-ink">{editingItem.name}</h2>
            <label className="flex flex-col gap-xs font-label text-label text-ink">
              New price
              <span className="field">
                <span className="text-muted">₹</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  required
                  autoFocus
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                  className="tabular-nums"
                />
              </span>
            </label>
            <p className="font-body text-body-sm text-muted">
              Now ₹{editingItem.priceInr}. New orders use the new price; old orders keep theirs. This is logged.
            </p>
            <div className="flex justify-end gap-sm">
              <button type="button" onClick={() => setEditingItem(null)} className="btn btn-secondary">Cancel</button>
              <button
                type="submit"
                disabled={!(Number(draftPrice) > 0) || Number(draftPrice) === editingItem.priceInr}
                className="btn btn-primary"
              >
                Save price
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        labelledBy="add-dish-title"
        className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-lg p-lg"
      >
        <form onSubmit={handleAddItem} className="flex flex-col gap-md">
          <h2 id="add-dish-title" className="font-h2 text-h2 text-ink">Add dish</h2>
          <label className="flex flex-col gap-xs font-label text-label text-ink">
            Name
            <input
              type="text"
              required
              autoFocus
              aria-invalid={addError !== ''}
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setAddError('');
              }}
              className={`field ${addError ? 'shake border-danger' : ''}`}
            />
            {addError && <span className="font-body text-caption text-danger" role="alert">{addError}</span>}
          </label>
          <label className="flex flex-col gap-xs font-label text-label text-ink">
            Price
            <span className="field">
              <span className="text-muted">₹</span>
              <input
                type="number"
                inputMode="numeric"
                required
                min={1}
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="tabular-nums"
              />
            </span>
          </label>
          <label className="flex flex-col gap-xs font-label text-label text-ink">
            Category
            <select
              value={newCategory}
              onChange={(e) => {
                const category = e.target.value as MenuCategory;
                setNewCategory(category);
                setNewMealWindow(category === "Pune's Favourites" ? 'breakfast' : 'all_day');
              }}
              className="field"
            >
              {MENU_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-xs font-label text-label text-ink">
            Meal time
            <select
              value={newMealWindow}
              onChange={(e) => setNewMealWindow(e.target.value as MealWindow)}
              className="field"
            >
              {MEAL_OPTIONS}
            </select>
          </label>
          <div className="flex justify-end gap-sm pt-sm">
            <button type="button" onClick={() => setAddOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Add dish</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
