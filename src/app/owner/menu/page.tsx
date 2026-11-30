'use client';

import React, { useMemo, useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { OwnerHeader } from '@/frontend/features/owner/OwnerHeader';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { MENU_CATEGORIES } from '@/shared/menu-data';
import { MealWindow, MenuCategory, MenuItem } from '@/shared/types';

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
    <div className="min-h-screen bg-surface-2 flex flex-col pb-xl">
      <OwnerHeader title="Menu manager & availability" />

      <main className="flex-1 max-w-7xl w-full mx-auto p-tablet-gutter flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <label className="flex items-center min-h-tap rounded-md bg-surface border border-hairline px-md gap-sm flex-1 max-w-sm">
            <Search className="w-5 h-5 text-muted" />
            <input
              type="search"
              placeholder={`Search ${menuItems.length} items...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent border-0 p-0 font-input text-input text-ink focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setAddError('');
              setAddOpen(true);
            }}
            className="min-h-tap px-md rounded-md bg-action text-surface font-label text-label inline-flex items-center gap-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add item</span>
          </button>
        </div>

        <div className="flex flex-col gap-lg">
          {MENU_CATEGORIES.map((cat) => {
            const items = filtered.filter((i) => i.category === cat);
            if (items.length === 0) return null;
            return (
              <section
                key={cat}
                className="bg-surface border border-hairline rounded-lg overflow-hidden"
              >
                <div className="px-lg py-sm bg-surface-2 border-b border-hairline flex items-center justify-between">
                  <h2 className="font-h2 text-[17px] font-semibold text-ink">
                    {cat} ({items.length})
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[720px]">
                    <thead>
                      <tr className="border-b border-hairline font-mono text-[12px] text-muted">
                        <th className="py-sm px-lg">Item</th>
                        <th className="py-sm px-md">Price (₹)</th>
                        <th className="py-sm px-md">Meal time</th>
                        <th className="py-sm px-lg text-right">Available</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline font-body text-body-sm">
                      {items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-sm px-lg font-medium text-ink">
                            {item.name}
                          </td>
                          <td className="py-sm px-md">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setDraftPrice(String(item.priceInr));
                              }}
                              className="px-sm py-1 rounded border border-hairline font-price tabular-nums hover:border-action hover:text-action"
                            >
                              ₹{item.priceInr}
                            </button>
                          </td>
                          <td className="py-sm px-md">
                            <select
                              aria-label={`Meal time for ${item.name}`}
                              value={item.mealWindow}
                              onChange={(e) =>
                                updateMenuItemMealWindow(
                                  item.id,
                                  e.target.value as MealWindow
                                )
                              }
                              className="rounded border border-hairline bg-surface px-sm py-1 text-muted focus:border-action focus:outline-none focus:ring-1 focus:ring-action"
                            >
                              <option value="breakfast">Breakfast (7:00–11:30)</option>
                              <option value="main_course">Main course (11:30–23:00)</option>
                              <option value="all_day">All day</option>
                            </select>
                          </td>
                          <td className="py-sm px-lg text-right">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={item.isAvailable}
                              onClick={() => toggleMenuItemAvailability(item.id)}
                              className={`w-12 h-7 rounded-full transition-colors p-1 inline-flex items-center ${
                                item.isAvailable
                                  ? 'bg-success justify-end'
                                  : 'bg-hairline justify-start'
                              }`}
                            >
                              <span className="w-5 h-5 rounded-full bg-surface shadow-sm" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      </main>

      {/* Price Edit Confirm Dialog */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmPrice}
            className="w-full max-w-sm bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md"
          >
            <h2 className="font-h2 text-h2 text-ink">
              Change {editingItem.name} price
            </h2>
            <input
              type="number"
              min={1}
              value={draftPrice}
              onChange={(e) => setDraftPrice(e.target.value)}
              className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-h2 text-h2 text-ink tabular-nums"
            />
            <p className="font-body text-body-sm text-muted">
              Change {editingItem.name} from ₹{editingItem.priceInr} to ₹{draftPrice || editingItem.priceInr}? New orders use the new price; old orders keep theirs. This is logged.
            </p>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="min-h-tap px-md rounded-md border border-hairline font-label text-label"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-tap px-md rounded-md bg-action text-surface font-label text-label"
              >
                Save price
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Item Dialog */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddItem}
            className="w-full max-w-sm bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md"
          >
            <h2 className="font-h2 text-h2 text-ink">Add menu item</h2>
            {addError && (
              <p className="text-danger font-body text-body-sm" role="alert">
                {addError}
              </p>
            )}
            <input
              type="text"
              required
              placeholder="Dish name"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setAddError('');
              }}
              className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-input text-input"
            />
            <input
              type="number"
              required
              min={1}
              placeholder="Price (₹)"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-input text-input"
            />
            <select
              value={newCategory}
              onChange={(e) => {
                const category = e.target.value as MenuCategory;
                setNewCategory(category);
                setNewMealWindow(
                  category === "Pune's Favourites" ? 'breakfast' : 'all_day'
                );
              }}
              className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-input text-input"
            >
              {MENU_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label className="flex flex-col gap-xs font-label text-label text-ink">
              Meal time
              <select
                value={newMealWindow}
                onChange={(e) => setNewMealWindow(e.target.value as MealWindow)}
                className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-input text-input"
              >
                <option value="breakfast">Breakfast (7:00–11:30)</option>
                <option value="main_course">Main course (11:30–23:00)</option>
                <option value="all_day">All day</option>
              </select>
            </label>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => {
                  setAddError('');
                  setAddOpen(false);
                }}
                className="min-h-tap px-md rounded-md border border-hairline font-label text-label"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-tap px-md rounded-md bg-action text-surface font-label text-label"
              >
                Add item
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
