import * as React from 'npm:react@18.3.1'
import { Html, Head, Preview, Body, Container, Heading, Text, Button } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

type Data = { restaurantName?: string; reason?: string }

const Shell = ({ preview, title, children }: { preview: string; title: string; children: React.ReactNode }) => (
  <Html lang="nl"><Head /><Preview>{preview}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', color: '#202938' }}>
      <Container style={{ maxWidth: '520px', padding: '32px' }}>
        <Heading style={{ color: '#F26522' }}>{title}</Heading>
        {children}
        <Text>Dishloopr</Text>
      </Container>
    </Body>
  </Html>
)

const Approved = ({ restaurantName = 'je restaurant' }: Data) => (
  <Shell preview={`Je bent nu de eigenaar van ${restaurantName} op Dishloopr`} title="Claim goedgekeurd">
    <Text>Goed nieuws: je bent nu de geverifieerde eigenaar van {restaurantName} op Dishloopr.</Text>
    <Button href="https://dishloopr.com/eigenaar/vandaag?welcome=1" style={{ backgroundColor: '#F26522', color: '#ffffff', padding: '14px 20px', borderRadius: '6px' }}>Ga naar je dashboard</Button>
  </Shell>
)

const Rejected = ({ restaurantName = 'je restaurant', reason = '' }: Data) => (
  <Shell preview={`Je claim voor ${restaurantName} is niet goedgekeurd`} title="Claim afgewezen">
    <Text>We konden je claim voor {restaurantName} niet goedkeuren.</Text>
    <Text><b>Reden:</b> {reason}</Text>
    <Text>Vragen? Neem contact op via https://dishloopr.com/contact of info@dishloopr.com.</Text>
  </Shell>
)

const name = (data: Record<string, unknown>) => data.restaurantName || 'je restaurant'

export const approved = {
  component: Approved,
  subject: (data: Record<string, unknown>) => `Je claim voor ${name(data)} is goedgekeurd`,
  displayName: 'Restaurantclaim: goedgekeurd',
  previewData: { restaurantName: 'Voorbeeldrestaurant' },
} satisfies TemplateEntry

export const rejected = {
  component: Rejected,
  subject: (data: Record<string, unknown>) => `Je claim voor ${name(data)} is afgewezen`,
  displayName: 'Restaurantclaim: afgewezen',
  previewData: { restaurantName: 'Voorbeeldrestaurant', reason: 'Het bewijsstuk toont de naam van het restaurant niet.' },
} satisfies TemplateEntry
