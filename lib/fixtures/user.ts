import type { SessionUser } from '../session-token';

export const DEMO_USER: SessionUser = {
  sub: 'demo-1',
  email: 'demo@calvin.ac.id',
  name: 'Demo Administrator',
  provider: 'demo',
  role: 'Administrator',
  userId: 1,
};

export const DEMO_STATS = {
  code: 'DEMO-001',
  academicRole: 'Staff',
  academicMajor: 'Information Technology',
};
