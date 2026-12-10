export interface Profile {
  id: number;
  name: string;
  bio: string;
  avatarFilename: string | null;
  updatedAt: string;
}

export interface LinkItem {
  id: number;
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
