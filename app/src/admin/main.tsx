import { render } from 'preact';
import { App } from './app';
import './admin.css';

const racine = document.getElementById('admin');
if (racine) render(<App />, racine);
