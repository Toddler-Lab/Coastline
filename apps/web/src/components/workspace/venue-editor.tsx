'use client';

import { useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { Pencil, Plus, Trash2 } from '@/components/ui/icons';
import type {
  AdminMenuCategoryDto,
  AdminMenuItemDto,
  CreateMenuCategoryRequest,
  CreateMenuItemRequest,
  DiningAdminVenueDto,
  UpdateDiningVenueRequest,
  UpdateMenuItemRequest,
} from '@coastline/api-contracts';
import { DINING_ADMIN_LIMITS } from '@coastline/api-contracts';
import { clientApi } from '@/lib/api';
import {
  diningErrorMessage,
  diningFieldErrors,
  minorToTakaInput,
  parseTaka,
} from '@/lib/dining/admin';
import { formatMoney, hourLabel } from '@/lib/format';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Checkbox, Field, Input, Select, TextArea } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';

const HOURS = Array.from({ length: 25 }, (_, hour) => hour);

export function VenueSettingsForm({
  venue,
  canEdit = true,
}: {
  venue: DiningAdminVenueDto;
  canEdit?: boolean;
}) {
  const nav = useNavigate();
  const toast = useToast();
  const [description, setDescription] = useState(venue.description ?? '');
  const [openHour, setOpenHour] = useState(venue.openHour);
  const [closeHour, setCloseHour] = useState(venue.closeHour);
  const [reservations, setReservations] = useState(venue.reservationsEnabled);
  const [delivery, setDelivery] = useState(venue.deliveryEnabled);
  const [deposit, setDeposit] = useState(minorToTakaInput(venue.reservationDepositMinor));
  const [active, setActive] = useState(venue.isActive);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!canEdit) return;
    const depositMinor = parseTaka(deposit);
    const local: Record<string, string> = {};
    if (depositMinor === null)
      local.reservationDepositMinor = 'Enter an amount in taka, for example 200.';
    else if (depositMinor > DINING_ADMIN_LIMITS.maxDepositMinor)
      local.reservationDepositMinor = 'That deposit is too large.';
    if (closeHour <= openHour) local.closeHour = 'Closing must be after opening.';
    setFieldErrors(local);
    if (Object.keys(local).length > 0 || depositMinor === null) return;

    setPending(true);
    setError(null);
    try {
      const body: UpdateDiningVenueRequest = {
        description: description.trim() || null,
        openHour,
        closeHour,
        reservationsEnabled: reservations,
        deliveryEnabled: delivery,
        reservationDepositMinor: depositMinor,
        isActive: active,
      };
      await clientApi(`/provider/venues/${encodeURIComponent(venue.code)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      toast.push('Venue settings saved.', 'success');
      nav.refresh();
    } catch (caught) {
      setError(diningErrorMessage(caught));
      setFieldErrors(diningFieldErrors(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} noValidate>
      <Card className="space-y-5 p-5">
        <h2 className="text-title">Venue settings</h2>
        {!canEdit ? (
          <Notice tone="info">
            Signed in as STAFF. You can toggle sold-out menu items, but only the business owner can
            edit venue hours, deposits, or prices.
          </Notice>
        ) : null}
        <Field
          label="Description"
          htmlFor="venue-description"
          error={fieldErrors.description}
          hint="Shown on the listing page."
        >
          <TextArea
            id="venue-description"
            rows={4}
            maxLength={DINING_ADMIN_LIMITS.descriptionMaxLength}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Opens" htmlFor="venue-open" error={fieldErrors.openHour}>
            <Select
              id="venue-open"
              value={openHour}
              onChange={(event) => setOpenHour(Number(event.target.value))}
            >
              {HOURS.slice(0, 24).map((hour) => (
                <option key={hour} value={hour}>
                  {hourLabel(hour)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Closes" htmlFor="venue-close" error={fieldErrors.closeHour}>
            <Select
              id="venue-close"
              value={closeHour}
              aria-invalid={Boolean(fieldErrors.closeHour)}
              onChange={(event) => setCloseHour(Number(event.target.value))}
            >
              {HOURS.slice(1).map((hour) => (
                <option key={hour} value={hour}>
                  {hour === 24 ? 'Midnight' : hourLabel(hour)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="divide-y divide-line rounded-sm border border-line px-3">
          <Checkbox
            label="Take table reservations"
            checked={reservations}
            onChange={(event) => setReservations(event.target.checked)}
          />
          <Checkbox
            label="Deliver to sunbeds"
            description={venue.beachPointName ? `At ${venue.beachPointName}` : 'Needs a beach spot'}
            checked={delivery}
            onChange={(event) => setDelivery(event.target.checked)}
          />
          <Checkbox
            label="Show to visitors"
            description="Hidden listings keep their bookings but disappear from Explore."
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
        </div>
        <Field
          label="Table deposit (Tk)"
          htmlFor="venue-deposit"
          error={fieldErrors.reservationDepositMinor}
          hint="0 for no deposit."
        >
          <Input
            id="venue-deposit"
            inputMode="decimal"
            value={deposit}
            aria-invalid={Boolean(fieldErrors.reservationDepositMinor)}
            onChange={(event) => setDeposit(event.target.value)}
          />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <Button type="submit" size="lg" block pending={pending || nav.pending} disabled={!canEdit}>
          Save details
        </Button>
      </Card>
    </form>
  );
}

export function MenuEditor({
  venue,
  canEditPrices = true,
  apiBase = '/provider',
}: {
  venue: DiningAdminVenueDto;
  canEditPrices?: boolean;
  apiBase?: '/provider' | '/admin/dining';
}) {
  const toast = useToast();
  const [menu, setMenu] = useState(venue.menu);
  const [editing, setEditing] = useState<AdminMenuItemDto | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [removing, setRemoving] = useState<AdminMenuItemDto | null>(null);
  const [removingPending, setRemovingPending] = useState(false);

  function replace(item: AdminMenuItemDto) {
    setMenu((current) =>
      current.map((category) => ({
        ...category,
        items: category.items.map((entry) => (entry.id === item.id ? item : entry)),
      })),
    );
  }

  function appendItem(item: AdminMenuItemDto) {
    setMenu((current) =>
      current.map((category) =>
        category.id === item.categoryId
          ? { ...category, items: [...category.items, item] }
          : category,
      ),
    );
  }

  function removeItemFromState(id: string) {
    setMenu((current) =>
      current.map((category) => ({
        ...category,
        items: category.items.filter((entry) => entry.id !== id),
      })),
    );
  }

  async function patch(
    item: AdminMenuItemDto,
    body: UpdateMenuItemRequest,
  ): Promise<AdminMenuItemDto> {
    return clientApi<AdminMenuItemDto>(`${apiBase}/menu-items/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  async function createCategory(body: CreateMenuCategoryRequest): Promise<AdminMenuCategoryDto> {
    const created = await clientApi<AdminMenuCategoryDto>(
      `${apiBase}/venues/${encodeURIComponent(venue.code)}/menu-categories`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
    setMenu((current) => [...current, { ...created, items: created.items ?? [] }]);
    return created;
  }

  async function createItem(body: CreateMenuItemRequest): Promise<AdminMenuItemDto> {
    const created = await clientApi<AdminMenuItemDto>(
      `${apiBase}/venues/${encodeURIComponent(venue.code)}/menu-items`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
    appendItem(created);
    return created;
  }

  async function confirmRemove() {
    if (!removing) return;
    setRemovingPending(true);
    try {
      await clientApi(`${apiBase}/menu-items/${encodeURIComponent(removing.id)}`, {
        method: 'DELETE',
      });
      removeItemFromState(removing.id);
      toast.push(`${removing.name} removed from menu.`, 'success');
      setRemoving(null);
    } catch (error) {
      toast.push(diningErrorMessage(error), 'danger');
    } finally {
      setRemovingPending(false);
    }
  }

  /** Optimistic toggle with an undo snackbar instead of a confirmation. */
  async function toggle(item: AdminMenuItemDto) {
    const next = !item.isAvailable;
    replace({ ...item, isAvailable: next });
    try {
      replace(await patch(item, { isAvailable: next }));
      toast.push(`${item.name} ${next ? 'is back on' : 'is off'} the menu.`, 'success', {
        label: 'Undo',
        onClick: () => {
          void patch(item, { isAvailable: item.isAvailable })
            .then(replace)
            .catch(() => toast.push('Undo failed. Try again.', 'danger'));
        },
      });
    } catch (error) {
      replace(item);
      toast.push(diningErrorMessage(error), 'danger');
    }
  }

  return (
    <section aria-labelledby="menu-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="menu-title" className="text-title">
          Menu
        </h2>
        {canEditPrices ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setAddingCategory(true)}>
              <Plus aria-hidden className="size-4" />
              Add category
            </Button>
            {menu.length > 0 ? (
              <Button size="sm" onClick={() => setAddingItem(true)}>
                <Plus aria-hidden className="size-4" />
                Add item
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {menu.length === 0 ? (
        <p className="text-body-sm text-muted">
          This venue has no menu yet. Add a category first to start adding items.
        </p>
      ) : (
        <div className="space-y-5">
          {menu.map((category) => (
            <div key={category.id}>
              <h3 className="mb-2 text-title-sm">{category.name}</h3>
              <Card as="div" className="divide-y divide-line">
                {category.items.length === 0 ? (
                  <p className="px-4 py-3 text-body-sm text-muted">No items in this category yet.</p>
                ) : (
                  category.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 px-4 py-2">
                      <div className="min-w-0 flex-1">
                        <p
                          className={
                            item.isAvailable ? 'text-body' : 'text-body text-muted line-through'
                          }
                        >
                          {item.name}
                        </p>
                        <p className="tabular text-body-sm text-muted">
                          {formatMoney(item.priceMinor, item.currency)}
                        </p>
                      </div>
                      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-body-sm">
                        <input
                          type="checkbox"
                          role="switch"
                          checked={item.isAvailable}
                          onChange={() => void toggle(item)}
                          className="size-5 accent-[var(--primary)]"
                        />
                        <span className="hidden md:inline">
                          {item.isAvailable ? 'Available' : 'Off'}
                        </span>
                        <span className="sr-only">{item.name} available</span>
                      </label>
                      {canEditPrices ? (
                        <div className="flex items-center gap-1">
                          <IconButton label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                            <Pencil aria-hidden className="size-5" />
                          </IconButton>
                          <IconButton
                            label={`Remove ${item.name}`}
                            onClick={() => setRemoving(item)}
                          >
                            <Trash2 aria-hidden className="size-5 text-danger" />
                          </IconButton>
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </Card>
            </div>
          ))}
        </div>
      )}
      {editing ? (
        <MenuItemSheet
          key={editing.id}
          item={editing}
          onClose={() => setEditing(null)}
          onSave={async (body) => {
            const saved = await patch(editing, body);
            replace(saved);
            toast.push(`${saved.name} saved.`, 'success');
            setEditing(null);
          }}
        />
      ) : null}
      {addingItem && menu.length > 0 ? (
        <AddMenuItemSheet
          categories={menu}
          onClose={() => setAddingItem(false)}
          onCreate={async (body) => {
            const created = await createItem(body);
            toast.push(`${created.name} added to menu.`, 'success');
            setAddingItem(false);
          }}
        />
      ) : null}
      {addingCategory ? (
        <AddCategorySheet
          onClose={() => setAddingCategory(false)}
          onCreate={async (body) => {
            const created = await createCategory(body);
            toast.push(`${created.name} category added.`, 'success');
            setAddingCategory(false);
          }}
        />
      ) : null}
      {removing ? (
        <Sheet
          open
          onClose={() => setRemoving(null)}
          title={`Remove ${removing.name}?`}
          description="This hides the item from the menu while keeping past order receipts intact."
          footer={
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="lg" onClick={() => setRemoving(null)}>
                Keep item
              </Button>
              <Button
                variant="danger"
                size="lg"
                loading={removingPending}
                onClick={() => void confirmRemove()}
              >
                Remove item
              </Button>
            </div>
          }
        >
          <p className="text-body-sm text-muted">
            {removing.name} · {formatMoney(removing.priceMinor, removing.currency)}
          </p>
        </Sheet>
      ) : null}
    </section>
  );
}

function AddCategorySheet({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (body: CreateMenuCategoryRequest) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit() {
    const local: Record<string, string> = {};
    if (!name.trim()) local.name = 'Enter a category name.';
    setFieldErrors(local);
    if (Object.keys(local).length > 0) return;

    setPending(true);
    setError(null);
    try {
      await onCreate({ name: name.trim(), nameBn: nameBn.trim() || null });
    } catch (caught) {
      setError(diningErrorMessage(caught));
      setFieldErrors(diningFieldErrors(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Add menu category"
      footer={
        <Button size="lg" block loading={pending} onClick={() => void submit()}>
          Add category
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Category name" htmlFor="cat-name" error={fieldErrors.name}>
          <Input
            id="cat-name"
            value={name}
            maxLength={DINING_ADMIN_LIMITS.menuItemNameMaxLength}
            aria-invalid={Boolean(fieldErrors.name)}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Name in Bangla" htmlFor="cat-name-bn" optional error={fieldErrors.nameBn}>
          <Input
            id="cat-name-bn"
            lang="bn"
            value={nameBn}
            maxLength={DINING_ADMIN_LIMITS.menuItemNameMaxLength}
            onChange={(event) => setNameBn(event.target.value)}
          />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Sheet>
  );
}

function AddMenuItemSheet({
  categories,
  onClose,
  onCreate,
}: {
  categories: AdminMenuCategoryDto[];
  onClose: () => void;
  onCreate: (body: CreateMenuItemRequest) => Promise<void>;
}) {
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit() {
    const priceMinor = parseTaka(price);
    const local: Record<string, string> = {};
    if (!categoryId) local.categoryId = 'Select a category.';
    if (!name.trim()) local.name = 'Enter a name.';
    if (priceMinor === null || priceMinor <= 0)
      local.priceMinor = 'Enter a price in taka, for example 250.';
    setFieldErrors(local);
    if (Object.keys(local).length > 0 || priceMinor === null) return;

    setPending(true);
    setError(null);
    try {
      await onCreate({
        categoryId,
        name: name.trim(),
        nameBn: nameBn.trim() || null,
        description: description.trim() || null,
        priceMinor,
      });
    } catch (caught) {
      setError(diningErrorMessage(caught));
      setFieldErrors(diningFieldErrors(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Add menu item"
      footer={
        <Button size="lg" block loading={pending} onClick={() => void submit()}>
          Add item
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Category" htmlFor="new-item-category" error={fieldErrors.categoryId}>
          <Select
            id="new-item-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Name" htmlFor="new-item-name" error={fieldErrors.name}>
          <Input
            id="new-item-name"
            value={name}
            maxLength={DINING_ADMIN_LIMITS.menuItemNameMaxLength}
            aria-invalid={Boolean(fieldErrors.name)}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Name in Bangla" htmlFor="new-item-name-bn" optional error={fieldErrors.nameBn}>
          <Input
            id="new-item-name-bn"
            lang="bn"
            value={nameBn}
            maxLength={DINING_ADMIN_LIMITS.menuItemNameMaxLength}
            onChange={(event) => setNameBn(event.target.value)}
          />
        </Field>
        <Field
          label="Description"
          htmlFor="new-item-description"
          optional
          error={fieldErrors.description}
        >
          <TextArea
            id="new-item-description"
            rows={2}
            maxLength={DINING_ADMIN_LIMITS.menuItemDescriptionMaxLength}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <Field label="Price (Tk)" htmlFor="new-item-price" error={fieldErrors.priceMinor}>
          <Input
            id="new-item-price"
            inputMode="decimal"
            value={price}
            aria-invalid={Boolean(fieldErrors.priceMinor)}
            onChange={(event) => setPrice(event.target.value)}
          />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Sheet>
  );
}

function MenuItemSheet({
  item,
  onClose,
  onSave,
}: {
  item: AdminMenuItemDto;
  onClose: () => void;
  onSave: (body: UpdateMenuItemRequest) => Promise<void>;
}) {
  const [name, setName] = useState(item.name);
  const [nameBn, setNameBn] = useState(item.nameBn ?? '');
  const [description, setDescription] = useState(item.description ?? '');
  const [price, setPrice] = useState(minorToTakaInput(item.priceMinor));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit() {
    const priceMinor = parseTaka(price);
    const local: Record<string, string> = {};
    if (!name.trim()) local.name = 'Enter a name.';
    if (priceMinor === null || priceMinor <= 0)
      local.priceMinor = 'Enter a price in taka, for example 250.';
    setFieldErrors(local);
    if (Object.keys(local).length > 0 || priceMinor === null) return;
    setPending(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        nameBn: nameBn.trim() || null,
        description: description.trim() || null,
        priceMinor,
      });
    } catch (caught) {
      setError(diningErrorMessage(caught));
      setFieldErrors(diningFieldErrors(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Edit ${item.name}`}
      footer={
        <Button size="lg" block loading={pending} onClick={() => void submit()}>
          Save item
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Name" htmlFor="item-name" error={fieldErrors.name}>
          <Input
            id="item-name"
            value={name}
            maxLength={DINING_ADMIN_LIMITS.menuItemNameMaxLength}
            aria-invalid={Boolean(fieldErrors.name)}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Name in Bangla" htmlFor="item-name-bn" optional error={fieldErrors.nameBn}>
          <Input
            id="item-name-bn"
            lang="bn"
            value={nameBn}
            maxLength={DINING_ADMIN_LIMITS.menuItemNameMaxLength}
            onChange={(event) => setNameBn(event.target.value)}
          />
        </Field>
        <Field
          label="Description"
          htmlFor="item-description"
          optional
          error={fieldErrors.description}
        >
          <TextArea
            id="item-description"
            rows={2}
            maxLength={DINING_ADMIN_LIMITS.menuItemDescriptionMaxLength}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <Field label="Price (Tk)" htmlFor="item-price" error={fieldErrors.priceMinor}>
          <Input
            id="item-price"
            inputMode="decimal"
            value={price}
            aria-invalid={Boolean(fieldErrors.priceMinor)}
            onChange={(event) => setPrice(event.target.value)}
          />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Sheet>
  );
}
