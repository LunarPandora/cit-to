export type NotificationKind = 'pending' | 'expiring' | 'broken';

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  href: string;
  unread: boolean;
};

export type NotificationFeed = {
  items: NotificationItem[];
  unread: number;
};
