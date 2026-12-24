/** Longest notification id the read API accepts. Broken-destination ids embed
 *  the destination URL, and the database allows 255 characters for it. */
export const MAX_NOTIFICATION_ID_LENGTH = 600;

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
