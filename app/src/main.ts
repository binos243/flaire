// Les imports ES sont exécutés dans l'ordre : supabase-global d'abord (window.supabase),
// puis l'ordre exact de l'ancien index.html (le moteur passe par engine-entry).
import './supabase-global';
import '../../js/config.js';
import '../../js/seed.js';
import '../../js/library.js';
import './engine-entry';
import '../../js/traits.js';
import '../../js/catalog.js';
import '../../js/tmdb.js';
import '../../js/cloud.js';
import '../../js/mesure.js';
import '../../js/data.js';
import '../../js/app.js';
