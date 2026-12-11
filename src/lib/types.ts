export interface Page {
  id: number;
  slug: string;
  name: string;
  bio: string;
  avatarFilename: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PageSummary extends Page {
  linkCount: number;
  totalClicks: number;
}

export interface LinkItem {
  id: number;
  pageId: number;
  title: string;
  url: string;
  icon: string;
  position: number;
  clicks: number;
  createdAt: string;
  updatedAt: string;
}

export interface LinkWithIcon extends LinkItem {
  iconSvg: string;
}

export interface IconSummary {
  name: string;
  svg: string;
}

export interface SessionPayload {
  u: string;
  exp: number;
}
