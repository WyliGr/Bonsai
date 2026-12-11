import Sortable from 'sortablejs';
import type {
  IconSummary,
  LinkWithIcon,
  Page,
  PageSummary,
} from '../lib/types';

interface AdminBootstrap {
  pages: PageSummary[];
  activePage: Page;
  links: LinkWithIcon[];
  curatedIcons: IconSummary[];
  origin: string;
}

const dataEl = document.getElementById('bonsai-admin-data');
const bootstrap: AdminBootstrap = dataEl?.textContent
  ? (JSON.parse(dataEl.textContent) as AdminBootstrap)
  : {
      pages: [],
      activePage: {
        id: 1,
        slug: 'home',
        name: 'Bonsai',
        bio: '',
        avatarFilename: null,
        isDefault: true,
        createdAt: '',
        updatedAt: '',
      },
      links: [],
      curatedIcons: [],
      origin: window.location.origin,
    };

let pagesState: PageSummary[] = [...bootstrap.pages];
let activePage: Page = bootstrap.activePage;
let linksState: LinkWithIcon[] = [...bootstrap.links];
let pageSwitchSeq = 0;

const curatedIcons: IconSummary[] = bootstrap.curatedIcons;
const siteOrigin = bootstrap.origin || window.location.origin;

const iconSvgCache = new Map<string, string>(
  curatedIcons.map((item) => [item.name, item.svg]),
);
function cacheLinkIcons(links: LinkWithIcon[]): void {
  for (const link of links) {
    if (!iconSvgCache.has(link.icon)) {
      iconSvgCache.set(link.icon, link.iconSvg);
    }
  }
}
cacheLinkIcons(linksState);

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

// DOM refs
const logoutBtn = document.getElementById('logout-btn') as HTMLButtonElement | null;
const sidebarPagesList = document.getElementById(
  'sidebar-pages-list',
) as HTMLUListElement | null;
const newPageBtn = document.getElementById('new-page-btn') as HTMLButtonElement | null;
const mobilePageSelect = document.getElementById(
  'mobile-page-select',
) as HTMLSelectElement | null;
const mobileNewPageBtn = document.getElementById(
  'mobile-new-page-btn',
) as HTMLButtonElement | null;
const sidebarViewPageLink = document.getElementById(
  'sidebar-view-page-link',
) as HTMLAnchorElement | null;

const activePageEyebrow = document.getElementById('active-page-eyebrow');
const activePageHeading = document.getElementById('active-page-heading');
const copyPageUrlBtn = document.getElementById(
  'copy-page-url-btn',
) as HTMLButtonElement | null;
const copyPageUrlLabel = document.getElementById('copy-page-url-label');
const setDefaultPageBtn = document.getElementById(
  'set-default-page-btn',
) as HTMLButtonElement | null;
const deletePageBtn = document.getElementById(
  'delete-page-btn',
) as HTMLButtonElement | null;

const totalClicksMetric = document.getElementById('total-clicks-metric');
const totalLinksSubtitle = document.getElementById('total-links-subtitle');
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
const profileSlugInput = document.getElementById(
  'profile-slug-input',
) as HTMLInputElement | null;
const profileSlugHint = document.getElementById('profile-slug-hint');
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

const pageModal = document.getElementById('page-modal') as HTMLDialogElement | null;
const pageModalForm = document.getElementById(
  'page-modal-form',
) as HTMLFormElement | null;
const pageModalClose = document.getElementById('page-modal-close');
const pageModalCancel = document.getElementById('page-modal-cancel');
const pageModalSubmit = document.getElementById(
  'page-modal-submit',
) as HTMLButtonElement | null;
const pageModalError = document.getElementById('page-modal-error');
const pageNameInput = document.getElementById(
  'page-name-input',
) as HTMLInputElement | null;
const pageSlugInput = document.getElementById(
  'page-slug-input',
) as HTMLInputElement | null;
const pageBioInput = document.getElementById(
  'page-bio-input',
) as HTMLTextAreaElement | null;

