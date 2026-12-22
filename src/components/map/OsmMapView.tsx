import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ViewStyle, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { Fonts } from '../../theme/typography';

export type OsmMarkerPopup = {
  title:              string;
  statusLabel:        string;
  statusColor:        string;
  updatedLabel:       string;  // horodatage exact ("Mis à jour à 14:32")
  connectionLabel:    string;  // "En ligne" / "Hors ligne" (voir isDeviceOffline dans utils/formatters.ts)
  connectionOk:       boolean;
  batteryPercent:     number;  // valeur brute réelle — sert à la fois à la jauge d'en-tête et à la grille
  batteryColor:       string;
  batteryStateLabel:  string;  // qualificatif seul ("Bon" / "Faible" / "Critique"), combiné au % dans la grille
  lastActivityLabel:  string;  // "il y a 3 min" — grille
  speedLabel:         string;
  kmTodayLabel:       string;
  // Signal réseau (barres) et satellites GPS — absents tant que le firmware
  // du traceur ne les envoie pas (champ optionnel côté trame), pas de valeur
  // inventée : la tuile correspondante n'est simplement pas affichée.
  signalPercent?:     number;  // 0-100, déjà normalisé côté firmware
  signalColor?:       string;
  satelliteCount?:    number;
  addressLabel?:      string;  // adresse géocodée (async) — absent tant que la résolution n'a pas abouti
};

export type OsmMarker = {
  id: string;
  latitude: number;
  longitude: number;
  heading?: number;    // en degrés, 0 = nord (réservé pour usage futur)
  color?: string;       // couleur du badge/label
  label?: string;       // texte affiché sous le marqueur (nom du véhicule)
  hasAlarm?: boolean;   // affiche un anneau pulsé si true
  selected?: boolean;   // affiche un anneau de sélection sur le marqueur
  icon?: 'vehicle' | 'user'; // 'user' = pastille "vous êtes ici" (position du téléphone)
  popup?: OsmMarkerPopup;    // si fourni, une popup Leaflet est ancrée sur ce marqueur
};

export type OsmPolyline = {
  id: string;
  coords: { latitude: number; longitude: number }[];
  color?: string;
  weight?: number;
  dashArray?: number[]; // ex: [6,4]
  animated?: boolean;   // les tirets "coulent" dans le sens du tracé (nécessite dashArray)
};

export type OsmEditableCircle = {
  center: { latitude: number; longitude: number };
  radiusMeters: number;
  color?: string;
} | null;

type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

type Props = {
  style?: ViewStyle;
  initialRegion: Region;
  tileUrlTemplate: string;     // ex: OSM_URL ou SAT_URL
  // Optionnel — attribution explicite (obligatoire pour certains fournisseurs,
  // ex: "© MapTiler"). Sans cette prop, une attribution est devinée depuis
  // l'URL (CARTO/Esri uniquement) — voir attributionFor plus bas.
  attribution?: string;
  markers: OsmMarker[];
  polylines?: OsmPolyline[];
  editableCircle?: OsmEditableCircle; // centre + rayon éditable par glisser-déposer
  onMarkerPress?: (id: string) => void;
  onPopupAction?: (action: string, id: string) => void;
  onCircleChange?: (center: { latitude: number; longitude: number }, radiusMeters: number) => void;
  selectedId?: string;
  // Optionnel — bascule l'affichage des contrôles flottants vers la nouvelle
  // disposition (calques en haut à gauche, zoom+recentrage groupés en haut à
  // droite) UNIQUEMENT quand fourni. Sans cette prop, le comportement par
  // défaut (zoom seul, en bas à droite) reste strictement inchangé — c'est
  // ce qui garantit qu'aucun des 3 autres écrans partageant ce composant
  // (Détail véhicule, Playback, Zone de sécurité) n'est affecté.
  floatingControls?: {
    onOpenMapOptions: () => void;
  };
  // Distance du bas pour la colonne zoom par défaut. Permet aux petites
  // cartes (Détail véhicule, 180 px de haut) de garder les boutons dans
  // leurs limites au lieu de les faire déborder sous l'en-tête.
  zoomControlsBottom?: number;
  // Hauteur (en px CSS WebView) occupée par l'en-tête natif au-dessus de la
  // carte : sert à garantir que la popup d'un marqueur reste entièrement
  // visible et n'est pas recouverte par cet en-tête.
  popupSafeTop?: number;
};

export type OsmMapViewHandle = {
  animateToCoordinate: (lat: number, lng: number, zoom?: number) => void;
  openPopup: (id: string) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  drawPolylines: (polylines: OsmPolyline[]) => void;
  setEditableCircle: (circle: OsmEditableCircle) => void;
  scan: () => void;
};

// Thème transmis à la WebView au démarrage (dérivé de Colors) — la feuille
// de style et les appels à l'API Leaflet lisent tous cette même source,
// pour éviter de coder des couleurs en dur à deux endroits différents.
// Dérivée de l'URL de tuiles plutôt que passée par chaque écran appelant :
// un seul endroit à maintenir si une source de tuiles change, et impossible
// d'oublier l'attribution sur l'un des 4 écrans qui utilisent OsmMapView.
// Obligatoire (politique d'usage CARTO/OSM/Esri), pas cosmétique.
const attributionFor = (tileUrlTemplate: string): string => {
  if (tileUrlTemplate.includes('maptiler.com')) return '© MapTiler © OpenStreetMap contributors';
  if (tileUrlTemplate.includes('cartocdn.com')) return '© OpenStreetMap contributors © CARTO';
  if (tileUrlTemplate.includes('arcgisonline.com')) return 'Esri, Maxar, Earthstar Geographics';
  return '© OpenStreetMap contributors';
};

const buildTheme = () => ({
  primary:       Colors.primary,
  primaryLight:  Colors.primaryLight,
  accent:        Colors.accent,
  textPrimary:   Colors.textPrimary,
  textSecondary: Colors.textSecondary,
  textMuted:     Colors.textMuted,
  info:          Colors.info,
  success:       Colors.success,
  bg:            Colors.offWhite,
});

