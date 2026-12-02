import { Button, Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'

import { adsMapPath } from '@/lib/adsMap'
import { adCounts, adStateLabels, timeZone } from '@/lib/blockStatus'
import { openPostsCount } from '@/lib/postStatus'
import { readersToday } from '@/lib/readersToday'
import { statsPath } from '@/lib/stats'
import { serviceStatus } from '@/lib/readings'
import type { Staff } from '@/payload-types'

import { Icon } from './icons'
import { StartReaders } from './StartReaders'
import styles from './StartScreen.module.css'

const longDate = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format

// The row's colour square per state: quiet for what is fine, amber for what ends soon.
const rowTone = { onSite: 'ok', endsSoon: 'warn', startsSoon: 'info', inactive: 'off' } as const

function More({ href, label }: { href: string; label: string }) {
  return (
    <Link className={styles.more} href={href} prefetch={false}>
      {label} <Icon name="arrow" size={14} />
    </Link>
  )
}

function Service(props: {
  icon: 'sun' | 'dollar'
  name: string
  source: string
  readAt?: string | null
  now: Date
}) {
  const { down, time } = serviceStatus(props.readAt, props.now)
  return (
    <section className={`${styles.card} ${down ? styles.alert : ''}`}>
      <div className={styles.service}>
        <span className={styles.serviceIcon}>
          <Icon name={props.icon} size={20} />
        </span>
        <span className={styles.serviceName}>
          <b>{props.name}</b>
          <small>{props.source}</small>
        </span>
      </div>
      <div className={`${styles.band} ${down ? styles.bad : styles.good}`}>
        <Icon name={down ? 'alert' : 'check'} size={20} />
        <b>{down ? 'Caído' : 'Funciona'}</b>
        {time && <span>{down ? `desde ${time}` : time}</span>}
      </div>
    </section>
  )
}

/** The admin's start screen (#104) in place of Payload's dashboard: readers on the left, what needs a look on the right. */
export async function StartScreen({ initPageResult: { req } }: AdminViewServerProps) {
  const { payload } = req
  const user = req.user as Staff
  const admin = payload.config.routes.admin
  const now = new Date()
  const [blocks, drafts, readings, readers] = await Promise.all([
    payload.find({
      collection: 'blocks',
      where: { type: { in: ['ad', 'promo'] } },
      select: { type: true, active: true, startDate: true, endDate: true },
      pagination: false,
      depth: 0,
    }),
    openPostsCount(payload),
    payload.findGlobal({ slug: 'readings', depth: 0 }),
    readersToday(payload, now),
  ])
  const ads = adCounts(blocks.docs, now)
  const today = longDate(now).replace(',', '')

  return (
    <Gutter className={styles.screen}>
      <header className={styles.head}>
        <div>
          <h1>Hola, {user.name.split(' ')[0]}</h1>
          <p className={styles.date}>{today[0].toUpperCase() + today.slice(1)}</p>
        </div>
        <div className={styles.actions}>
          <Button
            el="link"
            icon={<Icon name="plus" size={16} />}
            iconPosition="left"
            margin={false}
            url={`${admin}/collections/posts/create`}
          >
            Nueva nota
          </Button>
          <Button
            buttonStyle="secondary"
            el="anchor"
            icon={<Icon name="external" size={16} />}
            iconPosition="left"
            margin={false}
            newTab
            url="/"
          >
            Ver el sitio
          </Button>
        </div>
      </header>

      <div className={styles.cols}>
        <StartReaders readers={readers} statsUrl={`${admin}${statsPath}`} />
        <div className={styles.side}>
          <section className={`${styles.card} ${ads.endsToday ? styles.alert : ''}`}>
            <div className={styles.cardHead}>
              <h2>
                <Icon name="map" size={16} />
                Publicidad
              </h2>
              <More href={`${admin}${adsMapPath}`} label="Revisar" />
            </div>
            <ul className={styles.states}>
              {(Object.keys(adStateLabels) as (keyof typeof adStateLabels)[]).map((state) => (
                <li className={state === 'onSite' ? styles.muted : undefined} key={state}>
                  <i className={`${styles.square} ${styles[rowTone[state]]}`} />
                  <span>{adStateLabels[state]}</span>
                  <b>{ads[state]}</b>
                </li>
              ))}
            </ul>
          </section>
          {/* Same-height rows: Borradores, Clima and Dólar. */}
          <div className={styles.trio}>
            <section className={styles.card}>
              <div className={styles.cardHead}>
                <h2>
                  <Icon name="doc" size={16} />
                  Borradores
                </h2>
              </div>
              <div className={styles.count}>
                <b>{drafts}</b>
                <More href={`${admin}/collections/posts`} label="Ver" />
              </div>
            </section>
            <Service
              icon="sun"
              name="Clima"
              now={now}
              readAt={readings.weather?.readAt}
              source="SMN"
            />
            <Service
              icon="dollar"
              name="Dólar"
              now={now}
              readAt={readings.dollar?.readAt}
              source="DolarApi"
            />
          </div>
        </div>
      </div>
    </Gutter>
  )
}