const deletePageModal = document.getElementById(
  'delete-page-modal',
) as HTMLDialogElement | null;
const deletePageName = document.getElementById('delete-page-name');
const deletePageSlug = document.getElementById('delete-page-slug');
const deletePageDefaultNote = document.getElementById('delete-page-default-note');
const deletePageModalCancel = document.getElementById('delete-page-modal-cancel');
const deletePageModalConfirm = document.getElementById(
  'delete-page-modal-confirm',
) as HTMLButtonElement | null;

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

function getPublicPath(page: Page): string {
  return page.isDefault ? '/' : `/${page.slug}`;
}

function syncAdminUrlAndTitle(): void {
  const nextUrl = `/admin?page=${encodeURIComponent(activePage.slug)}`;
  window.history.replaceState(null, '', nextUrl);
  document.title = `Admin · ${activePage.name}`;
}

function updateSlugHint(slugValue: string): void {
  if (!profileSlugHint) return;
  if (activePage.isDefault) {
    profileSlugHint.textContent = 'Also served at / (home page)';
  } else {
    const clean = slugValue.trim().toLowerCase() || activePage.slug;
    profileSlugHint.textContent = `Public URL: /${clean}`;
  }
}

function renderPagesNav(): void {
  if (sidebarPagesList) {
    const fragment = document.createDocumentFragment();
    for (const p of pagesState) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.pageId = String(p.id);
      btn.className = 'sidebar-page-btn group';
      if (p.id === activePage.id) {
        btn.setAttribute('aria-current', 'page');
      }

      const meta = document.createElement('div');
      meta.className = 'min-w-0 flex-1';

      const nameEl = document.createElement('p');
      nameEl.className = 'truncate text-[13px] font-medium text-ink';
      nameEl.textContent = p.name;

      const slugRow = document.createElement('p');
      slugRow.className =
        'mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-ink-mute';

      const slugSpan = document.createElement('span');
      slugSpan.className = 'truncate';
      slugSpan.textContent = `/${p.slug}`;
      slugRow.appendChild(slugSpan);

      if (p.isDefault) {
        const badge = document.createElement('span');
        badge.className =
          'shrink-0 rounded border border-ink/12 px-1 text-[10px] leading-4 text-accent';
        badge.textContent = '/';
        slugRow.appendChild(badge);
      }

      meta.append(nameEl, slugRow);

      const clicksEl = document.createElement('span');
      clicksEl.title = 'Total clicks';
      clicksEl.className =
        'shrink-0 font-mono text-[11px] tabular-nums text-ink-mute';
      clicksEl.textContent = String(p.totalClicks);

      btn.append(meta, clicksEl);
      li.appendChild(btn);
      fragment.appendChild(li);
    }
    sidebarPagesList.replaceChildren(fragment);
  }

  if (mobilePageSelect) {
    const fragment = document.createDocumentFragment();
    for (const p of pagesState) {
      const option = document.createElement('option');
      option.value = String(p.id);
      option.selected = p.id === activePage.id;
      option.textContent = `${p.name} (/${p.slug})${p.isDefault ? ' · /' : ''}`;
      fragment.appendChild(option);
    }
    mobilePageSelect.replaceChildren(fragment);
  }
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
  if (totalLinksSubtitle) {
    totalLinksSubtitle.textContent =
      count === 0
        ? 'No links yet'
        : count === 1
          ? 'across 1 link'
          : `across ${count} links`;
  }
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

function renderActivePage(): void {
  const publicPath = getPublicPath(activePage);

  if (activePageEyebrow) {
    activePageEyebrow.textContent = activePage.isDefault
      ? 'Home page · /'
      : 'Custom page';
  }
  if (activePageHeading) {
    activePageHeading.textContent = activePage.name;
  }
  if (copyPageUrlLabel) {
    copyPageUrlLabel.textContent = publicPath;
  }
  if (sidebarViewPageLink) {
    sidebarViewPageLink.href = publicPath;
  }
  if (setDefaultPageBtn) {
    setDefaultPageBtn.classList.toggle('hidden', activePage.isDefault);
  }
  if (deletePageBtn) {
    deletePageBtn.classList.toggle('hidden', pagesState.length <= 1);
  }

  renderAvatarPreview(activePage.avatarFilename, activePage.name);

  if (profileNameInput) profileNameInput.value = activePage.name;
  if (profileSlugInput) profileSlugInput.value = activePage.slug;
  if (profileBioInput) profileBioInput.value = activePage.bio;
  if (bioCharCount) bioCharCount.textContent = `${activePage.bio.length}/300`;
  updateSlugHint(activePage.slug);

  renderLinksList();
  renderPagesNav();
  syncAdminUrlAndTitle();
}

