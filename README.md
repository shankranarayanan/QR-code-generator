# Location QR

A dependency-free, browser-based tool for creating location QR codes for wedding invitations and event cards.

Enter an address or Google Maps link, use the device's current GPS location, or adjust the simulated map pin. The app generates a scannable QR code that opens Google Maps directions and lets you export or share a print-ready card.

## Features

- Destination support for addresses, coordinates, and Google Maps URLs
- Real browser geolocation with permission and error handling
- Adjustable location pin
- Four card templates:
  - Classic Wedding
  - Minimalist
  - Festive
  - Standard Utility
- Custom event title, CTA text, and accent color
- Live card preview
- High-resolution PNG download
- Native sharing with PNG attachment where supported
- Clipboard-link fallback
- Locally bundled QR code library

## Getting Started

No build step or package installation is required.

From the project directory, start a local HTTP server:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open:

```text
http://127.0.0.1:4173
```

Using an HTTP server is recommended for geolocation support. Some browsers require HTTPS or `localhost` when requesting device location.

## Usage

1. Enter an address, venue name, coordinate pair, or Google Maps link.
2. Alternatively, select **Use Current GPS**.
3. Drag the pin to refine the simulated destination.
4. Choose a card template and customize the title, CTA, and accent color.
5. Review the live preview.
6. Download a print-ready PNG or share the card using the bottom action buttons.

Google Maps coordinate formats and links containing embedded coordinates can be detected automatically. Venue names and addresses are passed as Google Maps destination queries.

## Project Files

- `index.html` - Application markup and controls
- `style.css` - Layout, templates, responsive styles, and fixed action bar
- `script.js` - Location handling, QR generation, map pin interaction, previews, and exports
- `qrcode.min.js` - Bundled QR code generator

## Browser Requirements

- A modern browser with Canvas support
- JavaScript enabled
- Geolocation permission for **Use Current GPS**
- Native file sharing support is optional; the app falls back to text or clipboard sharing

## Security and Privacy

Location values are used locally in the browser and are encoded in the generated Google Maps destination URL. The app does not send location data to an application backend.

Do not place API keys or credentials in browser source files or this project directory. Use environment variables or a secrets manager for server-side services.
