# Burgundy Floral Luxury — Interactive Wedding Invitation

A reusable, mobile-first luxury Indian wedding invitation website featuring a burgundy embroidered envelope opening animation, pull-to-reveal golden tassel, dynamic wedding functions carousel, story photo gallery, falling flower petals, and background music.

## Project Structure

```text
Wedding-Design-01-Burgundy-Floral/
├── index.html
├── wedding-data.json
├── README.md
├── css/
│   └── style.css
├── js/
│   └── script.js
└── assets/
    ├── opening-video.mp4
    ├── envelope-first-frame.jpg
    ├── invitation-final-frame.jpg
    ├── background.jpg
    ├── music/
    │   └── music.mp3
    └── photos/
        ├── photo-1.jpg
        ├── photo-2.jpg
        ├── photo-3.jpg
        └── photo-4.jpg
```

## Customizing for a New Client

1. Edit `wedding-data.json` to update:
   - Couple names, parents' names, and invitation message
   - Wedding date, weekday, Nikah time, and ISO datetime (for countdown & `.ics` calendar export)
   - Unlimited wedding functions in the `functions` array
   - Photo gallery items in the `story` array
   - Reception details, venue address, Google Maps URLs, and WhatsApp RSVP number
   - Theme colors (`theme`) and asset paths (`assets`)
2. Replace the files in `assets/` (keeping the same filenames or updating paths in `wedding-data.json`).

## Local Preview

Because `script.js` fetches `wedding-data.json`, serve the folder over a local HTTP server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