async function selectPage(pageId: number): Promise<void> {
  const seq = ++pageSwitchSeq;
  try {
    const res = await apiFetch<{ page: Page; links: LinkWithIcon[] }>(
      `/api/pages/${pageId}`,
    );
    if (seq !== pageSwitchSeq) {
      return;
    }

    activePage = res.page;
    linksState = res.links;
    cacheLinkIcons(linksState);

    const linkCount = linksState.length;
    const totalClicks = linksState.reduce((sum, item) => sum + item.clicks, 0);
    pagesState = pagesState.map((item) =>
      item.id === res.page.id
        ? { ...res.page, linkCount, totalClicks }
        : item,
    );

    closeLinkModal();
    deleteModal?.close();
    pendingDeleteId = null;

    renderActivePage();
  } catch (error) {
    if (seq === pageSwitchSeq) {
      showToast(
        error instanceof Error ? error.message : 'Failed to load page.',
        'error',
      );
      renderPagesNav();
    }
  }
}

// --- Sidebar & Mobile Page Switching ---
sidebarPagesList?.addEventListener('click', (event) => {
  const target = event.target as HTMLElement | null;
  const btn = target?.closest<HTMLButtonElement>('button[data-page-id]');
  if (!btn) return;
  const pageId = Number(btn.dataset.pageId);
  if (!Number.isInteger(pageId) || pageId <= 0 || pageId === activePage.id) {
    return;
  }
  void selectPage(pageId);
});

mobilePageSelect?.addEventListener('change', () => {
  const pageId = Number(mobilePageSelect.value);
  if (!Number.isInteger(pageId) || pageId <= 0 || pageId === activePage.id) {
    return;
  }
  void selectPage(pageId);
});

// --- Copy Page URL ---
copyPageUrlBtn?.addEventListener('click', async () => {
  const fullUrl = `${siteOrigin}${getPublicPath(activePage)}`;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(fullUrl);
      showToast(`Copied ${fullUrl}`);
    } else {
      showToast(fullUrl);
    }
  } catch {
    showToast('Unable to copy URL to clipboard.', 'error');
  }
});

// --- Set Default Page ---
setDefaultPageBtn?.addEventListener('click', async () => {
  const targetId = activePage.id;
  setDefaultPageBtn.disabled = true;
  try {
    const res = await apiFetch<{ page: Page; pages: PageSummary[] }>(
      `/api/pages/${targetId}/default`,
      { method: 'POST' },
    );
    pagesState = res.pages;
    if (activePage.id === targetId) {
      activePage = res.page;
    }
    renderActivePage();
    showToast(`/${res.page.slug} is now the home page (/)`);
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Failed to update default page.',
      'error',
    );
  } finally {
    setDefaultPageBtn.disabled = false;
  }
});

// --- New Page Modal ---
let slugManuallyEdited = false;

function slugifyName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

function openPageModal(): void {
  if (!pageModal || !pageNameInput || !pageSlugInput || !pageBioInput) return;
  slugManuallyEdited = false;
  pageNameInput.value = '';
  pageSlugInput.value = '';
  pageBioInput.value = '';
  if (pageModalError) {
    pageModalError.classList.add('hidden');
    pageModalError.textContent = '';
  }
  pageModal.showModal();
  pageNameInput.focus();
}

function closePageModal(): void {
  pageModal?.close();
}

