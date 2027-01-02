import * as React from 'npm:react@18.3.1'
import { Html, Head, Preview, Body, Container, Heading, Text, Link } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

type Data = { restaurantName?: string; removed?: boolean; reason?: string }

const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Html lang="nl"><Head /><Preview>{title}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', color: '#202938' }}>
      <Container style={{ maxWidth: '520px', padding: '32px' }}>
        <Heading style={{ color: '#F26522' }}>{title}</Heading>
        {children}
        <Text>Lees <Link href="https://dishloopr.com/zo-werken-reviews">hoe we met reviews omgaan</Link>. Niet mee eens? Mail naar info@dishloopr.com, dan kijken we er opnieuw naar.</Text>
        <Text>Dishloopr</Text>
      </Container>
    </Body>
  </Html>
)

// To whoever reported the review. Never names the author.
const Reported = ({ restaurantName = 'het restaurant', removed = false, reason = '' }: Data) => (
  <Shell title={removed ? 'De review is weggehaald' : 'De review blijft staan'}>
    <Text>Je meldde een review bij {restaurantName}. We hebben hem bekeken.</Text>
    {removed
      ? <Text>De review is weggehaald. <b>Reden:</b> {reason}.</Text>
      : <Text>De review past binnen onze regels en blijft staan. Een negatieve ervaring is op zichzelf geen reden om een review weg te halen. Het restaurant kan er wel openbaar op reageren.</Text>}
  </Shell>
)

// To the author. Never says who reported it.
const Removed = ({ restaurantName = 'het restaurant', reason = '' }: Data) => (
  <Shell title="Je review is weggehaald">
    <Text>Je review bij {restaurantName} staat niet meer op Dishloopr.</Text>
    <Text><b>Reden:</b> {reason}.</Text>
    <Text>Een review wordt nooit weggehaald omdat hij negatief is.</Text>
  </Shell>
)

const name = (data: Record<string, unknown>) => data.restaurantName || 'het restaurant'
const example = { restaurantName: 'Voorbeeldrestaurant', removed: true, reason: 'Persoonsgegevens van iemand' }

export const reported = {
  component: Reported,
  subject: (data: Record<string, unknown>) => `Je melding over een review bij ${name(data)}`,
  displayName: 'Review: besluit voor de melder',
  previewData: example,
} satisfies TemplateEntry

export const removed = {
  component: Removed,
  subject: (data: Record<string, unknown>) => `Je review bij ${name(data)} is weggehaald`,
  displayName: 'Review: weggehaald, aan de schrijver',
  previewData: example,
} satisfies TemplateEntry