// Construit le HTML une seule fois (statique). Les données dynamiques
// (marqueurs, style de tuiles, thème) sont poussées ensuite via postMessage,
// pour éviter de recharger toute la WebView à chaque update.
const buildHtml = () => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="anonymous" />
  <style>
    :root {
      --color-primary: #174A66;
      --color-primary-light: #E3ECEF;
      --color-accent: #2C9BA8;
      --color-text: #0F1E28;
      --color-text-secondary: #3A4750;
      --color-text-muted: #5D6A74;
      --color-info: #2C7FA0;
      --color-bg: #F4F2EC;
    }
    html, body, #map { height: 100%; margin: 0; padding: 0; background: #F4F2EC; }
    .leaflet-tile-pane   { z-index: 200; }
    .leaflet-overlay-pane{ z-index: 400; }
    .leaflet-marker-pane { z-index: 650 !important; }
    .leaflet-tooltip-pane{ z-index: 660 !important; }
    .leaflet-popup-pane  { z-index: 700 !important; }
    .veh-icon {
      display: flex; flex-direction: column; align-items: center;
      font-family: -apple-system, Roboto, sans-serif;
      overflow: visible;
    }
    .veh-wrapper {
      position: relative;
      width: 32px; height: 32px;
      display: flex; align-items: center; justify-content: center;
    }
    .veh-pulse {
      position: absolute;
      width: 44px; height: 44px; border-radius: 22px;
      border-width: 2px; border-style: solid;
      opacity: 0.4;
      animation: veh-pulse-anim 1.4s ease-out infinite;
    }
    @keyframes veh-pulse-anim {
      0%   { transform: scale(0.8); opacity: 0.5; }
      100% { transform: scale(1.3); opacity: 0; }
    }
    .veh-select-ring {
      position: absolute;
      width: 40px; height: 40px; border-radius: 20px;
      border-width: 3px; border-style: solid;
      opacity: 0.85;
    }
    .veh-dot {
      width: 32px; height: 32px; border-radius: 16px;
      border: 2.5px solid #fff; box-shadow: 0 0 3px rgba(0,0,0,0.4);
      display: flex; align-items: center; justify-content: center;
    }
    /* Indicateur de cap : petite flèche qui tourne autour du marqueur selon
       le cap GPS réel (pos.cap) — le camion lui-même reste toujours à
       l'endroit (le glyphe est une vue de profil, le faire pivoter donnerait
       un rendu incohérent selon la direction). */
    .veh-heading {
      position: absolute;
      top: 0; left: 0; width: 32px; height: 32px;
      transform-origin: 16px 16px;
      pointer-events: none;
    }
    .veh-heading::before {
      content: '';
      position: absolute;
      top: -7px; left: 50%;
      margin-left: -5px;
      width: 0; height: 0;
      border-left: 5px solid transparent;
      border-right: 5px solid transparent;
      border-bottom: 8px solid currentColor;
      filter: drop-shadow(0 0 1.5px rgba(0,0,0,0.5));
    }
    .veh-label {
      margin-top: 4px; font-size: 9px; font-weight: 700;
      background: #fff; padding: 3px 8px; border-radius: 3px;
      border-width: 1px; border-style: solid;
      white-space: nowrap;
    }
    .user-wrapper {
      position: relative; width: 26px; height: 26px;
      display: flex; align-items: center; justify-content: center;
    }
    .user-halo {
      position: absolute; width: 26px; height: 26px; border-radius: 13px;
      opacity: 0.25;
    }
    .user-dot {
      width: 14px; height: 14px; border-radius: 7px;
      border: 2.5px solid #fff; box-shadow: 0 0 3px rgba(0,0,0,0.4);
    }
    .radar-ping {
      border-radius: 50%;
      border: 2.5px solid var(--color-accent);
      background: var(--color-accent);
      opacity: 0.5;
      animation: radar-ping-anim 1.1s ease-out forwards;
      pointer-events: none;
    }
    @keyframes radar-ping-anim {
      0%   { transform: scale(0.2); opacity: 0.55; }
      100% { transform: scale(1);   opacity: 0; }
    }
    .geo-handle {
      width: 24px; height: 24px; border-radius: 12px;
      border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,0.4);
      cursor: grab;
    }
    .map-attribution {
      position: absolute; bottom: 4px; right: 6px; z-index: 750;
      font-family: -apple-system, Roboto, sans-serif;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 9px; color: rgba(15,30,40,0.65);
      background: rgba(244,242,236,0.85);
      padding: 1px 6px; border-radius: 2px;
      pointer-events: none;
    }

    /* Popup FAUCON */
    .leaflet-popup-content-wrapper {
      padding: 0; border-radius: 4px; overflow: hidden;
      box-shadow: 0 6px 20px rgba(0,0,0,0.14);
    }
    .leaflet-popup-content { margin: 0; width: 250px !important; }
    .leaflet-popup { transition: transform 200ms ease-out, opacity 200ms ease-out; }
    .pop-card { font-family: -apple-system, Roboto, sans-serif; }
    .pop-header {
      display: flex; align-items: center; justify-content: space-between;
      gap: 8px;
      background: var(--color-primary); padding: 10px 34px 10px 12px;
    }
    /* Croix de fermeture Leaflet : réservée dans le padding droit de
       l'en-tête pour ne jamais recouvrir le badge de statut. */
    .leaflet-popup-close-button {
      top: 10px !important; right: 8px !important;
      width: 22px; height: 22px;
      font-size: 20px !important; line-height: 20px !important;
      color: rgba(255,255,255,0.85) !important;
    }
    .pop-title { color: #fff; font-size: 13px; font-weight: 700; }
    .pop-status { font-size: 10px; font-weight: 700; background: rgba(255,255,255,0.2); padding: 2px 6px; border-radius: 2px; }
    .pop-body { padding: 10px 12px; }

    /* Ligne d'info : horodatage à gauche, connexion + jauge batterie à droite */
    .pop-info-row {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 8px;
    }
    .pop-updated { font-size: 10px; color: var(--color-text-muted); }
    .pop-info-right { display: flex; align-items: center; gap: 8px; }
    .pop-connection { display: flex; align-items: center; gap: 3px; font-size: 9px; font-weight: 700; }
    .pop-connection-dot { width: 6px; height: 6px; border-radius: 3px; }
    .pop-battery-gauge { display: flex; align-items: center; gap: 3px; font-size: 9px; font-weight: 700; }

    .pop-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;
    }
    .pop-stat { background: var(--color-bg); border-radius: 3px; padding: 6px 8px; display: flex; align-items: center; gap: 6px; }
    .pop-stat-icon { flex-shrink: 0; color: var(--color-text-muted); }
    .pop-stat-label { font-size: 9px; color: var(--color-text-muted); text-transform: uppercase; }
    .pop-stat-value { font-size: 12px; font-weight: 700; color: var(--color-text); }
    .pop-address {
      font-size: 11px; font-weight: 600; color: var(--color-text); margin-bottom: 10px;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
      overflow: hidden; text-overflow: ellipsis;
    }
    .pop-divider { height: 1px; background: var(--color-bg); margin: 0 -12px 10px; }
    .pop-actions { display: flex; gap: 8px; }
    .pop-btn {
      flex: 1; text-align: center; font-size: 12px; font-weight: 700;
      padding: 8px; border-radius: 3px; border: 1.5px solid var(--color-primary); color: var(--color-primary);
    }
    .pop-btn-primary { background: var(--color-primary); color: #fff; }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="map-attribution" id="attribution"></div>
  <script>
    // Capture les échecs de chargement de ressources (ex: CDN Leaflet injoignable)
    // et les erreurs JS non interceptées, pour qu'ils remontent côté app plutôt
    // que de laisser la carte silencieusement vide.
    window.addEventListener('error', function (e) {
      try {
        var isResourceError = e && e.target && e.target !== window && e.target.src;
        // e.error porte l'objet Error réel (avec sa stack) pour un script
        // same-origin. Pour un script cross-origin (ex: leaflet.js servi par
        // le CDN) sans correspondance CORS exacte, le navigateur masque tout
        // en "Script error." par sécurité — e.error vaut alors null : on le
        // signale explicitement plutôt que de laisser passer un message vide.
        var msg = isResourceError
          ? 'Ressource introuvable : ' + e.target.src
          : (e && e.error && e.error.stack) ? String(e.error.stack)
          : (e && e.message) ? String(e.message)
          : 'Erreur inconnue';
        if (!isResourceError && e && e.message === 'Script error.' && (!e.error)) {
          msg = 'Script error. (erreur cross-origin masquée par le navigateur — probablement dans le code Leaflet chargé depuis le CDN)';
        }
        if (e && e.filename) msg += ' (' + e.filename + ':' + (e.lineno || '?') + ':' + (e.colno || '?') + ')';
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapError', message: String(msg) }));
      } catch (err) {}
    }, true);
  </script>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin="anonymous"></script>
  <script>
   try {
    // Valeurs par défaut (alignées sur constants/colors.ts) — écrasées dès
    // réception du thème transmis par le message 'init'.
    var LABELS = {
      activity: 'Activité', speed: 'Vitesse', today: 'Aujourd’hui',
      battery: 'Batterie', signal: 'Signal', satellites: 'Satellites',
      replay: 'Rejouer', detail: 'Détail'
    };

    var THEME = {
      primary: '#174A66', primaryLight: '#E3ECEF', accent: '#2C9BA8', textPrimary: '#0F1E28',
      textSecondary: '#3A4750', textMuted: '#5D6A74', info: '#2C7FA0',
      success: '#1D8A5B', bg: '#F4F2EC'
    };

    // Hauteur de l'en-tête natif recouvrant la carte (px CSS) — mise à jour
    // par le parent via 'setPopupSafeArea'.
    var POPUP_SAFE_TOP = 96;

    function applyLabels(labels) {
      if (labels) Object.assign(LABELS, labels);
    }

    function applyTheme(theme) {
      if (!theme) return;
      Object.assign(THEME, theme);
      var root = document.documentElement.style;
      if (theme.primary)       root.setProperty('--color-primary', theme.primary);
      if (theme.primaryLight)  root.setProperty('--color-primary-light', theme.primaryLight);
      if (theme.accent)        root.setProperty('--color-accent', theme.accent);
      if (theme.textPrimary)   root.setProperty('--color-text', theme.textPrimary);
      if (theme.textSecondary) root.setProperty('--color-text-secondary', theme.textSecondary);
      if (theme.textMuted)     root.setProperty('--color-text-muted', theme.textMuted);
      if (theme.info)          root.setProperty('--color-info', theme.info);
      if (theme.bg)            root.setProperty('--color-bg', theme.bg);
    }

    // zoomSnap 0.5 : le pincement reste fluide et permet un demi-niveau,
    // au lieu de sauter brutalement d'un niveau entier. maxZoom 20 donne
    // l'échelle rue disponible avec MapTiler (l'ancien plafond 19 était
    // perçu comme une limite).
    var map = L.map('map', {
      zoomControl: false,
      attributionControl: false,
      maxZoom: 20,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
    });
    // L'en-tête natif recouvre la WebView plein écran : après l'ouverture
    // d'une popup (et la fin de sa transition), on s'assure qu'elle est
    // entièrement visible en décalant la carte si nécessaire.
    var lastPopupEl = null;
    function ensurePopupVisible() {
      if (!lastPopupEl || !map) return;
      try {
        var r = lastPopupEl.getBoundingClientRect();
        var safeTop = POPUP_SAFE_TOP + 8;
        var safeBottom = window.innerHeight - 16;
        var dy = 0;
        if (r.top < safeTop) dy = safeTop - r.top;
        else if (r.bottom > safeBottom) dy = safeBottom - r.bottom;
        if (Math.abs(dy) > 1) {
          var c = map.latLngToContainerPoint(map.getCenter());
          var target = map.containerPointToLatLng(L.point(c.x, c.y - dy));
          map.panTo(target, { animate: true, duration: 0.25 });
        }
      } catch (e) {}
    }
    map.on('popupopen', function (e) {
      lastPopupEl = e.popup && e.popup.getElement ? e.popup.getElement() : null;
      setTimeout(ensurePopupVisible, 360);
    });
    var tileLayer = null;
    var markersById = {};
    var polylinesById = {};
    var editableCircleLayer = null;
    var editableCircleMarker = null;

    // true une fois qu'une vue (centre + zoom) a été posée sur la carte — Leaflet
    // exige setView au moins une fois avant d'accepter flyTo/zoomIn/zoomOut
    // ("Set map center and zoom first."). Un message peut en théorie arriver avant
    // 'init' malgré la file côté React Native (voir OsmMapView.tsx) : ce drapeau
    // permet de s'auto-réparer au lieu de laisser Leaflet lever une exception.
    var hasView = false;

    function setInitialRegion(r) {
      map.setView([r.latitude, r.longitude], regionToZoom(r));
      hasView = true;
    }

    function regionToZoom(r) {
      // Approximation simple delta -> niveau de zoom
      var d = Math.max(r.latitudeDelta, r.longitudeDelta);
      return Math.min(20, Math.round(Math.log2(360 / d)));
    }

    // Fond de secours sans clé : si la clé MapTiler expire ou si le service
    // est indisponible, la carte bascule automatiquement sur OpenStreetMap
    // au lieu de rester grise.
    var OSM_FALLBACK_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    function setTileLayer(urlTemplate, attribution) {
      if (tileLayer) map.removeLayer(tileLayer);
      // MapTiler fournit des tuiles jusqu'au niveau 20 ; OSM/Esri jusqu'à 19.
      // Au-delà, Leaflet agrandit la dernière tuile disponible au lieu de
      // bloquer le zoom.
      var maxNative = urlTemplate.indexOf('maptiler') >= 0 ? 20 : 19;
      tileLayer = L.tileLayer(urlTemplate, { maxZoom: 20, maxNativeZoom: maxNative });
      if (urlTemplate.indexOf('maptiler') >= 0) {
        tileLayer.once('tileerror', function () {
          // Une seule bascule : évite une boucle si OSM échoue aussi.
          setTileLayer(OSM_FALLBACK_URL, '© OpenStreetMap contributors');
        });
      }
      tileLayer.addTo(map);
      var el = document.getElementById('attribution');
      if (el) el.textContent = attribution || '';
    }

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    // Une coordonnée manquante/NaN transmise telle quelle à Leaflet (ex: L.marker,
    // L.circle) fait remonter une exception non interceptable proprement — le
    // point d'entrée le plus sûr est de refuser ces valeurs avant qu'elles
    // n'atteignent l'API Leaflet plutôt que de laisser l'erreur se produire.
    function isFiniteNum(n) {
      return typeof n === 'number' && isFinite(n);
    }
    function isValidLatLng(lat, lng) {
      return isFiniteNum(lat) && isFiniteNum(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    }

    // Glyphe camion (Material Design "local_shipping") — remplace la flèche
    // générique, cohérent avec le bouton "Dispositifs" natif (même pictogramme).
    var TRUCK_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="white">'
      + '<path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zM18 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>';
    var CLOCK_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">'
      + '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>';
    var SPEED_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">'
      + '<path d="M4 16a8 8 0 0 1 16 0"/><path d="M12 16l3-4"/></svg>';
    var ROUTE_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="2 3">'
      + '<path d="M4 20L20 4"/></svg>';
    var BATTERY_OUTLINE_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
      + '<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10v4"/></svg>';
    var SATELLITE_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M13 7l4 4-6 6-4-4z"/><path d="M11 9l4 4"/><path d="M4 20l3-3"/><path d="M17.5 3.5l3 3-3 3-3-3z"/></svg>';

    // Jauge batterie compacte (en-tête popup) : contour + remplissage
    // proportionnel au niveau réel, couleur alignée sur le seuil (danger/
    // warning/success) déjà calculé côté app — jamais une valeur inventée ici.
    function batteryGaugeSvg(pct, color) {
      var fillWidth = Math.max(1, Math.round((Math.min(100, Math.max(0, pct)) / 100) * 14));
      return '<svg width="18" height="11" viewBox="0 0 20 12" fill="none">'
        + '<rect x="1" y="1" width="16" height="10" rx="2" stroke="' + color + '" stroke-width="1.6"/>'
        + '<rect x="18" y="4" width="2" height="4" rx="1" fill="' + color + '"/>'
        + '<rect x="3" y="3" width="' + fillWidth + '" height="6" rx="1" fill="' + color + '"/>'
        + '</svg>';
    }

    // Barres de signal réseau (façon téléphone) : nombre de barres pleines
    // proportionnel au %, les autres en gris atténué — couleur des barres
    // pleines alignée sur le seuil (danger/warning/success) déjà calculé
    // côté app, jamais devinée ici.
    function signalBarsSvg(pct, color) {
      var filled = Math.max(0, Math.min(4, Math.round((Math.min(100, Math.max(0, pct)) / 100) * 4)));
      var heights = [4, 7, 10, 13];
      var bars = '';
      for (var i = 0; i < 4; i++) {
        var h = heights[i];
        var isFilled = i < filled;
        bars += '<rect x="' + (i * 5) + '" y="' + (14 - h) + '" width="3" height="' + h + '" rx="1" '
          + 'fill="' + (isFilled ? color : THEME.textMuted) + '" opacity="' + (isFilled ? '1' : '0.35') + '"/>';
      }
      return '<svg width="18" height="14" viewBox="0 0 18 14" fill="none">' + bars + '</svg>';
    }

    function makeIcon(m) {
      if (m.icon === 'user') {
        var uc = m.color || THEME.info;
        var uhtml = '<div class="user-wrapper">'
          + '<div class="user-halo" style="background:' + uc + ';"></div>'
          + '<div class="user-dot" style="background:' + uc + ';"></div>'
          + '</div>';
        return L.divIcon({ html: uhtml, className: '', iconSize: [26, 26], iconAnchor: [13, 13] });
      }
      var color = m.color || THEME.primary;
      var heading = typeof m.heading === 'number' ? m.heading : null;
      var html = '<div class="veh-icon">'
        + '<div class="veh-wrapper">'
        + (m.selected ? '<div class="veh-select-ring" style="border-color:' + color + ';"></div>' : '')
        + (m.hasAlarm ? '<div class="veh-pulse" style="border-color:' + color + ';"></div>' : '')
        + (heading !== null ? '<div class="veh-heading" style="color:' + color + '; transform: rotate(' + heading + 'deg);"></div>' : '')
        + '<div class="veh-dot" style="background:' + color + ';">' + TRUCK_SVG + '</div>'
        + '</div>'
        + (m.label ? '<div class="veh-label" style="color:' + color + '; border-color:' + color + ';">' + escapeHtml(m.label) + '</div>' : '')
        + '</div>';
      return L.divIcon({ html: html, className: '', iconSize: [60, 60], iconAnchor: [30, 30] });
    }

    function buildPopupHtml(m) {
      var p = m.popup;
      if (!p) return null;
      var connColor = p.connectionOk ? THEME.success : THEME.textMuted;
      return '<div class="pop-card">'
        + '<div class="pop-header"><span class="pop-title">' + escapeHtml(p.title) + '</span>'
        + '<span class="pop-status" style="color:' + p.statusColor + ';">' + escapeHtml(p.statusLabel) + '</span></div>'
        + '<div class="pop-body">'

        +   '<div class="pop-info-row">'
        +     '<span class="pop-updated">' + escapeHtml(p.updatedLabel) + '</span>'
        +     '<div class="pop-info-right">'
        +       '<div class="pop-connection" style="color:' + connColor + ';">'
        +         '<span class="pop-connection-dot" style="background:' + connColor + ';"></span>'
        +         escapeHtml(p.connectionLabel)
        +       '</div>'
        +       '<div class="pop-battery-gauge" style="color:' + p.batteryColor + ';">'
        +         batteryGaugeSvg(p.batteryPercent, p.batteryColor)
        +         '&nbsp;' + Math.round(p.batteryPercent) + '%'
        +       '</div>'
        +     '</div>'
        +   '</div>'

        +   '<div class="pop-grid">'
        +     '<div class="pop-stat"><span class="pop-stat-icon">' + CLOCK_SVG + '</span><div><div class="pop-stat-label">' + LABELS.activity + '</div><div class="pop-stat-value">' + escapeHtml(p.lastActivityLabel) + '</div></div></div>'
        +     '<div class="pop-stat"><span class="pop-stat-icon">' + SPEED_SVG + '</span><div><div class="pop-stat-label">' + LABELS.speed + '</div><div class="pop-stat-value">' + escapeHtml(p.speedLabel) + '</div></div></div>'
        +     '<div class="pop-stat"><span class="pop-stat-icon">' + ROUTE_SVG + '</span><div><div class="pop-stat-label">' + LABELS.today + '</div><div class="pop-stat-value">' + escapeHtml(p.kmTodayLabel) + '</div></div></div>'
        +     '<div class="pop-stat"><span class="pop-stat-icon" style="color:' + p.batteryColor + ';">' + BATTERY_OUTLINE_SVG + '</span><div><div class="pop-stat-label">' + LABELS.battery + '</div><div class="pop-stat-value" style="color:' + p.batteryColor + ';">' + Math.round(p.batteryPercent) + '% · ' + escapeHtml(p.batteryStateLabel) + '</div></div></div>'
        +     (p.signalPercent != null ? '<div class="pop-stat"><span class="pop-stat-icon">' + signalBarsSvg(p.signalPercent, p.signalColor || THEME.primary) + '</span><div><div class="pop-stat-label">' + LABELS.signal + '</div><div class="pop-stat-value">' + Math.round(p.signalPercent) + '%</div></div></div>' : '')
        +     (p.satelliteCount != null ? '<div class="pop-stat"><span class="pop-stat-icon">' + SATELLITE_SVG + '</span><div><div class="pop-stat-label">' + LABELS.satellites + '</div><div class="pop-stat-value">' + p.satelliteCount + '</div></div></div>' : '')
        +   '</div>'

        +   (p.addressLabel ? '<div class="pop-address">' + escapeHtml(p.addressLabel) + '</div>' : '')
        +   '<div class="pop-divider"></div>'
        +   '<div class="pop-actions">'
        +     '<div class="pop-btn" data-action="replay" data-id="' + m.id + '">▶ ' + LABELS.replay + '</div>'
        +     '<div class="pop-btn pop-btn-primary" data-action="detail" data-id="' + m.id + '">' + LABELS.detail + '</div>'
        +   '</div>'
        + '</div>'
        + '</div>';
    }

    // Glissement fluide entre l'ancienne et la nouvelle position au lieu
    // d'un saut instantané — interpolation linéaire sur ~700ms via
    // requestAnimationFrame. Annule toute animation en cours sur ce même
    // marqueur si une nouvelle position arrive avant la fin (cas normal en
    // suivi temps réel : les mises à jour peuvent arriver plus vite que
    // la durée de l'animation).
    function animateMarkerTo(marker, toLat, toLng, duration) {
      if (marker.__animFrame) cancelAnimationFrame(marker.__animFrame);
      var from = marker.getLatLng();
      var fromLat = from.lat, fromLng = from.lng;
      var start = null;
      function step(ts) {
        if (!start) start = ts;
        var t = Math.min((ts - start) / duration, 1);
        marker.setLatLng([
          fromLat + (toLat - fromLat) * t,
          fromLng + (toLng - fromLng) * t,
        ]);
        marker.__animFrame = t < 1 ? requestAnimationFrame(step) : null;
      }
      marker.__animFrame = requestAnimationFrame(step);
    }

    function syncMarkers(markers) {
      var seen = {};
      markers.forEach(function (m) {
        if (!isValidLatLng(m.latitude, m.longitude)) return; // position pas encore connue — on ignore ce marqueur pour ce cycle
        seen[m.id] = true;
        var existing = markersById[m.id];
        var popupHtml = buildPopupHtml(m);
        var popupOpts = {
          closeButton: true, offset: [0, -8],
          // Marge de recentrage auto généreuse en bas : la popup ne doit
          // jamais se retrouver masquée par la barre d'actions flottante
          // native (hors du monde Leaflet, qui l'ignorerait sinon).
          autoPanPaddingTopLeft: [16, POPUP_SAFE_TOP + 8],
          autoPanPaddingBottomRight: [16, 24],
        };
        if (existing) {
          animateMarkerTo(existing, m.latitude, m.longitude, 700);
          existing.setIcon(makeIcon(m));
          if (popupHtml) {
            if (existing.getPopup()) existing.setPopupContent(popupHtml);
            else existing.bindPopup(popupHtml, popupOpts);
          } else if (existing.getPopup()) {
            existing.unbindPopup();
          }
        } else {
          var marker = L.marker([m.latitude, m.longitude], { icon: makeIcon(m) }).addTo(map);
          if (popupHtml) marker.bindPopup(popupHtml, popupOpts);
          marker.on('click', function () {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'markerPress', id: m.id }));
          });
          markersById[m.id] = marker;
        }
      });
      Object.keys(markersById).forEach(function (id) {
        if (!seen[id]) {
          map.removeLayer(markersById[id]);
          delete markersById[id];
        }
      });
    }

    // Trajet animé ("qui coule" dans le sens du tracé, façon Google/Uber) :
    // une seule boucle requestAnimationFrame partagée pour tous les tracés
    // animés (pas une par polyligne), démarrée seulement quand au moins un
    // tracé le demande — inutile de faire tourner ça en continu sinon.
    var animatedPolylineIds = {};
    var dashAnimFrame = null;
    var dashOffset = 0;

    function stepDashAnimation() {
      dashOffset = (dashOffset - 1.2) % 1000;
      Object.keys(animatedPolylineIds).forEach(function (id) {
        var poly = polylinesById[id];
        if (poly) poly.setStyle({ dashOffset: String(dashOffset) });
      });
      dashAnimFrame = requestAnimationFrame(stepDashAnimation);
    }

    function ensureDashAnimation() {
      if (dashAnimFrame == null && Object.keys(animatedPolylineIds).length > 0) {
        dashAnimFrame = requestAnimationFrame(stepDashAnimation);
      } else if (Object.keys(animatedPolylineIds).length === 0 && dashAnimFrame != null) {
        cancelAnimationFrame(dashAnimFrame);
        dashAnimFrame = null;
      }
    }

    function syncPolylines(polylines) {
      var seen = {};
      polylines.forEach(function (p) {
        var latlngs = p.coords
          .filter(function (c) { return isValidLatLng(c.latitude, c.longitude); })
          .map(function (c) { return [c.latitude, c.longitude]; });
        if (latlngs.length < 2) {
          // Rien d'exploitable (position(s) manquante(s)) — retire le tracé s'il existait déjà.
          if (polylinesById[p.id]) { map.removeLayer(polylinesById[p.id]); delete polylinesById[p.id]; delete animatedPolylineIds[p.id]; }
          return;
        }
        seen[p.id] = true;
        var existing = polylinesById[p.id];
        var options = { color: p.color || THEME.primary, weight: p.weight || 3 };
        if (p.dashArray && Array.isArray(p.dashArray)) options.dashArray = p.dashArray.join(',');
        if (p.animated && p.dashArray) animatedPolylineIds[p.id] = true;
        else delete animatedPolylineIds[p.id];
        if (existing) {
          existing.setLatLngs(latlngs);
          existing.setStyle(options);
        } else {
          var poly = L.polyline(latlngs, options).addTo(map);
          polylinesById[p.id] = poly;
        }
      });
      Object.keys(polylinesById).forEach(function (id) {
        if (!seen[id]) {
          map.removeLayer(polylinesById[id]);
          delete polylinesById[id];
          delete animatedPolylineIds[id];
        }
      });
      ensureDashAnimation();
    }

    // Effet de balayage (bouton "Scan") : un anneau qui s'étend et s'estompe
    // autour d'une position, purement visuel — se retire tout seul une fois
    // l'animation CSS terminée, aucun état à gérer côté React Native.
    function radarPing(center) {
      var size = 90;
      var icon = L.divIcon({
        html: '<div class="radar-ping" style="width:' + size + 'px;height:' + size + 'px;"></div>',
        className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2],
      });
      var marker = L.marker([center.latitude, center.longitude], { icon: icon, interactive: false }).addTo(map);
      setTimeout(function () { map.removeLayer(marker); }, 1200);
    }

    // Cercle de géorepérage éditable : un cercle Leaflet + un marqueur natif
    // 'draggable' en son centre. Le drag est géré entièrement par Leaflet
    // (aucune gestion tactile custom) ; seul le résultat final (dragend) est
    // renvoyé côté React Native via postMessage, comme markerPress/popupAction.
    function setEditableCircle(circle) {
      if (editableCircleLayer) { map.removeLayer(editableCircleLayer); editableCircleLayer = null; }
      if (editableCircleMarker) { map.removeLayer(editableCircleMarker); editableCircleMarker = null; }
      if (!circle) return;
      if (!isValidLatLng(circle.center.latitude, circle.center.longitude) || !isFiniteNum(circle.radiusMeters) || circle.radiusMeters <= 0) return;

      var color = circle.color || THEME.primary;
      var center = [circle.center.latitude, circle.center.longitude];

      editableCircleLayer = L.circle(center, {
        radius: circle.radiusMeters,
        color: color,
        fillColor: color,
        fillOpacity: 0.12,
        weight: 2,
      }).addTo(map);

      editableCircleMarker = L.marker(center, {
        icon: L.divIcon({
          html: '<div class="geo-handle" style="background:' + color + ';"></div>',
          className: '', iconSize: [24, 24], iconAnchor: [12, 12],
        }),
        draggable: true,
      }).addTo(map);

      editableCircleMarker.on('drag', function (e) {
        editableCircleLayer.setLatLng(e.target.getLatLng());
      });

      editableCircleMarker.on('dragend', function (e) {
        var ll = e.target.getLatLng();
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'circleChanged',
          center: { latitude: ll.lat, longitude: ll.lng },
          radiusMeters: circle.radiusMeters,
        }));
      });
    }

    // Délégation de clic pour les boutons de la popup (le contenu est injecté par Leaflet à l'ouverture)
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('.pop-btn') : null;
      if (t) {
        var action = t.getAttribute('data-action');
        var id = t.getAttribute('data-id');
        if (action && id) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'popupAction', action: action, id: id }));
        }
      }
    });

    document.addEventListener('message', onMessage); // Android
    window.addEventListener('message', onMessage);   // iOS

    // Toute exception levée pendant le traitement d'un message (y compris à
    // l'intérieur du code Leaflet lui-même, chargé depuis un CDN cross-origin)
    // remonte sinon au gestionnaire d'erreur global window.addEventListener('error', ...)
    // qui, pour un script cross-origin, ne rapporte que "Script error." sans
    // détail exploitable. En l'attrapant ici, on récupère le vrai message —
    // et un souci sur UNE mise à jour (ex: position transitoirement invalide)
    // ne fait pas passer toute la carte pour "en échec de chargement".
    function onMessage(event) {
      var data;
      try {
        data = JSON.parse(event.data);
        if (data.type === 'init') {
          applyTheme(data.theme);
          applyLabels(data.labels);
          setInitialRegion(data.region);
          setTileLayer(data.tileUrlTemplate, data.attribution);
          syncMarkers(data.markers);
          if (data.polylines) syncPolylines(data.polylines);
          if (data.editableCircle) setEditableCircle(data.editableCircle);
        } else if (data.type === 'setLabels') {
          applyLabels(data.labels);
        } else if (data.type === 'updateMarkers') {
          syncMarkers(data.markers);
        } else if (data.type === 'updatePolylines') {
          syncPolylines(data.polylines);
        } else if (data.type === 'setEditableCircle') {
          setEditableCircle(data.circle);
        } else if (data.type === 'zoomIn') {
          if (hasView) map.zoomIn();
        } else if (data.type === 'zoomOut') {
          if (hasView) map.zoomOut();
        } else if (data.type === 'updateTiles') {
          setTileLayer(data.tileUrlTemplate, data.attribution);
        } else if (data.type === 'animateTo') {
          if (isValidLatLng(data.latitude, data.longitude)) {
            if (hasView) {
              // data.zoom est un MINIMUM, jamais une valeur imposée : on
              // zoome pour se rapprocher si besoin, mais on ne dézoome
              // jamais depuis le niveau que l'utilisateur a choisi lui-même
              // (pincer pour zoomer, etc.) — un recentrage automatique ou un
              // tap sur un marqueur ne doit jamais lui faire perdre son zoom.
              var targetZoom = data.zoom != null ? Math.max(map.getZoom(), data.zoom) : map.getZoom();
              // setView animé plutôt que flyTo : flyTo dézoome volontairement
              // en cours de trajet pour "survoler" la distance quand les deux
              // points sont éloignés à l'écran (comportement Leaflet
              // documenté) — exactement l'effet de dézoom intempestif signalé,
              // même quand le zoom de départ et d'arrivée sont identiques.
              map.setView([data.latitude, data.longitude], targetZoom, { animate: true, duration: 0.6 });
            } else {
              // Pas encore de vue posée (init pas encore traité) : on en pose une
              // directement plutôt que de laisser setView() lever une exception.
              map.setView([data.latitude, data.longitude], data.zoom || 15);
              hasView = true;
            }
          }
        } else if (data.type === 'setPopupSafeArea') {
          if (typeof data.top === 'number') {
            POPUP_SAFE_TOP = data.top;
            Object.keys(markersById).forEach(function (id) {
              var p = markersById[id].getPopup && markersById[id].getPopup();
              if (p && p.options) {
                p.options.autoPanPaddingTopLeft = [16, POPUP_SAFE_TOP + 8];
              }
            });
          }
        } else if (data.type === 'openPopup') {
          var mk = markersById[data.id];
          if (mk) {
            // L'en-tête natif recouvre la WebView plein écran : on cale le
            // padding haut d'autoPan sur sa hauteur réelle pour que Leaflet
            // recentre la carte et laisse la popup entièrement visible.
            var pop = mk.getPopup && mk.getPopup();
            if (pop && pop.options) {
              pop.options.autoPanPaddingTopLeft = [16, POPUP_SAFE_TOP + 8];
              pop.options.autoPanPaddingBottomRight = [16, 24];
            }
            mk.openPopup();
          }
        } else if (data.type === 'radarPing') {
          if (data.center && isValidLatLng(data.center.latitude, data.center.longitude)) radarPing(data.center);
        }
      } catch (err) {
        try {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'mapWarning',
            message: '[' + (data && data.type) + '] ' + String(err && err.message || err),
          }));
        } catch (e) {}
      }
    }

    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
   } catch (err) {
     try {
       window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapError', message: String(err && err.message || err) }));
     } catch (e) {}
   }
  </script>
