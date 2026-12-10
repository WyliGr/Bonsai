import Sortable from 'sortablejs';
import type { IconSummary, LinkWithIcon, Profile } from '../lib/types';

interface AdminBootstrap {
  links: LinkWithIcon[];
  curatedIcons: IconSummary[];
}

const dataEl = document.getElementById('bonsai-admin-data');
const bootstrap: AdminBootstrap = dataEl?.textContent
  ? (JSON.parse(dataEl.textContent) as AdminBootstrap)
  : { links: [], curatedIcons: [] };

let linksState: LinkWithIcon[] = [...bootstrap.links];
const curatedIcons: IconSummary[] = bootstrap.curatedIcons;
const iconSvgCache = new Map<string, string>(
  curatedIcons.map((item) => [item.name, item.svg]),
);
for (const link of linksState) {
  if (!iconSvgCache.has(link.icon)) {
    iconSvgCache.set(link.icon, link.iconSvg);
  }
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

// DOM refs
const logoutBtn = document.getElementById('logout-btn') as HTMLButtonElement | null;
const totalLinksMetric = document.getElementById('total-links-metric');
const totalClicksMetric = document.getElementById('total-clicks-metric');
const linksCountBadge = document.getElementById('links-count-badge');

const avatarPreviewWrap = document.getElementById('avatar-preview-wrap');
const avatarFileInput = document.getElementById(
  'avatar-file-input',
) as HTMLInputElement | null;
const removeAvatarBtn = document.getElementById(
  'remove-avatar-btn',
) as HTMLButtonElement | null;

const profileForm = document.getElementById(
  'profile-form',
) as HTMLFormElement | null;
const profileNameInput = document.getElementById(
  'profile-name-input',
) as HTMLInputElement | null;
const profileBioInput = document.getElementById(
  'profile-bio-input',
) as HTMLTextAreaElement | null;
const bioCharCount = document.getElementById('bio-char-count');
const profileSaveBtn = document.getElementById(
  'profile-save-btn',
) as HTMLButtonElement | null;

const linksListEl = document.getElementById('links-list') as HTMLUListElement | null;
const linksEmptyState = document.getElementById('links-empty-state');
const addLinkBtn = document.getElementById('add-link-btn') as HTMLButtonElement | null;

const linkModal = document.getElementById('link-modal') as HTMLDialogElement | null;
const linkModalForm = document.getElementById(
  'link-modal-form',
) as HTMLFormElement | null;
const linkModalTitle = document.getElementById('link-modal-title');
const linkModalClose = document.getElementById('link-modal-close');
const linkModalCancel = document.getElementById('link-modal-cancel');
const linkModalSubmit = document.getElementById(
  'link-modal-submit',
) as HTMLButtonElement | null;
const linkModalError = document.getElementById('link-modal-error');
const linkTitleInput = document.getElementById(
  'link-title-input',
) as HTMLInputElement | null;
const linkUrlInput = document.getElementById(
  'link-url-input',
) as HTMLInputElement | null;
const iconSearchInput = document.getElementById(
  'icon-search-input',
) as HTMLInputElement | null;
const iconPickerGrid = document.getElementById('icon-picker-grid');
const selectedIconPreview = document.getElementById('selected-icon-preview');
const selectedIconName = document.getElementById('selected-icon-name');

const deleteModal = document.getElementById(
  'delete-modal',
) as HTMLDialogElement | null;
const deleteLinkName = document.getElementById('delete-link-name');
const deleteModalCancel = document.getElementById('delete-modal-cancel');
const deleteModalConfirm = document.getElementById(
  'delete-modal-confirm',
) as HTMLButtonElement | null;

const toastRoot = document.getElementById('toast-root');

// Static SVG templates for dynamic rows
const GRIP_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>';
const CLICK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="text-[#71717A]" aria-hidden="true"><path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/></svg>';
const PENCIL_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>';
const TRASH_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>';

function showToast(message: string, variant: 'success' | 'error' = 'success'): void {
  if (!toastRoot) return;
  const el = document.createElement('div');
  el.className =
    variant === 'error'
      ? 'pointer-events-auto rounded-lg border border-red-500/40 bg-[#18181B] px-3.5 py-2 text-xs font-medium text-red-300 shadow-lg'
      : 'pointer-events-auto rounded-lg border border-[#27272A] bg-[#18181B] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] shadow-lg';
  el.textContent = message;
  toastRoot.appendChild(el);
  window.setTimeout(() => {
    el.remove();
  }, 2800);
}

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (res.status === 401) {
    window.location.assign('/admin/login');
    throw new Error('Session expired.');
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

function updateMetrics(): void {
  const count = linksState.length;
  const clicks = linksState.reduce((sum, item) => sum + item.clicks, 0);
  if (totalLinksMetric) totalLinksMetric.textContent = String(count);
  if (totalClicksMetric) totalClicksMetric.textContent = String(clicks);
  if (linksCountBadge) linksCountBadge.textContent = String(count);
  if (linksEmptyState) {
    linksEmptyState.classList.toggle('hidden', count > 0);
  }
}

function renderAvatarPreview(avatarFilename: string | null, name: string): void {
  if (!avatarPreviewWrap) return;
  avatarPreviewWrap.replaceChildren();

  if (avatarFilename) {
    const img = document.createElement('img');
    img.id = 'avatar-preview-img';
    img.src = `/uploads/${encodeURIComponent(avatarFilename)}`;
    img.alt = name;
    img.className = 'h-20 w-20 rounded-full border border-[#27272A] object-cover';
    avatarPreviewWrap.appendChild(img);
    removeAvatarBtn?.classList.remove('hidden');
  } else {
    const fallback = document.createElement('div');
    fallback.id = 'avatar-preview-fallback';
    fallback.className =
      'flex h-20 w-20 items-center justify-center rounded-full border border-[#27272A] bg-[#18181B] text-xl font-semibold text-[#FAFAFA]';
    fallback.textContent = name.trim().charAt(0).toUpperCase() || 'B';
    avatarPreviewWrap.appendChild(fallback);
    removeAvatarBtn?.classList.add('hidden');
  }
}

function createLinkRowElement(link: LinkWithIcon): HTMLLIElement {
  const li = document.createElement('li');
  li.dataset.linkId = String(link.id);
  li.className =
    'group flex items-center gap-3 rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2.5 transition-colors hover:border-[#3F3F46]';

  const dragBtn = document.createElement('button');
  dragBtn.type = 'button';
  dragBtn.setAttribute('aria-label', 'Drag to reorder');
  dragBtn.title = 'Drag to reorder';
  dragBtn.className =
    'drag-handle cursor-grab touch-none rounded p-1 text-[#52525B] transition-colors hover:text-[#A1A1AA] active:cursor-grabbing';
  dragBtn.innerHTML = GRIP_SVG;

  const iconBox = document.createElement('span');
  iconBox.className =
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#27272A] bg-[#111113] text-[#D4D4D8]';
  iconBox.innerHTML = link.iconSvg;

  const meta = document.createElement('div');
  meta.className = 'min-w-0 flex-1';

  const titleEl = document.createElement('p');
  titleEl.className = 'truncate text-sm font-medium text-[#FAFAFA]';
  titleEl.textContent = link.title;

  const urlEl = document.createElement('p');
  urlEl.className = 'truncate font-mono text-xs text-[#71717A]';
  urlEl.textContent = link.url;

  meta.append(titleEl, urlEl);

  const clicksPill = document.createElement('div');
  clicksPill.title = 'Total clicks';
  clicksPill.className =
    'hidden shrink-0 items-center gap-1 rounded-md border border-[#27272A] bg-[#111113] px-2 py-1 text-xs text-[#A1A1AA] tabular-nums sm:inline-flex';
  clicksPill.innerHTML = CLICK_SVG;
  const clicksSpan = document.createElement('span');
  clicksSpan.textContent = String(link.clicks);
  clicksPill.appendChild(clicksSpan);

  const actions = document.createElement('div');
  actions.className = 'flex shrink-0 items-center gap-1';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.dataset.action = 'edit';
  editBtn.setAttribute('aria-label', `Edit ${link.title}`);
  editBtn.title = 'Edit link';
  editBtn.className =
    'cursor-pointer rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]';
  editBtn.innerHTML = PENCIL_SVG;

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.dataset.action = 'delete';
  deleteBtn.setAttribute('aria-label', `Delete ${link.title}`);
  deleteBtn.title = 'Delete link';
  deleteBtn.className =
    'cursor-pointer rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-red-500/10 hover:text-red-400';
  deleteBtn.innerHTML = TRASH_SVG;

  actions.append(editBtn, deleteBtn);
  li.append(dragBtn, iconBox, meta, clicksPill, actions);
  return li;
}

function renderLinksList(): void {
  if (!linksListEl) return;
  const fragment = document.createDocumentFragment();
  for (const link of linksState) {
    fragment.appendChild(createLinkRowElement(link));
  }
  linksListEl.replaceChildren(fragment);
  updateMetrics();
}

// --- Logout ---
logoutBtn?.addEventListener('click', async () => {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } finally {
    window.location.assign('/admin/login');
  }
});

// --- Profile Bio char count ---
profileBioInput?.addEventListener('input', () => {
  if (bioCharCount && profileBioInput) {
    bioCharCount.textContent = `${profileBioInput.value.length}/300`;
  }
});

// --- Profile Save ---
profileForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!profileNameInput || !profileBioInput || !profileSaveBtn) return;

  profileSaveBtn.disabled = true;
  profileSaveBtn.textContent = 'Saving…';
  try {
    const res = await apiFetch<{ profile: Profile }>('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: profileNameInput.value.trim(),
        bio: profileBioInput.value.trim(),
      }),
    });
    profileNameInput.value = res.profile.name;
    profileBioInput.value = res.profile.bio;
    if (bioCharCount) {
      bioCharCount.textContent = `${res.profile.bio.length}/300`;
    }
    if (!res.profile.avatarFilename) {
      renderAvatarPreview(null, res.profile.name);
    }
    showToast('Profile saved');
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Failed to save profile.',
      'error',
    );
  } finally {
    profileSaveBtn.disabled = false;
    profileSaveBtn.textContent = 'Save profile';
  }
});