newPageBtn?.addEventListener('click', openPageModal);
mobileNewPageBtn?.addEventListener('click', openPageModal);
pageModalClose?.addEventListener('click', closePageModal);
pageModalCancel?.addEventListener('click', closePageModal);
pageModal?.addEventListener('click', (event) => {
  if (event.target === pageModal) closePageModal();
});

pageNameInput?.addEventListener('input', () => {
  if (!slugManuallyEdited && pageSlugInput) {
    pageSlugInput.value = slugifyName(pageNameInput.value);
  }
});

pageSlugInput?.addEventListener('input', () => {
  slugManuallyEdited = true;
});

pageModalForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!pageNameInput || !pageSlugInput || !pageBioInput || !pageModalSubmit) {
    return;
  }

  if (pageModalError) {
    pageModalError.classList.add('hidden');
    pageModalError.textContent = '';
  }

  pageModalSubmit.disabled = true;
  pageModalSubmit.textContent = 'Creating…';

  try {
    const res = await apiFetch<{
      page: Page;
      links: LinkWithIcon[];
      pages: PageSummary[];
    }>('/api/pages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: pageNameInput.value.trim(),
        slug: pageSlugInput.value.trim().toLowerCase(),
        bio: pageBioInput.value.trim(),
      }),
    });

    pageSwitchSeq += 1;
    pagesState = res.pages;
    activePage = res.page;
    linksState = res.links;
    closePageModal();
    renderActivePage();
    showToast(`Created /${res.page.slug}`);
  } catch (error) {
    if (pageModalError) {
      pageModalError.textContent =
        error instanceof Error ? error.message : 'Failed to create page.';
      pageModalError.classList.remove('hidden');
    }
  } finally {
    pageModalSubmit.disabled = false;
    pageModalSubmit.textContent = 'Create page';
  }
});

// --- Delete Page Modal ---
let pendingDeletePageId: number | null = null;

deletePageBtn?.addEventListener('click', () => {
  if (!deletePageModal) return;
  pendingDeletePageId = activePage.id;
  if (deletePageName) deletePageName.textContent = activePage.name;
  if (deletePageSlug) deletePageSlug.textContent = `/${activePage.slug}`;
  if (deletePageDefaultNote) {
    deletePageDefaultNote.classList.toggle('hidden', !activePage.isDefault);
  }
  deletePageModal.showModal();
});

deletePageModalCancel?.addEventListener('click', () => {
  pendingDeletePageId = null;
  deletePageModal?.close();
});
deletePageModal?.addEventListener('click', (event) => {
  if (event.target === deletePageModal) {
    pendingDeletePageId = null;
    deletePageModal.close();
  }
});

deletePageModalConfirm?.addEventListener('click', async () => {
  if (pendingDeletePageId === null || !deletePageModalConfirm) return;
  const targetId = pendingDeletePageId;
  deletePageModalConfirm.disabled = true;

  try {
    const res = await apiFetch<{ ok: boolean; id: number; pages: PageSummary[] }>(
      `/api/pages/${targetId}`,
      { method: 'DELETE' },
    );
    pagesState = res.pages;
    deletePageModal?.close();
    pendingDeletePageId = null;

    const fallbackPage =
      pagesState.find((p) => p.isDefault) ?? pagesState[0];
    if (fallbackPage) {
      await selectPage(fallbackPage.id);
    }
    showToast('Page deleted');
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Failed to delete page.',
      'error',
    );
  } finally {
    deletePageModalConfirm.disabled = false;
  }
});

// --- Logout ---
logoutBtn?.addEventListener('click', async () => {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } finally {
    window.location.assign('/admin/login');
  }
});

// --- Profile Bio char count & Slug preview ---
profileBioInput?.addEventListener('input', () => {
  if (bioCharCount && profileBioInput) {
    bioCharCount.textContent = `${profileBioInput.value.length}/300`;
  }
});

profileSlugInput?.addEventListener('input', () => {
  updateSlugHint(profileSlugInput.value);
});

