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
const totalClicksMetric = document.getElementById('total-clicks-metric');
const linksCountBadge = document.getElementById('links-count-badge');
const clicksBreakdown = document.getElementById('clicks-breakdown');
const reorderHint = document.getElementById('reorder-hint');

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
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>';
const PENCIL_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>';
const TRASH_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>';

function showToast(message: string, variant: 'success' | 'error' = 'success'): void {
  if (!toastRoot) return;
  const el = document.createElement('div');
  el.className = variant === 'error' ? 'toast toast-error' : 'toast';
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

function renderClicksBreakdown(): void {
  if (!clicksBreakdown) return;

  const ranked = [...linksState].sort(
    (a, b) => b.clicks - a.clicks || a.position - b.position,
  );
  const peak = Math.max(1, ...ranked.map((item) => item.clicks));

  if (ranked.length === 0) {
    clicksBreakdown.replaceChildren();
    return;
  }

  const fragment = document.createDocumentFragment();
  ranked.forEach((link, index) => {
    const row = document.createElement('div');
    row.className = 'grid grid-cols-[minmax(0,1fr)_48px] items-end gap-3';

    const column = document.createElement('div');
    column.className = 'min-w-0';

    const title = document.createElement('p');
    title.className = 'truncate text-[13px] text-ink-soft';
    title.textContent = link.title;

    const track = document.createElement('div');
    track.className = 'mt-2 h-[3px] w-full overflow-hidden rounded-full bg-ink/8';

    const fill = document.createElement('div');
    fill.className = `h-full rounded-full ${index === 0 ? 'bg-accent' : 'bg-ink/40'}`;
    fill.style.width = `${Math.round((link.clicks / peak) * 100)}%`;
    track.appendChild(fill);

    const count = document.createElement('p');
    count.className =
      'text-right font-mono text-[12px] tabular-nums text-ink-soft';
    count.textContent = String(link.clicks);

    column.append(title, track);
    row.append(column, count);
    fragment.appendChild(row);
  });
  clicksBreakdown.replaceChildren(fragment);
}

function updateMetrics(): void {
  const count = linksState.length;
  const clicks = linksState.reduce((sum, item) => sum + item.clicks, 0);
  if (totalClicksMetric) totalClicksMetric.textContent = String(clicks);
  if (linksCountBadge) linksCountBadge.textContent = String(count);
  if (linksEmptyState) {
    linksEmptyState.classList.toggle('hidden', count > 0);
  }
  if (reorderHint) {
    reorderHint.classList.toggle('sm:inline', count > 1);
  }
  renderClicksBreakdown();
}

function renderAvatarPreview(avatarFilename: string | null, name: string): void {
  if (!avatarPreviewWrap) return;
  avatarPreviewWrap.replaceChildren();

  if (avatarFilename) {
    const img = document.createElement('img');
    img.id = 'avatar-preview-img';
    img.src = `/uploads/${encodeURIComponent(avatarFilename)}`;
    img.alt = name;
    img.className = 'h-20 w-20 rounded-full object-cover';
    avatarPreviewWrap.appendChild(img);
    removeAvatarBtn?.classList.remove('hidden');
  } else {
    const fallback = document.createElement('div');
    fallback.id = 'avatar-preview-fallback';
    fallback.className =
      'flex h-20 w-20 items-center justify-center rounded-full bg-raised font-mono text-[22px] text-ink-soft';
    fallback.textContent = name.trim().charAt(0).toUpperCase() || 'B';
    avatarPreviewWrap.appendChild(fallback);
    removeAvatarBtn?.classList.add('hidden');
  }
}

function createLinkRowElement(link: LinkWithIcon, index: number): HTMLLIElement {
  const li = document.createElement('li');
  li.dataset.linkId = String(link.id);
  li.className = 'admin-link-row group';

  const dragBtn = document.createElement('button');
  dragBtn.type = 'button';
  dragBtn.setAttribute('aria-label', 'Drag to reorder');
  dragBtn.title = 'Drag to reorder';
  dragBtn.className = 'drag-handle';
  dragBtn.innerHTML = GRIP_SVG;

  const indexEl = document.createElement('span');
  indexEl.className =
    'w-5 shrink-0 font-mono text-[11px] text-ink-mute tabular-nums';
  indexEl.textContent = String(index + 1).padStart(2, '0');

  const iconBox = document.createElement('span');
  iconBox.className = 'link-icon';
  iconBox.innerHTML = link.iconSvg;

  const meta = document.createElement('div');
  meta.className = 'min-w-0 flex-1';

  const titleEl = document.createElement('p');
  titleEl.className = 'truncate text-[14px] font-medium text-ink';
  titleEl.textContent = link.title;

  const urlEl = document.createElement('p');
  urlEl.className = 'truncate font-mono text-[11px] text-ink-mute';
  urlEl.textContent = link.url;

  meta.append(titleEl, urlEl);

  const clicksEl = document.createElement('p');
  clicksEl.title = 'Clicks';
  clicksEl.className =
    'hidden w-12 shrink-0 text-right font-mono text-[12px] text-ink-soft tabular-nums sm:block';
  clicksEl.textContent = String(link.clicks);

  const actions = document.createElement('div');
  actions.className = 'flex shrink-0 items-center gap-1';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.dataset.action = 'edit';
  editBtn.setAttribute('aria-label', `Edit ${link.title}`);
  editBtn.title = 'Edit link';
  editBtn.className = 'row-action';
  editBtn.innerHTML = PENCIL_SVG;

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.dataset.action = 'delete';
  deleteBtn.setAttribute('aria-label', `Delete ${link.title}`);
  deleteBtn.title = 'Delete link';
  deleteBtn.className = 'row-action';
  deleteBtn.innerHTML = TRASH_SVG;

  actions.append(editBtn, deleteBtn);
  li.append(dragBtn, indexEl, iconBox, meta, clicksEl, actions);
  return li;
}

function renderLinksList(): void {
  if (!linksListEl) return;
  const fragment = document.createDocumentFragment();
  linksState.forEach((link, index) => {
    fragment.appendChild(createLinkRowElement(link, index));
  });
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
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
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
        renderLinksList();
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
      btn.setAttribute(
        'aria-pressed',
        String(btn.dataset.iconName === name),
      );
    }
  }
}

function renderIconPickerOptions(icons: IconSummary[]): void {
  if (!iconPickerGrid) return;
  iconPickerGrid.replaceChildren();

  if (icons.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'col-span-full py-4 text-center text-[12px] text-ink-mute';
    empty.textContent = 'No matching icons';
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
    btn.setAttribute('aria-pressed', String(item.name === selectedIcon));
    btn.className = 'icon-cell';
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