// --- Avatar Upload & Removal ---
avatarFileInput?.addEventListener('change', async () => {
  const file = avatarFileInput.files?.[0];
  if (!file) return;

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    showToast('Only JPG, PNG, and WebP images are supported.', 'error');
    avatarFileInput.value = '';
    return;
  }
  if (file.size > MAX_AVATAR_BYTES) {
    showToast('Profile image must be 5 MB or smaller.', 'error');
    avatarFileInput.value = '';
    return;
  }

  const formData = new FormData();
  formData.append('avatar', file);

  try {
    const res = await apiFetch<{ profile: Profile }>('/api/profile/avatar', {
      method: 'POST',
      body: formData,
    });
    renderAvatarPreview(res.profile.avatarFilename, res.profile.name);
    showToast('Profile picture updated');
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Failed to upload image.',
      'error',
    );
  } finally {
    avatarFileInput.value = '';
  }
});

removeAvatarBtn?.addEventListener('click', async () => {
  removeAvatarBtn.disabled = true;
  try {
    const res = await apiFetch<{ profile: Profile }>('/api/profile/avatar', {
      method: 'DELETE',
    });
    renderAvatarPreview(null, res.profile.name);
    showToast('Profile picture removed');
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Failed to remove picture.',
      'error',
    );
  } finally {
    removeAvatarBtn.disabled = false;
  }
});