// --- Page Profile & Slug Save ---
profileForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (
    !profileNameInput ||
    !profileSlugInput ||
    !profileBioInput ||
    !profileSaveBtn
  ) {
    return;
  }

  const targetPageId = activePage.id;
  profileSaveBtn.disabled = true;
  profileSaveBtn.textContent = 'Saving…';

  try {
    const res = await apiFetch<{ page: Page; pages: PageSummary[] }>(
      `/api/pages/${targetPageId}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileNameInput.value.trim(),
          slug: profileSlugInput.value.trim().toLowerCase(),
          bio: profileBioInput.value.trim(),
        }),
      },
    );

    pagesState = res.pages;
    if (activePage.id === targetPageId) {
      activePage = res.page;
      renderActivePage();
    } else {
      renderPagesNav();
    }
    showToast('Page saved');
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Failed to save page.',
      'error',
    );
  } finally {
    profileSaveBtn.disabled = false;
    profileSaveBtn.textContent = 'Save page';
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

  const targetPageId = activePage.id;
  const formData = new FormData();
  formData.append('avatar', file);

  try {
    const res = await apiFetch<{ page: Page; pages: PageSummary[] }>(
      `/api/pages/${targetPageId}/avatar`,
      {
        method: 'POST',
        body: formData,
      },
    );
    pagesState = res.pages;
    if (activePage.id === targetPageId) {
      activePage = res.page;
      renderAvatarPreview(res.page.avatarFilename, res.page.name);
    }
    renderPagesNav();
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
  const targetPageId = activePage.id;
  removeAvatarBtn.disabled = true;
  try {
    const res = await apiFetch<{ page: Page; pages: PageSummary[] }>(
      `/api/pages/${targetPageId}/avatar`,
      {
        method: 'DELETE',
      },
    );
    pagesState = res.pages;
    if (activePage.id === targetPageId) {
      activePage = res.page;
      renderAvatarPreview(null, res.page.name);
    }
    renderPagesNav();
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
      const targetPageId = activePage.id;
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
        const res = await apiFetch<{ links: LinkWithIcon[] }>(
          `/api/pages/${targetPageId}/links/reorder`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderedIds: nextOrder }),
          },
        );
        if (activePage.id === targetPageId) {
          linksState = res.links;
          renderLinksList();
        }
        showToast('Order updated');
      } catch (error) {
        if (activePage.id === targetPageId) {
          renderLinksList();
        }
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
    for (const btn of iconPickerGrid.querySelectorAll<HTMLButtonElement>(
      'button[data-icon-name]',
    )) {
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

  const targetPageId = activePage.id;
  linkModalSubmit.disabled = true;
  const payload = {
    title: linkTitleInput.value.trim(),
    url: linkUrlInput.value.trim(),
    icon: selectedIcon,
  };

  try {
    if (editingLinkId === null) {
      const res = await apiFetch<{ link: LinkWithIcon; pages: PageSummary[] }>(
        `/api/pages/${targetPageId}/links`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      pagesState = res.pages;
      if (activePage.id === targetPageId) {
        linksState.push(res.link);
        cacheLinkIcons([res.link]);
        renderLinksList();
      }
      renderPagesNav();
      closeLinkModal();
      showToast('Link added');
    } else {
      const targetLinkId = editingLinkId;
      const res = await apiFetch<{ link: LinkWithIcon }>(
        `/api/pages/${targetPageId}/links/${targetLinkId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      if (activePage.id === targetPageId) {
        linksState = linksState.map((item) =>
          item.id === targetLinkId ? res.link : item,
        );
        cacheLinkIcons([res.link]);
        renderLinksList();
      }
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

// --- Edit / Delete Link Row Delegation ---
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
  const targetPageId = activePage.id;
  const targetId = pendingDeleteId;
  deleteModalConfirm.disabled = true;

  try {
    const res = await apiFetch<{ ok: boolean; id: number; pages: PageSummary[] }>(
      `/api/pages/${targetPageId}/links/${targetId}`,
      {
        method: 'DELETE',
      },
    );
    pagesState = res.pages;
    if (activePage.id === targetPageId) {
      linksState = linksState.filter((item) => item.id !== targetId);
      renderLinksList();
    }
    renderPagesNav();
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