</body>
</html>
`;

const OsmMapView = forwardRef<OsmMapViewHandle, Props>(function OsmMapView(
  { style, initialRegion, tileUrlTemplate, attribution, markers, polylines, editableCircle, onMarkerPress, onPopupAction, onCircleChange, selectedId, floatingControls, zoomControlsBottom = 110, popupSafeTop = 96 },
  ref
) {
  const { tr } = useI18n();
  const insets = useSafeAreaInsets();
  const webviewRef = useRef<WebView>(null);
  const [isReady, setIsReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const html = useMemo(() => buildHtml(), []);
  const theme = useMemo(() => buildTheme(), []);
  const labels = useMemo(() => ({
    activity: tr('Activité', 'Activity'),
    speed: tr('Vitesse', 'Speed'),
    today: tr('Aujourd’hui', 'Today'),
    battery: tr('Batterie', 'Battery'),
    signal: tr('Signal', 'Signal'),
    satellites: tr('Satellites', 'Satellites'),
    replay: tr('Rejouer', 'Replay'),
    detail: tr('Détail', 'Details'),
  }), [tr]);

  // Si la WebView ne signale jamais "ready" (ex: CDN Leaflet injoignable),
  // on l'affiche clairement plutôt que de laisser une carte vide sans explication.
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!isReady) {
        setLoadError(prev => prev ?? tr('La carte met trop de temps à charger (vérifiez votre connexion internet).', 'The map is taking too long to load (check your internet connection).'));
      }
    }, 9000);
    return () => clearTimeout(timeout);
  }, [isReady]);

  // Les écrans appelants peuvent invoquer les méthodes du ref (animateToCoordinate,
  // scan, ...) dès leur montage — avant que la WebView ait fini de charger Leaflet
  // et posé sa vue initiale (message 'init'). Un `animateTo` envoyé trop tôt fait
  // échouer `map.flyTo()` côté WebView ("Set map center and zoom first."). On met
  // donc en file les messages tant que ce n'est pas prêt, et on les rejoue juste
  // après avoir envoyé 'init'.
  const pendingMessages = useRef<object[]>([]);
  const post = (payload: object) => {
    if (!isReady) {
      pendingMessages.current.push(payload);
      return;
    }
    webviewRef.current?.postMessage(JSON.stringify(payload));
  };

  // Localise le téléphone, envoie l'effet de balayage à cet endroit, puis
  // relie le(s) dispositif(s) par une ligne animée. Exposé via le ref
  // (plutôt qu'un bouton interne) pour que l'écran appelant place son propre
  // bouton où il veut — voir DashboardScreen.
  const runScan = () => {
    const user = markers.find(m => m.icon === 'user');
    if (!user) {
      Alert.alert(tr('Position indisponible', 'Position unavailable'), tr('Impossible de localiser votre téléphone. Activez la géolocalisation.', 'Unable to locate your phone. Enable location services.'));
      return;
    }
    const vehicles = markers.filter(m => m.icon === 'vehicle');
    const targets = selectedId ? vehicles.filter(v => v.id === selectedId) : vehicles;
    if (!targets || targets.length === 0) {
      Alert.alert(tr('Aucun dispositif', 'No devices'), tr('Aucun dispositif connecté trouvé à proximité.', 'No connected device found nearby.'));
      return;
    }

    post({ type: 'radarPing', center: { latitude: user.latitude, longitude: user.longitude } });
    // Le balayage part de l'utilisateur (effet visuel), mais la caméra doit
    // finir sur le véhicule recherché — c'est lui qu'on cherche à localiser,
    // pas sa propre position déjà connue.
    const focusTarget = targets[0];
    post({ type: 'animateTo', latitude: focusTarget.latitude, longitude: focusTarget.longitude, zoom: 16 });

    const lines = targets.map(v => ({
      id: `link-${v.id}`,
      coords: [
        { latitude: user.latitude, longitude: user.longitude },
        { latitude: v.latitude, longitude: v.longitude },
      ],
      color: Colors.accent,
      weight: 3,
      dashArray: [6, 4],
      animated: true,
    }));
    // léger délai pour laisser la carte se recentrer visuellement
    setTimeout(() => post({ type: 'updatePolylines', polylines: lines }), 300);
  };

  // Recentre sur le véhicule actuellement suivi (marqueur "selected") —
  // n'utilise que des données déjà fournies via `markers`, aucun nouvel état.
  const recenterOnSelected = () => {
    const target = markers.find(m => m.selected) ?? markers.find(m => m.id === selectedId);
    if (!target) return;
    post({ type: 'animateTo', latitude: target.latitude, longitude: target.longitude, zoom: 15 });
  };

  useImperativeHandle(ref, () => ({
    animateToCoordinate: (latitude, longitude, zoom) => {
      post({ type: 'animateTo', latitude, longitude, zoom });
    },
    openPopup: (id) => {
      post({ type: 'openPopup', id });
    },
    zoomIn: () => post({ type: 'zoomIn' }),
    zoomOut: () => post({ type: 'zoomOut' }),
    drawPolylines: (polylines) => post({ type: 'updatePolylines', polylines }),
    setEditableCircle: (circle) => post({ type: 'setEditableCircle', circle }),
    scan: runScan,
  }));

  // `useCallback` (pas une fonction inline) : `onMessage`/`onError` sont des
  // props natives de la WebView — leur passer une nouvelle référence à
  // chaque render fait ré-enregistrer le callback côté pont natif sans
  // libérer le précédent (fuite documentée de react-native-webview),
  // aggravée ici par le fait que OsmMapView re-render à chaque trame de
  // position reçue.
  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'ready') {
        setIsReady(true);
        setLoadError(null);
      } else if (data.type === 'markerPress') {
        onMarkerPress?.(data.id);
      } else if (data.type === 'popupAction') {
        onPopupAction?.(data.action, data.id);
      } else if (data.type === 'circleChanged') {
        onCircleChange?.(data.center, data.radiusMeters);
      } else if (data.type === 'mapError') {
        console.warn('OsmMapView error', data.message);
        setLoadError(tr('La carte n’a pas pu se charger. Vérifiez votre connexion Internet, puis réessayez.', 'The map could not load. Check your internet connection and try again.'));
      } else if (data.type === 'mapWarning') {
        // Erreur récupérable sur UNE mise à jour (ex: position transitoirement
        // invalide) — déjà écartée côté WebView, la carte reste utilisable :
        // on journalise sans afficher la bannière "échec de chargement".
        console.warn('OsmMapView warning', data.message);
      }
    } catch {
      // ignore messages malformés
    }
  }, [onMarkerPress, onPopupAction, onCircleChange]);

  const handleWebViewError = useCallback((e: { nativeEvent: unknown }) => {
    console.warn('OsmMapView WebView error', e.nativeEvent);
    setLoadError(tr('La carte n’a pas pu se charger.', 'The map could not load.'));
  }, []);

  // Init une fois la WebView prête (envoie thème, région, tuiles, marqueurs initiaux)
  useEffect(() => {
    if (isReady) {
      post({
        type: 'init', theme, labels, region: initialRegion, tileUrlTemplate,
        attribution: attribution ?? attributionFor(tileUrlTemplate), markers, polylines, editableCircle,
      });
      // Rejoue dans l'ordre les appels arrivés avant que la carte soit prête
      // (ex: le suivi automatique déclenché dès le montage de l'écran appelant).
      if (pendingMessages.current.length > 0) {
        pendingMessages.current.forEach(post);
        pendingMessages.current = [];
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady]);

  // Met à jour les libellés de la popup quand la langue change.
  useEffect(() => {
    if (isReady) post({ type: 'setLabels', labels });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, labels]);

  // Transmet la hauteur de l'en-tête natif pour le placement des popups.
  useEffect(() => {
    if (isReady) post({ type: 'setPopupSafeArea', top: popupSafeTop });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, popupSafeTop]);

  // Met à jour les marqueurs à chaque changement (positions live, alarmes, sélection...)
  useEffect(() => {
    if (isReady) {
      post({ type: 'updateMarkers', markers });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, markers]);

  // Met à jour les polylines si fournis
  useEffect(() => {
    if (isReady && polylines) {
      post({ type: 'updatePolylines', polylines });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, polylines]);

  // Met à jour le cercle éditable (géorepérage) si fourni
  useEffect(() => {
    if (isReady && editableCircle !== undefined) {
      post({ type: 'setEditableCircle', circle: editableCircle });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, editableCircle]);

  // Met à jour les tuiles quand on change de style de carte
  useEffect(() => {
    if (isReady) {
      post({ type: 'updateTiles', tileUrlTemplate, attribution: attribution ?? attributionFor(tileUrlTemplate) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, tileUrlTemplate, attribution]);

  return (
    <View style={[StyleSheet.absoluteFill, style]}>
      <WebView
        ref={webviewRef}
        style={StyleSheet.absoluteFill}
        originWhitelist={['*']}
        source={{ html }}
        javaScriptEnabled
        domStorageEnabled
        onMessage={handleMessage}
        onError={handleWebViewError}
      />

      {floatingControls ? (
        <>
          {/* Options de carte (Plan/Satellite) — coin supérieur gauche, ouvre la sidebar */}
          <View style={[styles.layersWrap, { top: insets.top + 72 }]} pointerEvents="box-none">
            <TouchableOpacity style={styles.roundBtn} onPress={floatingControls.onOpenMapOptions} activeOpacity={0.75}>
              <Ionicons name="layers-outline" size={20} color={Colors.white} />
            </TouchableOpacity>
          </View>

          {/* Zoom + Recentrage — regroupés dans un seul conteneur, coin supérieur droit */}
          <View style={[styles.groupedStackWrap, { top: insets.top + 72 }]} pointerEvents="box-none">
            <View style={styles.groupedStack}>
              <TouchableOpacity style={styles.groupedBtn} onPress={() => post({ type: 'zoomIn' })} activeOpacity={0.75}>
                <Ionicons name="add" size={19} color={Colors.textPrimary} />
              </TouchableOpacity>
              <View style={styles.groupedDivider} />
              <TouchableOpacity style={styles.groupedBtn} onPress={recenterOnSelected} activeOpacity={0.75}>
                <Ionicons name="locate" size={17} color={Colors.textPrimary} />
              </TouchableOpacity>
              <View style={styles.groupedDivider} />
              <TouchableOpacity style={styles.groupedBtn} onPress={() => post({ type: 'zoomOut' })} activeOpacity={0.75}>
                <Ionicons name="remove" size={19} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </>
      ) : (
        // Comportement historique, strictement inchangé — Détail véhicule,
        // Playback et Zone de sécurité n'utilisent pas `floatingControls`.
        <View style={[styles.controls, { bottom: zoomControlsBottom }]} pointerEvents="box-none">
          <View style={styles.zoomStack}>
            <TouchableOpacity style={styles.zoomBtn} onPress={() => post({ type: 'zoomIn' })}>
              <Ionicons name="add" size={20} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.zoomBtn, { marginTop: 8 }]} onPress={() => post({ type: 'zoomOut' })}>
              <Ionicons name="remove" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {loadError && (
        <View style={styles.errorBanner} pointerEvents="none">
          <Ionicons name="cloud-offline-outline" size={16} color="#fff" />
          <Text style={styles.errorText}>{loadError}</Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  errorBanner: {
    position:        'absolute',
    bottom:          0,
    left:            0,
    right:           0,
    flexDirection:   'row',
    alignItems:      'center',
    gap:             8,
    backgroundColor: 'rgba(192,57,43,0.96)',
    paddingHorizontal: 14,
    paddingVertical:   10,
  },
  errorText: {
    flex:      1,
    color:     '#fff',
    fontFamily: Fonts.semibold,
    fontSize:  12,
  },
  controls: {
    position: 'absolute',
    right: 12,
    alignItems: 'center',
  },
  zoomStack: {
    backgroundColor: 'rgba(6,26,40,0.88)', // marine profond translucide
    borderRadius: 4,
    padding: 6,
    alignItems: 'center',
  },
  zoomBtn: {
    width: 40,
    height: 40,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Nouvelle disposition optionnelle (floatingControls) — Dashboard uniquement.
  layersWrap: {
    position: 'absolute',
    left: 16,
  },
  roundBtn: {
    width:           44,
    height:          44,
    borderRadius:    4,
    backgroundColor: 'rgba(6,26,40,0.88)', // marine profond translucide
    alignItems:      'center',
    justifyContent:  'center',
    shadowColor:     '#000',
    shadowOpacity:   0.15,
    shadowRadius:    6,
    shadowOffset:    { width: 0, height: 2 },
    elevation:       4,
  },
  groupedStackWrap: {
    position: 'absolute',
    right: 16,
  },
  groupedStack: {
    backgroundColor: Colors.white,
    borderRadius:    4,
    borderWidth:     1,
    borderColor:     Colors.border,
    overflow:        'hidden',
    shadowColor:     '#000',
    shadowOpacity:   0.12,
    shadowRadius:    8,
    shadowOffset:    { width: 0, height: 2 },
    elevation:       4,
  },
  groupedBtn: {
    width:           44,
    height:          44,
    alignItems:      'center',
    justifyContent:  'center',
  },
  groupedDivider: {
    height:          1,
    backgroundColor: Colors.border,
    marginHorizontal: 8,
  },
});

export default OsmMapView;