// --- SortableJS Drag & Drop ---
if (linksListEl) {
  Sortable.create(linksListEl, {
    handle: '.drag-handle',
    animation: 150,
    ghostClass: 'sortable-ghost',
    chosenClass: 'sortable-chosen',
    onEnd: async () => {
      const previousOrder = linksState.map((item) => item.id);
      const nextOrder = Array.from(
        linksListEl.querySelectorAll<HTMLElement>('[data-link-id]'),
      )
        .map((el) => Number(el.dataset.linkId))
        .filter((id) => Number.isInteger(id) && id > 0);

      if (
        nextOrder.length === previousOrder.length &&
        nextOrder.every((id, idx) => id === previousOrder[idx])
      ) {
        return;
      }

      try {
        const res = await apiFetch<{ links: LinkWithIcon[] }>('/api/links/reorder', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds: nextOrder }),
        });
        linksState = res.links;
        updateMetrics();
        showToast('Order updated');
      } catch (error) {
        renderLinksList();
        showToast(
          error instanceof Error ? error.message : 'Failed to save link order.',
          'error',
        );
      }
    },
  });
}

// --- Link Modal & Lucide Icon Picker ---
let editingLinkId: number | null = null;
let selectedIcon = 'link';
let iconSearchTimer: number | undefined;
let iconAbortController: AbortController | null = null;

