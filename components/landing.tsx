'use client';

import { motion } from 'motion/react';
import Link from 'next/link';
import { ArrowRight, CalendarClock, Layers, ShieldCheck } from 'lucide-react';

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

const FEATURES = [
  {
    icon: Layers,
    title: 'Readable aliases',
    body: 'cit.to/openhouse beats a 140-character Drive link on a poster, a slide or a WhatsApp message.',
  },
  {
    icon: CalendarClock,
    title: 'Dates that do the work',
    body: 'Set a start and end date once. Registration links close themselves instead of collecting stale responses.',
  },
  {
    icon: ShieldCheck,
    title: 'One place to retire links',
    body: 'See every alias, who created it and when it expires — then delete the ones nobody should follow.',
  },
];

export function Landing({
  demoLinks,
  demoSource,
}: {
  demoLinks: { alias: string; value: string }[];
  demoSource: boolean;
}) {
  return (
    <main className="min-h-dvh">
      <section className="relative overflow-hidden bg-brand-700 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 15%, rgba(255,255,255,0.55) 0, transparent 40%), radial-gradient(circle at 85% 0%, rgba(255,255,255,0.35) 0, transparent 35%)',
          }}
        />

        <div className="relative mx-auto flex max-w-6xl flex-col gap-14 px-6 py-16 lg:flex-row lg:items-center lg:py-24">
          <motion.div
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.08 } } }}
            className="max-w-xl"
          >
            <motion.img
              variants={fadeUp}
              src="/images/CIT-Logo-landscape-white.png"
              alt="Calvin Institute of Technology"
              className="h-11 w-auto"
            />

            <motion.h1
              variants={fadeUp}
              className="mt-8 font-display text-4xl leading-[1.05] text-balance sm:text-5xl"
            >
              One short link for everything at Calvin.
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="mt-5 max-w-md text-base leading-relaxed text-white/75"
            >
              Turn long forms, PDFs and campaign URLs into links people can actually read.
              Schedule them, set an expiry, and retire them without reprinting the flyer.
            </motion.p>

            <motion.div variants={fadeUp} className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-medium text-brand-700 shadow-lg shadow-brand-900/30 transition hover:-translate-y-0.5 hover:shadow-xl"
              >
                Open the dashboard
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/10"
              >
                Sign in
              </Link>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 26, rotate: -1 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ delay: 0.15, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md lg:ml-auto"
          >
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
              <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">Resolving</p>
              <p className="mt-3 font-mono text-sm">
                <span className="text-white/50">cit.to/</span>
                <span className="text-white">daftartm</span>
              </p>
              <div className="my-4 h-px bg-white/15" />
              <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">Destination</p>
              <p className="mt-2 break-all text-sm leading-relaxed text-white/80">
                docs.google.com/forms/d/e/1FAIpQLScL7oVh…/viewform
              </p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs text-emerald-200 ring-1 ring-emerald-300/30">
                <span className="size-1.5 rounded-full bg-emerald-300" />
                302 redirect · active since Sep 2022
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: index * 0.06, duration: 0.35 }}
                className="rounded-2xl border border-line bg-surface p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-4 font-display text-lg text-ink">{feature.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{feature.body}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {demoSource && demoLinks.length > 0 ? (
        <section className="mx-auto max-w-6xl px-6 pb-16">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg text-ink">Try a sample alias</h2>
                <p className="mt-1 text-sm text-ink-soft">
                  This build runs on demo data, so these resolve from seeded fixtures.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="text-sm font-medium text-brand-700 hover:underline"
              >
                Look inside →
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {demoLinks.map((link) => (
                <Link
                  key={link.alias}
                  href={`/${link.alias}`}
                  className="rounded-full border border-line bg-canvas px-3.5 py-1.5 font-mono text-xs text-ink transition hover:border-brand-200 hover:text-brand-700"
                >
                  cit.to/{link.alias}
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <footer className="border-t border-line bg-surface px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Calvin Institute of Technology</p>
          <p>cit.to — short links for campus</p>
        </div>
      </footer>
    </main>
  );
}
