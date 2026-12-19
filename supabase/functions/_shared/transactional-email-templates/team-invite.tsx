import * as React from 'npm:react@18.3.1'
import { Html, Head, Preview, Body, Container, Heading, Text, Button } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const TeamInvite = ({ restaurantName = 'een restaurant', email = '', loginUrl = 'https://dishloopr.com/login?redirect=%2Feigenaar' }: { restaurantName?: string; email?: string; loginUrl?: string }) => (
  <Html lang="nl"><Head /><Preview>Je bent uitgenodigd voor het team van {restaurantName}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', color: '#202938' }}>
      <Container style={{ maxWidth: '520px', padding: '32px' }}>
        <Heading style={{ color: '#F26522' }}>Help mee met {restaurantName}</Heading>
        <Text>De eigenaar van {restaurantName} heeft je uitgenodigd om mee te helpen op Dishloopr. Als teamlid beheer je het menu, de foto's en het profiel, beantwoord je reviews en bekijk je de resultaten.</Text>
        <Text>Log in of maak een account aan met dit e-mailadres: {email}. Daarna staat het restaurant in je dashboard.</Text>
        <Button href={loginUrl} style={{ backgroundColor: '#F26522', color: '#ffffff', padding: '14px 20px', borderRadius: '6px' }}>Naar je dashboard</Button>
        <Text>Ken je dit restaurant niet? Negeer deze e-mail. Er gebeurt dan niets.</Text>
        <Text>Vragen? Neem contact op via info@dishloopr.com.</Text><Text>Dishloopr</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: TeamInvite,
  subject: (data: Record<string, unknown>) => `Je bent uitgenodigd voor het team van ${data.restaurantName || 'een restaurant'} op Dishloopr`,
  displayName: 'Team: uitnodiging',
  previewData: { restaurantName: 'Voorbeeldrestaurant', email: 'collega@voorbeeld.nl' },
} satisfies TemplateEntry