function setSelectedIcon(name: string, svg?: string): void {
  selectedIcon = name;
  if (selectedIconName) selectedIconName.textContent = name;
  const resolvedSvg = svg ?? iconSvgCache.get(name) ?? iconSvgCache.get('link') ?? '';
  if (svg) iconSvgCache.set(name, svg);
  if (selectedIconPreview) selectedIconPreview.innerHTML = resolvedSvg;

  if (iconPickerGrid) {
    for (const btn of iconPickerGrid.querySelectorAll<HTMLButtonElement>('button[data-icon-name]')) {
      const isSelected = btn.dataset.iconName === name;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.classList.toggle('border-[#52525B]', isSelected);
      btn.classList.toggle('bg-[#18181B]', isSelected);
      btn.classList.toggle('text-[#FAFAFA]', isSelected);
      btn.classList.toggle('border-transparent', !isSelected);
      btn.classList.toggle('text-[#A1A1AA]', !isSelected);
    }
  }
}

function renderIconPickerOptions(icons: IconSummary[]): void {
  if (!iconPickerGrid) return;
  iconPickerGrid.replaceChildren();

  if (icons.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'col-span-full py-4 text-center text-xs text-[#71717A]';
    empty.textContent = 'No matching Lucide icons found.';
    iconPickerGrid.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const item of icons) {
    iconSvgCache.set(item.name, item.svg);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.iconName = item.name;
    btn.title = item.name;
    btn.setAttribute('aria-label', item.name);
    const isSelected = item.name === selectedIcon;
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.className = isSelected
      ? 'flex h-9 cursor-pointer items-center justify-center rounded-lg border border-[#52525B] bg-[#18181B] text-[#FAFAFA] transition-colors'
      : 'flex h-9 cursor-pointer items-center justify-center rounded-lg border border-transparent text-[#A1A1AA] transition-colors hover:border-[#27272A] hover:bg-[#18181B] hover:text-[#FAFAFA]';
    btn.innerHTML = item.svg;
    btn.addEventListener('click', () => {
      setSelectedIcon(item.name, item.svg);
    });
    fragment.appendChild(btn);
  }
  iconPickerGrid.appendChild(fragment);
}

function openLinkModal(link?: LinkWithIcon): void {
  if (!linkModal || !linkTitleInput || !linkUrlInput || !linkModalTitle || !linkModalSubmit) {
    return;
  }

  editingLinkId = link ? link.id : null;
  linkModalTitle.textContent = link ? 'Edit link' : 'Add link';
  linkModalSubmit.textContent = link ? 'Save changes' : 'Create link';
  linkTitleInput.value = link ? link.title : '';
  linkUrlInput.value = link ? link.url : '';
  if (linkModalError) {
    linkModalError.classList.add('hidden');
    linkModalError.textContent = '';
  }

  if (iconSearchInput) iconSearchInput.value = '';
  const initialIcon = link ? link.icon : 'link';
  if (link) iconSvgCache.set(link.icon, link.iconSvg);
  setSelectedIcon(initialIcon, link?.iconSvg);
  renderIconPickerOptions(curatedIcons);

  linkModal.showModal();
  linkTitleInput.focus();
}

function closeLinkModal(): void {
  linkModal?.close();
  editingLinkId = null;
}

