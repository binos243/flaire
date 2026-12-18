// Les imports ES sont exécutés dans l'ordre : supabase-global d'abord (window.supabase),
// puis l'ordre exact de l'ancien index.html (le moteur passe par engine-entry).
import './supabase-global';
import './legacy/config.js';
import './legacy/seed.js';
import './legacy/library.js';
import './engine-entry';
import './legacy/traits.js';
import './legacy/catalog.js';
import './legacy/adn.js';
import './legacy/tmdb.js';
import './legacy/cloud.js';
import './legacy/mesure.js';
import './legacy/data.js';
import './legacy/app.js';

import { monterIlots } from './ilots';
import { surveillerVersion } from './version';

monterIlots();
surveillerVersion();
