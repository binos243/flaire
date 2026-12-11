import { render } from 'preact';
import { EmplacementPub } from './EmplacementPub';

export function monterIlots(): void {
  const racine = document.getElementById('ilots');
  if (racine) render(<EmplacementPub />, racine);
}