addLinkBtn?.addEventListener('click', () => openLinkModal());
linkModalClose?.addEventListener('click', closeLinkModal);
linkModalCancel?.addEventListener('click', closeLinkModal);
linkModal?.addEventListener('click', (event) => {
  if (event.target === linkModal) closeLinkModal();
});

iconSearchInput?.addEventListener('input', () => {
  const q = iconSearchInput.value.trim().toLowerCase();
  if (iconSearchTimer) window.clearTimeout(iconSearchTimer);
  iconAbortController?.abort();

  if (!q) {
    renderIconPickerOptions(curatedIcons);
    return;
  }

  const instantMatches = curatedIcons.filter((item) => item.name.includes(q));
  if (instantMatches.length > 0) {
    renderIconPickerOptions(instantMatches);
  }

  iconSearchTimer = window.setTimeout(async () => {
    iconAbortController = new AbortController();
    try {
      const res = await apiFetch<{ icons: IconSummary[] }>(
        `/api/icons?q=${encodeURIComponent(q)}`,
        { signal: iconAbortController.signal },
      );
      renderIconPickerOptions(res.icons);
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        // Ignore transient search errors
      }
    }
  }, 200);
});

linkModalForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!linkTitleInput || !linkUrlInput || !linkModalSubmit) return;

  if (linkModalError) {
    linkModalError.classList.add('hidden');
    linkModalError.textContent = '';
  }

  linkModalSubmit.disabled = true;
  const payload = {
    title: linkTitleInput.value.trim(),
    url: linkUrlInput.value.trim(),
    icon: selectedIcon,
  };

  try {
    if (editingLinkId === null) {
      const res = await apiFetch<{ link: LinkWithIcon }>('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      linksState.push(res.link);
      renderLinksList();
      closeLinkModal();
      showToast('Link added');
    } else {
      const res = await apiFetch<{ link: LinkWithIcon }>(
        `/api/links/${editingLinkId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      linksState = linksState.map((item) =>
        item.id === editingLinkId ? res.link : item,
      );
      renderLinksList();
      closeLinkModal();
      showToast('Link updated');
    }
  } catch (error) {
    if (linkModalError) {
      linkModalError.textContent =
        error instanceof Error ? error.message : 'Failed to save link.';
      linkModalError.classList.remove('hidden');
    }
  } finally {
    linkModalSubmit.disabled = false;
  }
});

// --- Edit / Delete Row Delegation ---
let pendingDeleteId: number | null = null;

linksListEl?.addEventListener('click', (event) => {
  const target = event.target as HTMLElement | null;
  const actionBtn = target?.closest<HTMLButtonElement>('button[data-action]');
  if (!actionBtn) return;

  const row = actionBtn.closest<HTMLElement>('[data-link-id]');
  const linkId = row ? Number(row.dataset.linkId) : NaN;
  const link = linksState.find((item) => item.id === linkId);
  if (!link) return;

  if (actionBtn.dataset.action === 'edit') {
    openLinkModal(link);
  } else if (actionBtn.dataset.action === 'delete') {
    pendingDeleteId = link.id;
    if (deleteLinkName) deleteLinkName.textContent = link.title;
    deleteModal?.showModal();
  }
});

deleteModalCancel?.addEventListener('click', () => {
  pendingDeleteId = null;
  deleteModal?.close();
});
deleteModal?.addEventListener('click', (event) => {
  if (event.target === deleteModal) {
    pendingDeleteId = null;
    deleteModal.close();
  }
});

deleteModalConfirm?.addEventListener('click', async () => {
  if (pendingDeleteId === null || !deleteModalConfirm) return;
  const targetId = pendingDeleteId;
  deleteModalConfirm.disabled = true;

  try {
    await apiFetch<{ ok: boolean }>(`/api/links/${targetId}`, {
      method: 'DELETE',
    });
    linksState = linksState.filter((item) => item.id !== targetId);
    renderLinksList();
    deleteModal?.close();
    pendingDeleteId = null;
    showToast('Link deleted');
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Failed to delete link.',
      'error',
    );
  } finally {
    deleteModalConfirm.disabled = false;
  }
});
